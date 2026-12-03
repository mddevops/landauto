<?php

namespace App\Automotive;

use App\Catalog\AutoCatalog;
use App\Enums\MediaAngle;
use App\Enums\SiteSectionType;
use App\Enums\StockCondition;
use App\Models\Catalog\AutoSeries;
use App\Models\Site;
use App\Models\SiteStockListing;
use App\Models\StockVehicle;
use App\Models\VehiclePhoto;
use App\Stock\StockColors;
use App\Support\Money;
use Illuminate\Support\Collection;

/**
 * Stock → Vehicle binding shape for Used / Specials (X-038). Blocks reuse the same registry fields.
 * Public card gets every safe Stock fact; warehouse CRM fields never leave the server.
 *
 * @phpstan-import-type Vehicle from VehicleBindings
 */
final class StockBindings
{
    public function __construct(private AutoCatalog $catalog) {}

    /**
     * Ready Stock explicitly placed on this Site for the given section type.
     *
     * @return array{vehicles: list<Vehicle>, offers: array<string, array{price_minor: int, currency: string}>}
     */
    public function forPublication(Site $site, SiteSectionType $type): array
    {
        $condition = match ($type) {
            SiteSectionType::Used => StockCondition::Used,
            SiteSectionType::Specials => StockCondition::New,
            default => null,
        };

        if ($condition === null) {
            return ['vehicles' => [], 'offers' => []];
        }

        $listings = SiteStockListing::query()
            ->visibleFor($site, $condition)
            ->with([
                'stockVehicle.photos' => fn ($query) => $query->orderBy('sort_order')->orderBy('id'),
                'photos' => fn ($query) => $query->orderBy('sort_order')->orderBy('id'),
            ])
            ->get();

        if ($listings->isEmpty()) {
            return ['vehicles' => [], 'offers' => []];
        }

        $series = $this->catalog->seriesByRefs($listings->map(fn (SiteStockListing $listing): string => $listing->stockVehicle->catalog_series_ref)->all());
        $bindings = [];
        $money = [];

        foreach ($listings as $listing) {
            $vehicle = $listing->stockVehicle;
            $priceMinor = $listing->price_minor ?? $vehicle->price_minor;
            $currency = $listing->price_minor === null ? $vehicle->currency : ($listing->currency ?? $vehicle->currency);
            $row = $series->get($vehicle->catalog_series_ref);

            if (! $row instanceof AutoSeries) {
                continue;
            }

            $title = $this->catalog->title($row);
            $offerId = $vehicle->public_id;
            $priceLabel = $priceMinor === null
                ? null
                : Money::format($priceMinor, $currency);
            $rrpLabel = $vehicle->rrp_minor !== null && ($priceMinor === null || $vehicle->rrp_minor > $priceMinor)
                ? Money::format($vehicle->rrp_minor, $currency)
                : null;
            $equipment = $vehicle->catalog_equipment_ref === null
                ? null
                : $this->catalog->equipment($row, $vehicle->catalog_equipment_ref);
            $facts = $this->catalog->trims($row);
            $trim = null;

            if ($equipment !== null) {
                foreach ($facts as $candidate) {
                    foreach ($candidate['equipments'] as $item) {
                        if ($item->id === $equipment->id) {
                            $trim = $candidate;
                            break 2;
                        }
                    }
                }
            }

            $trim ??= $facts[0] ?? null;
            $modificationFacts = $trim['facts'] ?? null;
            $options = $equipment === null
                ? []
                : ($this->catalog->options([$equipment->id])[$equipment->id] ?? []);
            $characteristics = $modificationFacts === null
                ? []
                : ($this->catalog->characteristics([$trim['modification']->id])[$trim['modification']->id] ?? []);
            $benefits = self::stockBenefits($vehicle, $currency);

            $offers = [[
                'public_id' => $offerId,
                'modification' => [
                    'name' => $modificationFacts?->label() ?? ($vehicle->body_name ?? $row->name),
                    'summary' => $modificationFacts?->summary() ?? '',
                    'specs' => $modificationFacts?->specs() ?? [],
                ],
                'equipment' => ['name' => $equipment?->displayName() ?? 'Комплектация'],
                'price_label' => $priceLabel,
                'rrp_label' => $rrpLabel,
                'availability_label' => $vehicle->availability->label(),
                'badge' => $vehicle->condition->label(),
                'benefits' => $benefits,
                'characteristics' => $characteristics,
                'options' => $options,
            ]];

            if ($priceMinor !== null) {
                $money[$offerId] = [
                    'price_minor' => $priceMinor,
                    'currency' => $currency,
                ];
            }

            $country = $row->generation->model->mark->country;
            $bindings[] = [
                'public_id' => $vehicle->public_id,
                'kind' => 'stock',
                'mark' => $title['mark'],
                'model' => $title['model'],
                'generation' => $title['generation'],
                'years' => $title['years'],
                'series' => $title['series'],
                'title' => trim("{$title['title']} {$vehicle->year}"),
                'country' => $country !== null && $country !== '' ? $country : null,
                'description' => $vehicle->description,
                'price_from_label' => $priceLabel,
                'benefit_up_to_label' => self::benefitUpToLabel($vehicle, $currency),
                ...self::unit($vehicle),
                'media' => $this->media($vehicle, $listing->photos_custom ? $listing->photos : $vehicle->photos, $listing->photos_custom ? $listing->public_id : $vehicle->public_id),
                'offers' => $offers,
            ];
        }

        return ['vehicles' => $bindings, 'offers' => $money];
    }

