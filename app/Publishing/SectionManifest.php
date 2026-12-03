<?php

namespace App\Publishing;

use App\Automotive\SectionCatalog;
use App\Automotive\VehiclePages;
use App\Enums\SectionPageRole;
use App\Enums\SiteSectionType;
use App\Models\Page;
use App\Models\Site;
use App\Models\SiteSection;
use App\Models\SiteVehicle;
use App\Models\SiteVehicleSlugRedirect;
use App\Support\SitePaths;
use Symfony\Component\Uid\Ulid;

/**
 * Vehicle sections of a Publish (ADR-011 §5 / X-038): every address becomes its own manifest page.
 *
 * @phpstan-import-type VehiclePage from VehiclePages
 * @phpstan-import-type PageContext from SectionCatalog
 * @phpstan-import-type CatalogProps from SectionCatalog
 */
final class SectionManifest
{
    /** Generated pages sort after every ordinary Page. */
    public const SORT_OFFSET = 1_000_000;

    /** Length of `published_pages.slug`. */
    public const PATH_MAX = 255;

    public function __construct(private SectionCatalog $catalog) {}

    /**
     * @param  list<string>  $publishedSiteVehicles  public ids of Site vehicles in the manifest
     * @param  list<string>  $publishedStockVehicles  public ids of Stock vehicles in the manifest
     * @param  callable(Page): array{blocks: list<array<string, mixed>>, vehicles: list<string>}  $blocks
     * @return array{catalog: array<string, mixed>|null, sections: list<array<string, mixed>>, pages: list<array<string, mixed>>}|null
     */
    public function build(Site $site, array $publishedSiteVehicles, callable $blocks, array $publishedStockVehicles = []): ?array
    {
        $sections = [];
        $pages = [];
        $primary = null;

        foreach ($this->catalog->enabled($site) as $section) {
            $props = $this->catalog->props($site, $section);

            if ($props === null) {
                continue;
            }

            $allow = $section->type->fromStock() ? $publishedStockVehicles : $publishedSiteVehicles;
            $vehicles = array_values(array_filter(
                $props['vehicles'],
                fn (array $vehicle): bool => in_array($vehicle['public_id'], $allow, true),
            ));
            $templates = $section->pages()->with('blocks.version.definition')->get()
                ->keyBy(fn (Page $page): string => $page->section_role->value);

            foreach ($this->addresses($section, $vehicles) as $address) {
                $template = $templates->get($address['context']['role']);
                $path = SitePaths::join($section->prefix, ...$address['segments']);

                if (! $template instanceof Page || strlen($path) > self::PATH_MAX) {
                    continue;
                }

                $content = $blocks($template);
                $pages[] = [
                    'public_id' => self::pageId($template->public_id, $path),
                    'slug' => $path,
                    'is_home' => false,
                    'title' => $address['title'],
                    'sort_order' => self::SORT_OFFSET + count($pages),
                    'seo' => [
                        'title' => $address['seo_title'] ?? $template->seo_title ?? $section->title,
                        'description' => $template->seo_description,
                        'indexable' => ! $template->seo_noindex,
                    ],
                    'blocks' => $content['blocks'],
                    'section' => [
                        'public_id' => $section->public_id,
                        'template' => $template->public_id,
                        'context' => $address['context'],
                        'vehicles' => $content['vehicles'],
                    ],
                ];
            }

            $blob = [
                'public_id' => $section->public_id,
                'type' => $section->type->value,
                'kind' => $props['kind'],
                'title' => $section->title,
                'prefix' => $section->prefix,
                'root' => $props['root'],
                'source' => $props['source'],
                'pages' => $props['pages'],
                'vehicles' => $vehicles,
                'redirects' => $this->redirects($site, $section, $vehicles),
            ];
            $sections[] = $blob;

            if ($primary === null && in_array($section->type, SiteSectionType::vehicleSections(), true)) {
                $primary = $blob;
            }
        }

        if ($sections === []) {
            return null;
        }

        return [
            'catalog' => $primary ?? $sections[0],
            'sections' => $sections,
            'pages' => $pages,
        ];
    }

    /**
     * Deterministic ULID-shaped id of a generated page.
     */
    public static function pageId(string $template, string $path): string
    {
        return strtolower((string) Ulid::fromBinary(substr(hash('sha256', "{$template}|{$path}", true), 0, 16)));
    }

