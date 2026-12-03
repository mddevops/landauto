<?php

namespace App\Automotive;

use App\Catalog\AutoCatalog;
use App\Catalog\ModificationFacts;
use App\Models\Catalog\AutoEquipment;
use App\Models\Catalog\AutoModification;
use App\Models\Catalog\AutoSeries;
use App\Models\Site;
use App\Models\SiteOffer;
use App\Models\SiteStockListing;
use App\Models\SiteVehicle;
use App\Models\VehicleColor;
use App\Stock\StockColors;
use Illuminate\Support\Collection;

/**
 * Compact filterable facts for public vehicle listings (D-135 / X-049).
 * Lives on catalog.vehicles so published listing pages keep facts after offer specs are stripped.
 *
 * @phpstan-type FilterFacts array{
 *     country: string|null,
 *     prices: list<int>,
 *     availabilities: list<string>,
 *     bodies: list<string>,
 *     transmissions: list<string>,
 *     drives: list<string>,
 *     engines: list<string>,
 *     volumes: list<float>,
 *     powers: list<int>,
 *     accelerations: list<float>,
 *     consumptions: list<float>,
 *     seats: list<int>,
 *     clearances: list<int>,
 *     trunks: list<int>,
 *     color_ids: list<string>,
 *     year_from: int|null,
 *     year_to: int|null,
 *     steering: string|null,
 *     mileage_km: int|null,
 *     owners_count: int|null
 * }
 */
final class ListingFilterFacts
{
    public function __construct(private AutoCatalog $catalog) {}

    /**
     * @param  Collection<int, SiteVehicle>  $vehicles
     * @param  Collection<string, AutoSeries>  $series
     * @return array<string, FilterFacts>
     */
    public function forSiteVehicles(Collection $vehicles, Collection $series): array
    {
        if ($vehicles->isEmpty()) {
            return [];
        }

        $keys = [];

        foreach ($vehicles as $vehicle) {
            $row = $series->get($vehicle->catalog_series_ref);

            if (! $row instanceof AutoSeries) {
                continue;
            }

            $keys[$row->id] = [
                ...($keys[$row->id] ?? []),
                ...$vehicle->offers->map(fn (SiteOffer $offer): string => $offer->catalog_equipment_ref)->all(),
            ];
        }

        $equipments = $this->catalog->equipments($keys);
        $modifications = $equipments->map(fn (AutoEquipment $equipment) => $equipment->modification)->unique('id')->values();
        $facts = $this->catalog->facts($modifications);
        $dimensions = $this->dimensions($modifications->map(fn (AutoModification $modification): int => $modification->id)->all());
        $result = [];

        foreach ($vehicles as $vehicle) {
            $row = $series->get($vehicle->catalog_series_ref);

            if (! $row instanceof AutoSeries) {
                continue;
            }

            $bucket = self::empty($row->generation->model->mark->country);
            $generation = $row->generation;
            $bucket['year_from'] = $generation->year_from;
            $bucket['year_to'] = $generation->year_to;
            $bucket['bodies'] = self::uniqueStrings([$row->name]);

            foreach ($vehicle->offers as $offer) {
                if (! $equipments->has("{$row->id}|{$offer->catalog_equipment_ref}")) {
                    continue;
                }

                /** @var AutoEquipment $equipment */
                $equipment = $equipments["{$row->id}|{$offer->catalog_equipment_ref}"];
                self::mergeOffer(
                    $bucket,
                    $facts[$equipment->modification_id],
                    $offer->price_minor,
                    $offer->availability?->value,
                    $dimensions[$equipment->modification_id] ?? null,
                );
            }

            foreach ($vehicle->colors as $color) {
                /** @var VehicleColor $color */
                $colorId = StockColors::idByHex($color->swatch_hex);

                if ($colorId !== null) {
                    $bucket['color_ids'][] = $colorId;
                }
            }

            $bucket['color_ids'] = self::uniqueStrings($bucket['color_ids']);
            $result[$vehicle->public_id] = self::normalize($bucket);
        }

        return $result;
    }