    /**
     * Merge Stock bindings for every Stock-fed section enabled on the Site.
     *
     * @return array{vehicles: list<Vehicle>, offers: array<string, array{price_minor: int, currency: string}>}
     */
    public function forEnabledSections(Site $site): array
    {
        $vehicles = [];
        $offers = [];
        $seen = [];

        foreach ($site->sections()->where('enabled', true)->orderBy('sort_order')->orderBy('id')->get() as $section) {
            if (! $section->type->fromStock()) {
                continue;
            }

            $batch = $this->forPublication($site, $section->type);

            foreach ($batch['vehicles'] as $vehicle) {
                if (isset($seen[$vehicle['public_id']])) {
                    continue;
                }
                $seen[$vehicle['public_id']] = true;
                $vehicles[] = $vehicle;
            }

            $offers = [...$offers, ...$batch['offers']];
        }

        return ['vehicles' => $vehicles, 'offers' => $offers];
    }

    /**
     * Safe Stock unit facts for public cards / future blocks (no warehouse CRM).
     *
     * @return array{
     *     condition: array{value: string, label: string},
     *     year: int,
     *     body: string|null,
     *     color: array{name: string, hex: string|null, palette_id: string|null},
     *     mileage_km: int|null,
     *     owners_count: int|null,
     *     vin: string|null,
     *     registration_number: string|null,
     *     body_number: string|null,
     *     steering: array{value: string, label: string},
     *     condition_grade: array{value: string, label: string}|null,
     *     availability: array{value: string, label: string},
     *     is_certified: bool,
     *     registered_in_ru: bool,
     *     no_mileage_in_ru: bool,
     *     vat_available: bool,
     *     on_warranty: bool,
     *     not_customs_cleared: bool,
     *     trade_in_benefit_label: string|null,
     *     direct_benefit_label: string|null,
     *     rrp_label: string|null,
     *     location_address: string|null,
     *     source_url: string|null,
     *     video_url: string|null,
     *     panorama_url: string|null,
     *     selected_options: list<string>,
     *     purchased_year: int|null,
     *     purchased_month: int|null
     * }
     */
    private static function unit(StockVehicle $vehicle): array
    {
        $currency = $vehicle->currency;

        return [
            'condition' => [
                'value' => $vehicle->condition->value,
                'label' => $vehicle->condition->label(),
            ],
            'year' => $vehicle->year,
            'body' => $vehicle->body_name,
            'color' => [
                'name' => $vehicle->color_name,
                'hex' => $vehicle->color_swatch_hex,
                'palette_id' => StockColors::idByHex($vehicle->color_swatch_hex),
            ],
            'mileage_km' => $vehicle->mileage_km,
            'owners_count' => $vehicle->owners_count,
            'vin' => $vehicle->vin,
            'registration_number' => $vehicle->registration_number,
            'body_number' => $vehicle->body_number,
            'steering' => [
                'value' => $vehicle->steering->value,
                'label' => $vehicle->steering->label(),
            ],
            'condition_grade' => $vehicle->condition_grade === null
                ? null
                : [
                    'value' => $vehicle->condition_grade->value,
                    'label' => $vehicle->condition_grade->label(),
                ],
            'availability' => [
                'value' => $vehicle->availability->value,
                'label' => $vehicle->availability->label(),
            ],
            'is_certified' => $vehicle->is_certified,
            'registered_in_ru' => $vehicle->registered_in_ru,
            'no_mileage_in_ru' => $vehicle->no_mileage_in_ru,
            'vat_available' => $vehicle->vat_available,
            'on_warranty' => $vehicle->on_warranty,
            'not_customs_cleared' => $vehicle->not_customs_cleared,
            'trade_in_benefit_label' => $vehicle->trade_in_benefit_minor === null
                ? null
                : Money::format($vehicle->trade_in_benefit_minor, $currency),
            'direct_benefit_label' => $vehicle->direct_benefit_minor === null
                ? null
                : Money::format($vehicle->direct_benefit_minor, $currency),
            'rrp_label' => $vehicle->rrp_minor === null
                ? null
                : Money::format($vehicle->rrp_minor, $currency),
            'location_address' => $vehicle->location_address,
            'source_url' => $vehicle->source_url,
            'video_url' => $vehicle->video_url,
            'panorama_url' => $vehicle->panorama_url,
            'selected_options' => $vehicle->selected_options ?? [],
            'purchased_year' => $vehicle->purchased_year,
            'purchased_month' => $vehicle->purchased_month,
        ];
    }

