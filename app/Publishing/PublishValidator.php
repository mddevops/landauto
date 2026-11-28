<?php

namespace App\Publishing;

use App\Automotive\VehicleBindings;
use App\Blocks\BlockCatalogAccess;
use App\Blocks\BlockReferenceInspector;
use App\Blocks\BlockReferenceResolver;
use App\Blocks\BlockSourceChecker;
use App\Blocks\BlockSourceFingerprint;
use App\Blocks\BlockStateValidator;
use App\Blocks\BlockVersionGrants;
use App\Blocks\LegacyBlockMigration;
use App\Blocks\Native\NativeBlockCompiler;
use App\Blocks\Native\NativeCompileException;
use App\Enums\SiteStatus;
use App\Http\Requests\SavePageRequest;
use App\Models\BlockInstance;
use App\Models\BlockVersion;
use App\Models\Page;
use App\Models\Popup;
use App\Models\PopupMedia;
use App\Models\Site;
use App\Models\SiteAsset;
use App\Models\SiteComponent;
use App\Models\User;
use App\Models\VehiclePhoto;
use App\Popups\PopupLaunch;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;

/**
 * Centralized Publish validation (P5-004). Reads the current Draft and reports what would make
 * the published Site broken. The Draft itself may stay incomplete; only Publish is blocked.
 * All lookups are scoped to the Site, so foreign Workspace data can never satisfy a reference.
 */
final class PublishValidator
{
    /** Inspector issue kind => stable Publish code. */
    private const REFERENCE_CODES = [
        'page' => 'stale_page_action',
        'block' => 'stale_scroll_action',
        'hidden_block' => 'hidden_scroll_target',
        'popup' => 'stale_popup_action',
        'popup_form' => 'popup_form_disabled',
        'asset' => 'missing_asset',
        'vehicle' => 'missing_vehicle',
    ];

    /** @var list<PublishIssue> */
    private array $errors = [];

    /** @var list<PublishIssue> */
    private array $warnings = [];

    public function __construct(
        private BlockStateValidator $states,
        private BlockSourceChecker $sources,
        private BlockCatalogAccess $access,
        private BlockVersionGrants $grants,
        private BlockReferenceInspector $references,
        private VehicleBindings $vehicles,
        private NativeBlockCompiler $native,
        private BlockSourceFingerprint $fingerprint,
        private LegacyBlockMigration $legacy,
    ) {}

    public function validate(Site $site, ?User $actor = null): PublishValidation
    {
        $this->errors = [];
        $this->warnings = [];

        if ($actor !== null && ! Gate::forUser($actor)->allows('publish', $site)) {
            $this->error('publish_forbidden', 'У вас нет права публиковать этот сайт.');
        }

        if ($site->status !== SiteStatus::Active) {
            $this->error('site_archived', 'Архивный сайт нельзя опубликовать.');
        }

        $pages = $site->pages()->regular()->orderBy('sort_order')->orderBy('id')->with('blocks.version.definition')->get();
        $this->validatePages($pages);
        // Template Pages of an enabled catalog section publish as generated pages, so their Blocks
        // pass the same access and state checks.
        $templates = $site->pages()
            ->whereHas('section', fn ($query) => $query->where('enabled', true))
            ->orderBy('id')
            ->with('blocks.version.definition')
            ->get();
        $referenced = $this->validateBlocks($site, $pages->concat($templates));
        $this->validateReferences($site);
        $this->validateAssetFiles($site, $referenced['assets']);
        $this->validateVehicles($site, $referenced['vehicles']);
        $this->validatePopups($site);

        return new PublishValidation($this->errors, $this->warnings);
    }

    /**
     * @param  Collection<int, Page>  $pages
     */
    private function validatePages(Collection $pages): void
    {
        if ($pages->where('is_home', true)->count() !== 1) {
            $this->error('home_page_missing', 'На сайте нет главной страницы.');
        }

        $seen = [];

        foreach ($pages as $page) {
            if (trim($page->title) === '') {
                $this->error('page_title_missing', 'У страницы нет названия.', page: $page->public_id);
            }

            if (preg_match(SavePageRequest::SLUG_PATTERN, $page->slug) !== 1 || mb_strlen($page->slug) > 100) {
                $this->error('page_slug_invalid', 'Адрес страницы может содержать только строчные латинские буквы, цифры и дефисы.', page: $page->public_id);
            } elseif (isset($seen[$page->slug])) {
                $this->error('page_slug_duplicate', 'Несколько страниц используют один и тот же адрес.', page: $page->public_id);
            }

            $seen[$page->slug] = true;
        }
    }