    /**
     * @param  Collection<int, SiteStockListing>  $listings
     * @param  Collection<string, AutoSeries>  $series
     * @return array<string, FilterFacts>
     */
    public function forStockListings(Collection $listings, Collection $series): array
    {
        if ($listings->isEmpty()) {
            return [];
        }

        $trimsBySeries = [];
        $modificationIds = [];

        foreach ($series as $ref => $row) {
            $trims = $this->catalog->trims($row);
            $trimsBySeries[$ref] = $trims;

            foreach ($trims as $trim) {
                $modificationIds[] = $trim['modification']->id;
            }
        }

        $dimensions = $this->dimensions(array_values(array_unique($modificationIds)));
        $result = [];

        foreach ($listings as $listing) {
            $vehicle = $listing->stockVehicle;
            $row = $series->get($vehicle->catalog_series_ref);

            if (! $row instanceof AutoSeries) {
                continue;
            }

            $bucket = self::empty($row->generation->model->mark->country);
            $bucket['year_from'] = $vehicle->year;
            $bucket['year_to'] = $vehicle->year;
            $bucket['steering'] = $vehicle->steering->value;
            $bucket['mileage_km'] = $vehicle->mileage_km;
            $bucket['owners_count'] = $vehicle->owners_count;
            $bucket['availabilities'] = [$vehicle->availability->value];
            $bucket['bodies'] = self::uniqueStrings([
                $vehicle->body_name,
                $row->name,
            ]);
            $price = $listing->price_minor ?? $vehicle->price_minor;

            if ($price !== null) {
                $bucket['prices'] = [$price];
            }

            $colorId = StockColors::idByHex($vehicle->color_swatch_hex);

            if ($colorId !== null) {
                $bucket['color_ids'] = [$colorId];
            }

            $trim = $this->stockTrim($vehicle->catalog_modification_ref, $vehicle->catalog_equipment_ref, $trimsBySeries[$vehicle->catalog_series_ref] ?? []);

            if ($trim !== null) {
                self::mergeOffer(
                    $bucket,
                    $trim['facts'],
                    null,
                    null,
                    $dimensions[$trim['modification']->id] ?? null,
                );
            }

            $result[$vehicle->public_id] = self::normalize($bucket);
        }

        return $result;
    }

    /**
     * Visible Site vehicles with offers and colours for filter enrichment.
     *
     * @return Collection<int, SiteVehicle>
     */
    public function loadSiteVehicles(Site $site): Collection
    {
        return $site->vehicles()
            ->where('status', true)
            ->ordered()
            ->with([
                'offers' => fn ($query) => $query->where('status', true)->ordered(),
                'colors',
            ])
            ->get();
    }

    /**
     * @param  list<array{modification: AutoModification, facts: ModificationFacts, equipments: list<AutoEquipment>}>  $trims
     * @return array{modification: AutoModification, facts: ModificationFacts, equipments: list<AutoEquipment>}|null
     */
    private function stockTrim(?string $modificationRef, ?string $equipmentRef, array $trims): ?array
    {
        if ($modificationRef !== null) {
            foreach ($trims as $trim) {
                if ((string) $trim['modification']->external_id === $modificationRef) {
                    return $trim;
                }
            }
        }

        if ($equipmentRef !== null) {
            foreach ($trims as $trim) {
                foreach ($trim['equipments'] as $equipment) {
                    if ($equipment->external_key === $equipmentRef) {
                        return $trim;
                    }
                }
            }
        }

        return $trims[0] ?? null;
    }

    /**
     * @param  array<int, int>  $modificationIds
     * @return array<int, array{seats: int|null, clearance: int|null, trunk: int|null}>
     */
    private function dimensions(array $modificationIds): array
    {
        if ($modificationIds === []) {
            return [];
        }

        $sections = $this->catalog->characteristics($modificationIds);
        $result = [];

        foreach ($sections as $modificationId => $groups) {
            $seats = null;
            $clearance = null;
            $trunk = null;

            foreach ($groups as $group) {
                foreach ($group['items'] as $item) {
                    $label = mb_strtolower($item['label']);
                    $number = self::firstInt($item['value']);

                    if ($number === null) {
                        continue;
                    }

                    if ($seats === null && str_contains($label, 'мест') && ! str_contains($label, 'багаж')) {
                        $seats = $number;
                    }

                    if ($clearance === null && (str_contains($label, 'клиренс') || str_contains($label, 'дорожный просвет'))) {
                        $clearance = $number;
                    }

                    if ($trunk === null && str_contains($label, 'багаж')) {
                        $trunk = $number;
                    }
                }
            }

            $result[$modificationId] = [
                'seats' => $seats,
                'clearance' => $clearance,
                'trunk' => $trunk,
            ];
        }

        return $result;
    }

