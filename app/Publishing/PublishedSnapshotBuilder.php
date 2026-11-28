<?php

namespace App\Publishing;

use App\Automotive\StockBindings;
use App\Automotive\VehicleBindings;
use App\Blocks\BlockStateValidator;
use App\Blocks\Native\NativeBlockCompiler;
use App\Blocks\SiteComponents;
use App\Enums\PublishedAssetKind;
use App\Forms\SiteSecurityPolicy;
use App\Models\BlockInstance;
use App\Models\Form;
use App\Models\FormField;
use App\Models\Page;
use App\Models\Popup;
use App\Models\PopupMedia;
use App\Models\Site;
use App\Models\SiteComponent;
use App\Models\SiteOffer;
use App\Models\SiteOfferBenefit;
use App\Models\SiteSection;
use App\Models\SiteVehicle;
use App\Models\VehicleColor;
use App\Models\VehiclePhoto;
use App\Popups\FloatingLauncher;
use App\Popups\PopupLaunch;
use App\Popups\PopupRuntime;
use App\Support\SiteDesignTokens;
use Illuminate\Support\Facades\DB;

/**
 * Builds the two immutable representations of a Publish from the current Draft (ADR-006 §1).
 * The public manifest holds only display-ready, sanitized data; the draft snapshot holds the
 * editable state needed for restore. Neither contains Submissions, blacklists, CAPTCHA keys,
 * credentials, audit logs or numeric IDs. Same Draft → same manifest and hash.
 */
final class PublishedSnapshotBuilder
{
    public const SCHEMA = 1;

    public function __construct(
        private VehicleBindings $vehicles,
        private PopupRuntime $popups,
        private BlockStateValidator $states,
        private SectionManifest $sections,
        private StockBindings $stockBindings,
        private SiteComponents $components,
    ) {}

    public function build(Site $site): PublishedSnapshot
    {
        // One read transaction gives a consistent view of the Draft rows on the main database.
        return DB::transaction(function () use ($site): PublishedSnapshot {
            $site = Site::query()->with('workspace')->findOrFail($site->id);
            $pages = $site->pages()->regular()->orderBy('sort_order')->orderBy('id')->with('blocks.version.definition')->get();
            $vehicles = $this->vehicles->forPublication($site);
            $stock = $this->stockBindings->forEnabledSections($site);
            $mergedVehicles = [...$vehicles['vehicles'], ...$stock['vehicles']];
            $mergedOffers = [...$vehicles['offers'], ...$stock['offers']];
            $popups = $site->popups()->active()->with('form.fields')->orderBy('name')->orderBy('id')->get();
            $manifest = $this->manifest(
                $site,
                array_values($pages->all()),
                $mergedVehicles,
                $mergedOffers,
                array_values($popups->all()),
                array_column($vehicles['vehicles'], 'public_id'),
                array_column($stock['vehicles'], 'public_id'),
            );

            return new PublishedSnapshot(
                $manifest,
                $this->draftSnapshot($site, array_values($pages->all())),
                self::hash($manifest),
                $this->assetReferences($manifest),
            );
        });
    }