    /**
     * Pinned-schema state validation and completeness for every visible Block. Reference
     * existence is reported by the reference inspector, so it is not repeated here.
     *
     * @param  Collection<int, Page>  $pages
     * @return array{assets: array<string, true>, vehicles: array<string, true>}
     */
    private function validateBlocks(Site $site, Collection $pages): array
    {
        $licensed = $this->access->licensedBlockIds($site);
        $granted = $this->grants->grantedVersionIds($site);
        $acceptAll = new class implements BlockReferenceResolver
        {
            public function existingAssets(array $ids): array
            {
                return $ids;
            }

            public function existingPages(array $ids): array
            {
                return $ids;
            }

            public function existingBlocks(array $ids): array
            {
                return $ids;
            }

            public function existingVehicles(array $ids): array
            {
                return $ids;
            }

            public function existingPopups(array $ids): array
            {
                return $ids;
            }
        };
        $referenced = ['assets' => [], 'vehicles' => []];

        foreach ($pages as $page) {
            foreach ($page->blocks->reject(fn (BlockInstance $block): bool => $block->is_hidden || $block->version->definition->is_component) as $block) {
                $block->setRelation('page', $page);
                $this->validateOneBlock($site, $block, $page->public_id, $licensed, $granted, $acceptAll, $referenced, sectionPage: $page->isSectionPage());
            }
        }

        $home = $pages->firstWhere('is_home', true) ?? $pages->first();
        $homeId = $home?->public_id;

        foreach ($site->components()->with('version.definition')->orderBy('id')->get() as $component) {
            if ($component->is_hidden) {
                continue;
            }

            $this->validateOneBlock($site, $component, $homeId, $licensed, $granted, $acceptAll, $referenced, sectionPage: false);
        }

        return $referenced;
    }

    /**
     * @param  array<int, true>  $licensed
     * @param  array<int, true>  $granted
     * @param  array{assets: array<string, true>, vehicles: array<string, true>}  $referenced
     */
    private function validateOneBlock(
        Site $site,
        BlockInstance|SiteComponent $block,
        ?string $pageId,
        array $licensed,
        array $granted,
        BlockReferenceResolver $acceptAll,
        array &$referenced,
        bool $sectionPage,
    ): void {
        $version = $block->version;

        if ($version->definition->isWorkspacePrivate()) {
            $this->error('block_version_unavailable', 'Блок недоступен для публикации.', page: $pageId, block: $block->public_id);

            return;
        }

        $denial = isset($granted[$version->id]) ? null : $this->access->denial($site, $version->definition, $licensed);

        if ($denial !== null) {
            $this->error('block_access_denied', "«{$version->definition->name}»: {$denial}", page: $pageId, block: $block->public_id);

            return;
        }

        if (LegacyBlockMigration::isLegacy($version)) {
            if ($block instanceof BlockInstance) {
                $this->validateLegacy($site, $block, $licensed, $granted);
            } else {
                $upgrade = $this->legacy->forSiteComponent($site, $block, $licensed, $granted);
                $prefix = "«{$version->definition->name}» использует устаревшую изолированную версию {$version->version}";

                if ($upgrade->possible()) {
                    $this->error('legacy_block_upgrade_required', "{$prefix}. Обновите блок до нативной версии {$upgrade->target->version} в редакторе и опубликуйте сайт.", page: $pageId, block: $block->public_id);
                } else {
                    $this->warning('legacy_block_sandboxed', "{$prefix} и будет показан во встроенном фрейме. {$upgrade->reason}", page: $pageId, block: $block->public_id);
                }
            }
        }

        $native = NativeBlockCompiler::source($version);

        if ($native !== null && (
            $version->approved_revision === null || $version->approved_by_user_id === null || $version->approved_at === null
            || ! is_string($version->approved_source_hash)
            || preg_match('/^[a-f0-9]{64}$/', $version->approved_source_hash) !== 1
            || ! hash_equals($version->approved_source_hash, $this->fingerprint->fromVersion($version))
        )) {
            $this->error('native_approval_invalid', 'Нативный блок не имеет действующего одобрения точной версии исходного кода.', page: $pageId, block: $block->public_id);

            return;
        }

        $sourceIssues = $this->sources->checkVersion($version);

        if ($sourceIssues !== [] && $native !== null) {
            $this->error('native_block_invalid', "«{$version->definition->name}»: нативный блок не компилируется. {$sourceIssues[0]['message']}", page: $pageId, block: $block->public_id);

            return;
        }

        if ($sourceIssues !== []) {
            $this->error('block_source_rejected', 'Код блока не проходит автоматические проверки. Обратитесь к автору блока.', page: $pageId, block: $block->public_id);

            return;
        }

        $stateErrors = $this->states->errors($version->schema_json, $block->state_json, $acceptAll);

        foreach ($stateErrors as $path => $message) {
            $this->error('block_state_invalid', $message, page: $pageId, block: $block->public_id, path: $path);
        }

        if ($native !== null && $stateErrors === [] && $block instanceof BlockInstance) {
            $this->validateNativeRender($version, $native, $block, $block->page);
        } elseif ($native !== null && $stateErrors === []) {
            $scope = NativeBlockCompiler::scope($version->definition->slug, $version->version, $native);

            try {
                $this->native->render($scope, $native, $block->state_json, fn (string $assetId): string => "/_landflow/assets/validation/{$assetId}");
            } catch (NativeCompileException $exception) {
                $this->error('native_block_invalid', "«{$version->definition->name}»: {$exception->getMessage()}", page: $pageId, block: $block->public_id);
            }
        }

        if (! $sectionPage) {
            foreach ($this->states->missing($version->schema_json, $block->state_json) as $path => $message) {
                $this->error('block_required_missing', $message, page: $pageId, block: $block->public_id, path: $path);
            }
        }

        $refs = $this->states->references($version->schema_json, $block->state_json);

        foreach ($refs['assets'] as $id) {
            $referenced['assets'][$id] = true;
        }

        foreach ($refs['vehicles'] as $id) {
            $referenced['vehicles'][$id] = true;
        }
    }