    /**
     * @param  FilterFacts  $bucket
     * @param  array{seats: int|null, clearance: int|null, trunk: int|null}|null  $dimensions
     */
    private static function mergeOffer(
        array &$bucket,
        ModificationFacts $facts,
        ?int $priceMinor,
        ?string $availability,
        ?array $dimensions,
    ): void {
        if ($priceMinor !== null) {
            $bucket['prices'][] = $priceMinor;
        }

        if ($availability !== null) {
            $bucket['availabilities'][] = $availability;
        }

        if ($facts->transmission !== null) {
            $bucket['transmissions'][] = $facts->transmission;
        }

        if ($facts->drive !== null) {
            $bucket['drives'][] = $facts->drive;
        }

        if ($facts->engine !== null) {
            $bucket['engines'][] = $facts->engine;
        }

        $volume = self::toFloat($facts->volume);

        if ($volume !== null) {
            $bucket['volumes'][] = $volume;
        }

        if ($facts->power !== null) {
            $bucket['powers'][] = $facts->power;
        }

        $acceleration = self::toFloat($facts->acceleration);

        if ($acceleration !== null) {
            $bucket['accelerations'][] = $acceleration;
        }

        $consumption = self::toFloat($facts->consumption);

        if ($consumption !== null) {
            $bucket['consumptions'][] = $consumption;
        }

        if ($dimensions !== null) {
            if ($dimensions['seats'] !== null) {
                $bucket['seats'][] = $dimensions['seats'];
            }

            if ($dimensions['clearance'] !== null) {
                $bucket['clearances'][] = $dimensions['clearance'];
            }

            if ($dimensions['trunk'] !== null) {
                $bucket['trunks'][] = $dimensions['trunk'];
            }
        }
    }

    /**
     * @return FilterFacts
     */
    public static function emptyPublic(): array
    {
        return self::empty(null);
    }

    /**
     * @return FilterFacts
     */
    private static function empty(?string $country): array
    {
        return [
            'country' => $country !== null && $country !== '' ? $country : null,
            'prices' => [],
            'availabilities' => [],
            'bodies' => [],
            'transmissions' => [],
            'drives' => [],
            'engines' => [],
            'volumes' => [],
            'powers' => [],
            'accelerations' => [],
            'consumptions' => [],
            'seats' => [],
            'clearances' => [],
            'trunks' => [],
            'color_ids' => [],
            'year_from' => null,
            'year_to' => null,
            'steering' => null,
            'mileage_km' => null,
            'owners_count' => null,
        ];
    }

    /**
     * @param  FilterFacts  $bucket
     * @return FilterFacts
     */
    private static function normalize(array $bucket): array
    {
        $bucket['prices'] = self::uniqueInts($bucket['prices']);
        $bucket['availabilities'] = self::uniqueStrings($bucket['availabilities']);
        $bucket['bodies'] = self::uniqueStrings($bucket['bodies']);
        $bucket['transmissions'] = self::uniqueStrings($bucket['transmissions']);
        $bucket['drives'] = self::uniqueStrings($bucket['drives']);
        $bucket['engines'] = self::uniqueStrings($bucket['engines']);
        $bucket['volumes'] = self::uniqueFloats($bucket['volumes']);
        $bucket['powers'] = self::uniqueInts($bucket['powers']);
        $bucket['accelerations'] = self::uniqueFloats($bucket['accelerations']);
        $bucket['consumptions'] = self::uniqueFloats($bucket['consumptions']);
        $bucket['seats'] = self::uniqueInts($bucket['seats']);
        $bucket['clearances'] = self::uniqueInts($bucket['clearances']);
        $bucket['trunks'] = self::uniqueInts($bucket['trunks']);
        $bucket['color_ids'] = self::uniqueStrings($bucket['color_ids']);

        return $bucket;
    }

    /**
     * @param  list<string|null>  $values
     * @return list<string>
     */
    private static function uniqueStrings(array $values): array
    {
        $out = [];

        foreach ($values as $value) {
            if ($value !== null && $value !== '' && ! in_array($value, $out, true)) {
                $out[] = $value;
            }
        }

        return $out;
    }

    /**
     * @param  list<int>  $values
     * @return list<int>
     */
    private static function uniqueInts(array $values): array
    {
        return array_values(array_unique($values));
    }

    /**
     * @param  list<float>  $values
     * @return list<float>
     */
    private static function uniqueFloats(array $values): array
    {
        $out = [];

        foreach ($values as $value) {
            $key = (string) $value;

            if (! array_key_exists($key, $out)) {
                $out[$key] = $value;
            }
        }

        return array_values($out);
    }

    private static function toFloat(?string $value): ?float
    {
        if ($value === null || $value === '') {
            return null;
        }

        $normalized = str_replace(',', '.', preg_replace('/[^\d.,\-]/', '', $value) ?? '');

        return is_numeric($normalized) ? (float) $normalized : null;
    }

    private static function firstInt(string $value): ?int
    {
        return preg_match('/(\d+)/', $value, $match) === 1 ? (int) $match[1] : null;
    }
}