    private static function benefitUpToLabel(StockVehicle $vehicle, string $currency): ?string
    {
        $sum = (int) $vehicle->trade_in_benefit_minor + (int) $vehicle->direct_benefit_minor;

        return $sum > 0 ? Money::format($sum, $currency) : null;
    }

    /**
     * @return list<array{label: string, amount_label: string}>
     */
    private static function stockBenefits(StockVehicle $vehicle, string $currency): array
    {
        $benefits = [];

        if ($vehicle->trade_in_benefit_minor !== null && $vehicle->trade_in_benefit_minor > 0) {
            $benefits[] = [
                'label' => 'Трейд-ин',
                'amount_label' => Money::format($vehicle->trade_in_benefit_minor, $currency),
            ];
        }

        if ($vehicle->direct_benefit_minor !== null && $vehicle->direct_benefit_minor > 0) {
            $benefits[] = [
                'label' => 'Прямая выгода',
                'amount_label' => Money::format($vehicle->direct_benefit_minor, $currency),
            ];
        }

        return $benefits;
    }

    /**
     * @param  Collection<int, VehiclePhoto>  $photos
     * @return array{source: string|null, primary_angle: string|null, sets: list<array{public_id: string, name: string, swatch_hex: string|null, images: list<array{public_id: string, angle: string, label: string, url: string, width: int, height: int}>}>, gallery: list<array{public_id: string, url: string, width: int, height: int}>}
     */
    private function media(StockVehicle $vehicle, Collection $photos, string $setId): array
    {
        $gallery = array_values($photos->map(fn (VehiclePhoto $photo): array => [
            'public_id' => $photo->public_id,
            'url' => $photo->url(),
            'width' => $photo->width,
            'height' => $photo->height,
        ])->all());

        $images = array_values($photos->map(fn (VehiclePhoto $photo): array => [
            'public_id' => $photo->public_id,
            'angle' => MediaAngle::SideLeft->value,
            'label' => MediaAngle::SideLeft->label(),
            'url' => $photo->url(),
            'width' => $photo->width,
            'height' => $photo->height,
        ])->all());

        return [
            'source' => 'stock',
            'primary_angle' => MediaAngle::SideLeft->value,
            'sets' => $images === [] ? [] : [[
                'public_id' => $setId,
                'name' => $vehicle->color_name,
                'swatch_hex' => $vehicle->color_swatch_hex,
                'images' => $images,
            ]],
            'gallery' => $gallery,
        ];
    }
}