    /**
     * @param  list<VehiclePage>  $vehicles
     * @return list<array{segments: array<int, string>, title: string, seo_title: string|null, context: PageContext}>
     */
    private function addresses(SiteSection $section, array $vehicles): array
    {
        if ($section->type->atRoot()) {
            return array_map(fn (array $vehicle): array => [
                'segments' => [$vehicle['slug']],
                'title' => $vehicle['title'],
                'seo_title' => $vehicle['title'],
                'context' => [
                    'role' => SectionPageRole::Item->value,
                    'mark' => $vehicle['mark']['segment'],
                    'model' => $vehicle['model']['segment'],
                    'vehicle' => $vehicle['public_id'],
                ],
            ], $vehicles);
        }

        $addresses = [[
            'segments' => [],
            'title' => $section->title,
            'seo_title' => null,
            'context' => ['role' => SectionPageRole::Index->value, 'mark' => null, 'model' => null, 'vehicle' => null],
        ]];

        $stock = $section->type->fromStock();

        foreach (collect($vehicles)->groupBy(fn (array $vehicle): string => $vehicle['mark']['segment']) as $mark => $byMark) {
            $mark = (string) $mark;
            $markName = $byMark->first()['mark']['name'];
            $addresses[] = [
                'segments' => [$mark],
                'title' => $markName,
                'seo_title' => "{$markName} — {$section->title}",
                'context' => ['role' => SectionPageRole::Mark->value, 'mark' => $mark, 'model' => null, 'vehicle' => null],
            ];

            if ($stock) {
                foreach ($byMark->groupBy(fn (array $vehicle): string => $vehicle['model']['segment']) as $model => $byModel) {
                    $model = (string) $model;
                    $modelName = $byModel->first()['model']['name'];
                    $addresses[] = [
                        'segments' => [$mark, $model],
                        'title' => "{$markName} {$modelName}",
                        'seo_title' => "{$markName} {$modelName} — {$section->title}",
                        'context' => ['role' => SectionPageRole::Model->value, 'mark' => $mark, 'model' => $model, 'vehicle' => null],
                    ];

                    foreach ($byModel as $vehicle) {
                        $addresses[] = [
                            'segments' => [$mark, $model, $vehicle['slug']],
                            'title' => $vehicle['title'],
                            'seo_title' => $vehicle['title'],
                            'context' => [
                                'role' => SectionPageRole::Item->value,
                                'mark' => $mark,
                                'model' => $model,
                                'vehicle' => $vehicle['public_id'],
                            ],
                        ];
                    }
                }

                continue;
            }

            foreach ($byMark as $vehicle) {
                $addresses[] = [
                    'segments' => [$mark, $vehicle['slug']],
                    'title' => $vehicle['title'],
                    'seo_title' => $vehicle['title'],
                    'context' => [
                        'role' => SectionPageRole::Item->value,
                        'mark' => $mark,
                        'model' => $vehicle['model']['segment'],
                        'vehicle' => $vehicle['public_id'],
                    ],
                ];
            }
        }

        return $addresses;
    }

    /**
     * @param  list<VehiclePage>  $vehicles
     * @return array{prefixes: list<string>, vehicles: array<string, string>}
     */
    private function redirects(Site $site, SiteSection $section, array $vehicles): array
    {
        $prefixes = $section->redirects()->pluck('prefix')
            ->map(fn (mixed $prefix): string => (string) $prefix)
            ->sort()->values()->all();
        $byId = collect($vehicles)->keyBy('public_id');
        $moved = [];

        if (! $section->type->fromStock()) {
            $root = $section->type->atRoot();
            $site->vehicles()->whereIn('public_id', $byId->keys()->all())->with('slugRedirects')->get()
                ->each(function (SiteVehicle $vehicle) use ($byId, $root, &$moved): void {
                    /** @var VehiclePage $page */
                    $page = $byId->get($vehicle->public_id);

                    foreach ($vehicle->slugRedirects as $redirect) {
                        /** @var SiteVehicleSlugRedirect $redirect */
                        $moved[$root ? $redirect->slug : "{$page['mark']['segment']}/{$redirect->slug}"] = $page['slug'];
                    }
                });
        }

        ksort($moved);

        return ['prefixes' => array_values(array_filter($prefixes, fn (string $prefix): bool => $prefix !== '')), 'vehicles' => $moved];
    }
}