    /**
     * A legacy sandboxed Block never silently stays the final runtime of a new publication
     * (ADR-009 §10): Publish is blocked while this Site can move it to its Native version, and
     * warns when it cannot (no Native version yet, no access, Quiz / Chat, incompatible data).
     *
     * @param  array<int, true>  $licensed
     * @param  array<int, true>  $granted
     */
    private function validateLegacy(Site $site, BlockInstance $block, array $licensed, array $granted): void
    {
        $version = $block->version;
        $upgrade = $this->legacy->forSite($site, $block, $licensed, $granted);
        $prefix = "«{$version->definition->name}» использует устаревшую изолированную версию {$version->version}";

        if ($upgrade->possible()) {
            $this->error('legacy_block_upgrade_required', "{$prefix}. Обновите блок до нативной версии {$upgrade->target->version} в редакторе и опубликуйте сайт.", page: $block->page->public_id, block: $block->public_id);

            return;
        }

        $this->warning('legacy_block_sandboxed', "{$prefix} и будет показан во встроенном фрейме. {$upgrade->reason}", page: $block->page->public_id, block: $block->public_id);
    }

    /**
     * Renders the Native Block with its Draft state exactly as the artifact build will, so
     * data-dependent failures (e.g. an unsafe link in a text field) block Publish up front.
     *
     * @param  array{html: string, css: string, js: string, fields: list<array<string, mixed>>}  $source
     */
    private function validateNativeRender(BlockVersion $version, array $source, BlockInstance $block, Page $page): void
    {
        $scope = NativeBlockCompiler::scope($version->definition->slug, $version->version, $source);

        try {
            $this->native->render($scope, $source, $block->state_json, fn (string $assetId): string => "/_landflow/assets/validation/{$assetId}");
        } catch (NativeCompileException $exception) {
            $this->error('native_block_invalid', "«{$version->definition->name}»: {$exception->getMessage()}", page: $page->public_id, block: $block->public_id);
        }
    }

    private function validateReferences(Site $site): void
    {
        foreach ($this->references->inspectSite($site, visibleOnly: true) as $issue) {
            $code = self::REFERENCE_CODES[$issue['kind']];

            if ($issue['severity'] === 'error') {
                $this->error($code, $issue['message'], $issue['page'], $issue['block'], $issue['target'], $issue['path']);
            } else {
                $this->warning($code, $issue['message'], $issue['page'], $issue['block'], $issue['target'], $issue['path']);
            }
        }
    }

    /**
     * @param  array<string, true>  $ids
     */
    private function validateAssetFiles(Site $site, array $ids): void
    {
        if ($ids === []) {
            return;
        }

        $assets = SiteAsset::query()->where('site_id', $site->id)->whereIn('public_id', array_keys($ids))->get();

        foreach ($assets as $asset) {
            if (! Storage::disk(SiteAsset::DISK)->exists($asset->path)) {
                $this->error('asset_file_missing', 'Файл изображения не найден в хранилище.', target: $asset->public_id);
            }
        }
    }