    /**
     * SHA-256 of the canonical JSON (object keys sorted, list order kept).
     *
     * @param  array<string, mixed>  $manifest
     */
    public static function hash(array $manifest): string
    {
        return hash('sha256', json_encode(self::canonical($manifest), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
    }

    private static function canonical(mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }

        if (! array_is_list($value)) {
            ksort($value);
        }

        return array_map(self::canonical(...), $value);
    }

    /**
     * @param  list<Page>  $pages
     * @param  list<array<string, mixed>>  $vehicles
     * @param  array<string, array{price_minor: int, currency: string}>  $money
     * @param  list<Popup>  $popups
     * @param  list<string>  $siteVehicleIds
     * @param  list<string>  $stockVehicleIds
     * @return array<string, mixed>
     */
    private function manifest(Site $site, array $pages, array $vehicles, array $money, array $popups, array $siteVehicleIds = [], array $stockVehicleIds = []): array
    {
        $assets = [];
        $manifestPages = [];
        $content = function (Page $page) use (&$assets): array {
            $blocks = [];
            $vehicleIds = [];

            foreach ($this->components->forPage($page, includeHidden: false) as $block) {
                /** @var BlockInstance|SiteComponent $block */
                $references = $this->states->references($block->version->schema_json, $block->state_json);

                foreach ($references['assets'] as $assetId) {
                    $assets[$assetId] = true;
                }

                foreach ($references['vehicles'] as $vehicleId) {
                    $vehicleIds[$vehicleId] = true;
                }

                $entry = [
                    'public_id' => $block->public_id,
                    'definition' => $block->version->definition->slug,
                    'version' => $block->version->version,
                    'state' => $block->state_json,
                ];
                $sandbox = $block->version->sandboxSource();
                $native = NativeBlockCompiler::source($block->version);

                // Present only for sandboxed / native versions, so official-only manifests keep their hash.
                // Native source stays in this server-side manifest; pages carry only compiled output.
                if ($sandbox !== null) {
                    $entry['sandbox'] = $sandbox;
                } elseif ($native !== null) {
                    $entry['native'] = $native;
                }

                $blocks[] = $entry;
            }

            $vehicleIds = array_map('strval', array_keys($vehicleIds));
            sort($vehicleIds);

            return ['blocks' => $blocks, 'vehicles' => $vehicleIds];
        };

        foreach ($pages as $page) {
            $manifestPages[] = [
                'public_id' => $page->public_id,
                'slug' => $page->slug,
                'is_home' => $page->is_home,
                'title' => $page->title,
                'sort_order' => $page->sort_order,
                'seo' => [
                    'title' => $page->seo_title ?? $page->title,
                    'description' => $page->seo_description,
                    'indexable' => ! $page->seo_noindex,
                ],
                'blocks' => $content($page)['blocks'],
            ];
        }

        $section = $this->sections->build(
            $site,
            $siteVehicleIds !== [] ? $siteVehicleIds : array_column($vehicles, 'public_id'),
            $content,
            $stockVehicleIds,
        );

        if ($section !== null) {
            array_push($manifestPages, ...$section['pages']);
        }

        $forms = [];
        $manifestPopups = [];

        foreach ($popups as $popup) {
            $presented = $this->popups->present($popup);
            $form = $presented['form'];

            if (is_array($form) && $popup->form !== null) {
                $forms[$popup->form->public_id] = $form;
                $presented['form'] = $popup->form->public_id;
            }

            $manifestPopups[] = $presented;
        }

        $mediaIds = [];

        foreach ($popups as $popup) {
            foreach (PopupLaunch::mediaIds($popup->launch_json) as $mediaId) {
                $mediaIds[$mediaId] = true;
            }
        }

        $popupMedia = $mediaIds === [] ? [] : array_values(PopupMedia::query()
            ->where('site_id', $site->id)
            ->whereIn('public_id', array_keys($mediaIds))
            ->orderBy('public_id')
            ->get()
            ->map(fn (PopupMedia $file): array => [
                'public_id' => $file->public_id,
                'mime_type' => $file->mime_type,
                'width' => $file->width,
                'height' => $file->height,
                'size_bytes' => $file->size_bytes,
            ])
            ->all());

        $assetIds = array_map('strval', array_keys($assets));
        sort($assetIds);
        ksort($forms);

        $manifest = [
            'schema' => self::SCHEMA,
            'site' => ['public_id' => $site->public_id, 'name' => $site->name],
            'design' => SiteDesignTokens::resolve($site->design_tokens),
            'captcha_required' => SiteSecurityPolicy::forSite($site)->captchaRequired,
            'pages' => $manifestPages,
            'assets' => $assetIds,
            'vehicles' => array_map($this->stripMediaUrls(...), $vehicles),
            'offer_prices' => $money,
            'popups' => $manifestPopups,
            'forms' => array_values($forms),
        ];

        // Present only when a Popup design uses pictures, so other Sites keep their manifest hash.
        if ($popupMedia !== []) {
            $manifest['popup_media'] = $popupMedia;
        }

        // Present only when enabled, so Sites without analytics keep their manifest hash.
        $metrica = $site->analyticsSettings()->first()?->publishedMetrica();

        if ($metrica !== null) {
            $manifest['analytics'] = ['yandex_metrica' => $metrica];
        }

        $launcher = FloatingLauncher::present($site);

        if ($launcher['enabled']) {
            $activeIds = array_map(fn (Popup $popup): string => $popup->public_id, $popups);

            if (! is_string($launcher['popup']) || ! in_array($launcher['popup'], $activeIds, true)) {
                $launcher['popup'] = null;
                $launcher['dialog']['open_popup'] = false;
            }

            $manifest['floating_launcher'] = $launcher;
        }

        // Present only while a vehicle section is on, so Sites without sections keep their manifest hash.
        if ($section !== null) {
            $manifest['catalog'] = $section['catalog'];
            $manifest['sections'] = $section['sections'];
        }

        return $manifest;
    }

    /**
     * Draft URLs are authenticated routes; published URLs are version-scoped and derived later.
     *
     * @param  array<string, mixed>  $vehicle
     * @return array<string, mixed>
     */
    private function stripMediaUrls(array $vehicle): array
    {
        foreach ($vehicle['media']['sets'] as $s => $set) {
            foreach ($set['images'] as $i => $image) {
                unset($vehicle['media']['sets'][$s]['images'][$i]['url']);
            }
        }

        foreach ($vehicle['media']['gallery'] as $i => $image) {
            unset($vehicle['media']['gallery'][$i]['url']);
        }

        return $vehicle;
    }

    /**
     * @param  array<string, mixed>  $manifest
     * @return list<array{kind: PublishedAssetKind, public_id: string}>
     */
    private function assetReferences(array $manifest): array
    {
        $references = [];

        foreach ($manifest['assets'] as $assetId) {
            $references[] = ['kind' => PublishedAssetKind::SiteAsset, 'public_id' => $assetId];
        }

        foreach ($manifest['popup_media'] ?? [] as $file) {
            $references[] = ['kind' => PublishedAssetKind::PopupMedia, 'public_id' => (string) $file['public_id']];
        }

        $images = [];

        foreach ($manifest['vehicles'] as $vehicle) {
            foreach ($vehicle['media']['sets'] as $set) {
                foreach ($set['images'] as $image) {
                    $images[$image['public_id']] = true;
                }
            }

            foreach ($vehicle['media']['gallery'] as $image) {
                $images[$image['public_id']] = true;
            }
        }

        foreach (array_keys($images) as $imageId) {
            $references[] = ['kind' => PublishedAssetKind::VehiclePhoto, 'public_id' => (string) $imageId];
        }

        return $references;
    }

    /**
     * Editable Site state for restore-to-Draft (P5-010). Relationships use public IDs; live
     * operational state (form security, blacklists, Submissions) is deliberately excluded.
     *
     * @param  list<Page>  $pages
     * @return array<string, mixed>
     */
    private function draftSnapshot(Site $site, array $pages): array
    {
        $vehicles = $site->vehicles()->ordered()
            ->with(['offers' => fn ($query) => $query->ordered()->with('benefits'), 'colors', 'photos'])
            ->get();
        $forms = $site->forms()->with('fields')->orderBy('id')->get();
        $popups = $site->popups()->with('form')->orderBy('id')->get();
        $sections = $site->sections()->orderBy('sort_order')->orderBy('id')
            ->with(['redirects', 'pages' => fn ($query) => $query->orderBy('id'), 'pages.blocks.version.definition'])
            ->get();

        $components = $site->components()->with('version.definition')->orderBy('id')->get();

        return [
            'schema' => self::SCHEMA,
            'site' => [
                'name' => $site->name,
                'design_tokens' => $site->design_tokens,
                'floating_launcher_json' => $site->floating_launcher_json,
            ],
            'components' => array_values($components->map(fn (SiteComponent $component): array => [
                'public_id' => $component->public_id,
                'definition' => $component->version->definition->slug,
                'version' => $component->version->version,
                'sort_order' => $component->sort_order,
                'is_hidden' => $component->is_hidden,
                'state' => $component->state_json,
            ])->all()),
            'pages' => array_map($this->draftPage(...), $pages),
            'sections' => array_values($sections->map(fn (SiteSection $section): array => [
                'public_id' => $section->public_id,
                'type' => $section->type->value,
                'title' => $section->title,
                'prefix' => $section->prefix,
                'enabled' => $section->enabled,
                'sort_order' => $section->sort_order,
                'redirects' => array_values($section->redirects->sortBy('id')->pluck('prefix')->all()),
                'pages' => array_values($section->pages->map(fn (Page $page): array => [
                    ...$this->draftPage($page),
                    'role' => $page->section_role?->value,
                ])->all()),
            ])->all()),
            'vehicles' => array_values($vehicles->map(fn (SiteVehicle $vehicle): array => [
                'public_id' => $vehicle->public_id,
                'slug' => $vehicle->slug,
                'catalog_series_ref' => $vehicle->catalog_series_ref,
                'status' => $vehicle->status,
                'sort_order' => $vehicle->sort_order,
                'custom_name' => $vehicle->custom_name,
                'custom_description' => $vehicle->custom_description,
                'primary_angle' => $vehicle->primary_angle?->value,
                'colors' => array_values($vehicle->colors->map(fn (VehicleColor $color): array => [
                    'public_id' => $color->public_id,
                    'name' => $color->name,
                    'swatch_hex' => $color->swatch_hex,
                    'sort_order' => $color->sort_order,
                ])->all()),
                'photos' => array_values($vehicle->photos->map(fn (VehiclePhoto $photo): array => [
                    'public_id' => $photo->public_id,
                    'color' => $vehicle->colors->firstWhere('id', $photo->vehicle_color_id)?->public_id,
                    'angle' => $photo->angle?->value,
                    'sort_order' => $photo->sort_order,
                ])->all()),
                'offers' => array_values($vehicle->offers->map(fn (SiteOffer $offer): array => [
                    'public_id' => $offer->public_id,
                    'catalog_equipment_ref' => $offer->catalog_equipment_ref,
                    'price_minor' => $offer->price_minor,
                    'rrp_minor' => $offer->rrp_minor,
                    'currency' => $offer->currency,
                    'availability' => $offer->availability?->value,
                    'badge' => $offer->badge,
                    'status' => $offer->status,
                    'sort_order' => $offer->sort_order,
                    'benefits' => array_values($offer->benefits->map(fn (SiteOfferBenefit $benefit): array => [
                        'type' => $benefit->type->value,
                        'amount_minor' => $benefit->amount_minor,
                        'label' => $benefit->label,
                    ])->all()),
                ])->all()),
            ])->all()),
            'forms' => array_values($forms->map(fn (Form $form): array => [
                'public_id' => $form->public_id,
                'name' => $form->name,
                'status' => $form->status,
                'submit_label' => $form->submit_label,
                'success_message' => $form->success_message,
                'fields' => array_values($form->fields->map(fn (FormField $field): array => [
                    'key' => $field->key,
                    'type' => $field->type->value,
                    'label' => $field->label,
                    'placeholder' => $field->placeholder,
                    'default_value' => $field->default_value,
                    'required' => $field->required,
                    'validation' => $field->validation,
                    'options' => $field->options,
                    'sort_order' => $field->sort_order,
                ])->all()),
            ])->all()),
            'popups' => array_values($popups->map(fn (Popup $popup): array => [
                'public_id' => $popup->public_id,
                'form' => $popup->form?->public_id,
                'name' => $popup->name,
                'status' => $popup->status,
                'title' => $popup->title,
                'text' => $popup->text,
                'size' => $popup->size->value,
                'animation' => $popup->animation->value,
                'close_on_overlay' => $popup->close_on_overlay,
                'close_on_escape' => $popup->close_on_escape,
                'show_close_button' => $popup->show_close_button,
                'mobile_fullscreen' => $popup->mobile_fullscreen,
                'launch_json' => $popup->launch_json,
            ])->all()),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function draftPage(Page $page): array
    {
        return [
            'public_id' => $page->public_id,
            'title' => $page->title,
            'slug' => $page->slug,
            'sort_order' => $page->sort_order,
            'is_home' => $page->is_home,
            'seo' => ['title' => $page->seo_title, 'description' => $page->seo_description, 'noindex' => $page->seo_noindex],
            'blocks' => array_values($page->blocks
                ->reject(fn (BlockInstance $block): bool => $block->version->definition->is_component)
                ->map(fn (BlockInstance $block): array => [
                    'public_id' => $block->public_id,
                    'definition' => $block->version->definition->slug,
                    'version' => $block->version->version,
                    'sort_order' => $block->sort_order,
                    'is_hidden' => $block->is_hidden,
                    'state' => $block->state_json,
                ])->all()),
        ];
    }
}