    /**
     * Vehicles referenced by visible Blocks must be shown on the site; incomplete vehicles warn.
     *
     * @param  array<string, true>  $referenced
     */
    private function validateVehicles(Site $site, array $referenced): void
    {
        $bindings = [];

        foreach ($this->vehicles->forSite($site) as $binding) {
            $bindings[$binding['public_id']] = $binding;
        }

        $existing = $site->vehicles()->whereIn('public_id', array_keys($referenced))->pluck('public_id')->all();

        foreach ($existing as $publicId) {
            if (! isset($bindings[$publicId])) {
                $this->error('vehicle_unavailable', 'Автомобиль скрыт на сайте или недоступен в каталоге.', target: $publicId);
            }
        }

        $activeOffers = $site->vehicles()->where('status', true)
            ->withCount(['offers' => fn ($query) => $query->where('status', true)])
            ->pluck('offers_count', 'public_id');

        foreach ($bindings as $publicId => $binding) {
            if ($binding['offers'] === []) {
                $this->warning('vehicle_without_offers', 'У автомобиля нет комплектаций.', target: $publicId);
            } elseif (count($binding['offers']) < (int) ($activeOffers[$publicId] ?? 0)) {
                $this->warning('offer_unavailable', 'Часть комплектаций автомобиля недоступна в каталоге и не будет показана.', target: $publicId);
            }

            if ($binding['media']['sets'] === [] && $binding['media']['gallery'] === []) {
                $this->warning('vehicle_without_media', 'У автомобиля нет фотографий.', target: $publicId);
            }
        }

        $this->validateMediaFiles($bindings);
    }

    /**
     * @param  array<string, array<string, mixed>>  $bindings
     */
    private function validateMediaFiles(array $bindings): void
    {
        $photoIds = [];

        foreach ($bindings as $binding) {
            foreach ($binding['media']['sets'] as $set) {
                foreach ($set['images'] as $image) {
                    $photoIds[] = $image['public_id'];
                }
            }

            foreach ($binding['media']['gallery'] as $image) {
                $photoIds[] = $image['public_id'];
            }
        }

        if ($photoIds === []) {
            return;
        }

        foreach (VehiclePhoto::query()->whereIn('public_id', $photoIds)->get() as $photo) {
            if (! Storage::disk(VehiclePhoto::DISK)->exists($photo->path)) {
                $this->error('media_file_missing', 'Файл фотографии автомобиля не найден в хранилище.', target: $photo->public_id);
            }
        }
    }

    /**
     * Every active Popup is published; its active Form must belong to the Site and have fields.
     */
    private function validatePopups(Site $site): void
    {
        $popups = $site->popups()->active()->with(['form' => fn ($query) => $query->withCount('fields')])->get();

        foreach ($popups as $popup) {
            /** @var Popup $popup */
            $form = $popup->form;

            foreach (PopupMedia::query()->where('site_id', $site->id)->whereIn('public_id', PopupLaunch::mediaIds($popup->launch_json))->get() as $file) {
                if (! Storage::disk(PopupMedia::DISK)->exists($file->path)) {
                    $this->error('popup_media_missing', 'Файл картинки попапа не найден в хранилище.', target: $popup->public_id);
                }
            }

            if ($form === null) {
                $this->warning('popup_without_form', 'К попапу не подключена форма: заявки из него приниматься не будут.', target: $popup->public_id);

                continue;
            }

            if ($form->site_id !== $site->id) {
                $this->error('popup_form_foreign', 'Попап показывает форму другого сайта.', target: $popup->public_id);

                continue;
            }

            if ($form->status && (int) $form->getAttribute('fields_count') === 0) {
                $this->error('form_fields_missing', 'В форме попапа нет ни одного поля.', target: $form->public_id);
            }
        }
    }

    private function error(string $code, string $message, ?string $page = null, ?string $block = null, ?string $target = null, ?string $path = null): void
    {
        $this->errors[] = new PublishIssue($code, $message, $page, $block, $target, $path);
    }

    private function warning(string $code, string $message, ?string $page = null, ?string $block = null, ?string $target = null, ?string $path = null): void
    {
        $this->warnings[] = new PublishIssue($code, $message, $page, $block, $target, $path);
    }
}
