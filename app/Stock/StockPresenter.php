<?php

namespace App\Stock;

use App\Catalog\AutoCatalog;
use App\Catalog\ModificationFacts;
use App\Enums\StockCondition;
use App\Enums\StockSteering;
use App\Models\Catalog\AutoEquipment;
use App\Models\StockVehicle;
use App\Models\VehiclePhoto;
use App\Support\Money;

/**
 * Browser-safe Stock view models (ADR-012). No numeric IDs leave this class.
 */
final class StockPresenter
{
    public function __construct(private AutoCatalog $catalog) {}

    /**
     * @return array<string, mixed>
     */
    public function card(StockVehicle $vehicle): array
    {
        $series = $this->catalog->series($vehicle->catalog_series_ref);
        $names = $series === null ? null : $this->catalog->title($series);
        $cover = $vehicle->relationLoaded('photos')
            ? $vehicle->photos->first()
            : $vehicle->photos()->orderBy('sort_order')->orderBy('id')->first();

        return [
            'public_id' => $vehicle->public_id,
            'title' => $names['title'] ?? 'Автомобиль',
            'mark' => $names['mark'] ?? null,
            'model' => $names['model'] ?? null,
            'body_name' => $vehicle->body_name,
            'stock_number' => $vehicle->stock_number,
            'inner_id' => $vehicle->inner_id,
            'path_key' => $vehicle->publicPathKey(),
            'condition' => $vehicle->condition->value,
            'condition_label' => $vehicle->condition->label(),
            'status' => $vehicle->status->value,
            'status_label' => $vehicle->status->label(),
            'year' => $vehicle->year,
            'color_name' => $vehicle->color_name,
            'color_swatch_hex' => $vehicle->color_swatch_hex,
            'mileage_km' => $vehicle->mileage_km,
            'owners_count' => $vehicle->owners_count,
            'availability' => $vehicle->availability->value,
            'availability_label' => $vehicle->availability->label(),
            'is_withdrawn' => $vehicle->is_withdrawn,
            'warehouse_status_label' => $vehicle->is_withdrawn ? 'Выбыл' : 'На складе',
            'price' => $vehicle->price_minor === null ? null : Money::format($vehicle->price_minor, $vehicle->currency),
            'photos_count' => $vehicle->relationLoaded('photos')
                ? $vehicle->photos->count()
                : $vehicle->photos()->count(),
            'cover_url' => $cover?->url(),
        ];
    }

    /**
     * Cascading catalog keys + editable field values for the shared StockForm (edit mode).
     *
     * @return array<string, mixed>
     */
    public function formValues(StockVehicle $vehicle): array
    {
        $series = $this->catalog->series($vehicle->catalog_series_ref);
        $markUrl = '';
        $modelUrl = '';
        $generationKey = '';

        if ($series !== null) {
            $model = $series->generation->model;
            $markUrl = $model->mark->url;
            $modelUrl = $model->url;
            $generationKey = (string) $series->generation->external_id;
        }

        $matchedColor = StockColors::idByHex($vehicle->color_swatch_hex)
            ?? StockColors::idByName($vehicle->color_name);

        return [
            'mark' => $markUrl,
            'model' => $modelUrl,
            'generation' => $generationKey,
            'series' => $vehicle->catalog_series_ref,
            'modification' => $vehicle->catalog_modification_ref ?? '',
            'equipment' => $vehicle->catalog_equipment_ref ?? '',
            'year' => (string) $vehicle->year,
            'body_name' => $vehicle->body_name ?? '',
            'color_id' => $matchedColor ?? '',
            'color_name' => $vehicle->color_name,
            'color_swatch_hex' => $vehicle->color_swatch_hex ?? '',
            'steering' => $vehicle->steering->value,
            'options' => $vehicle->selected_options ?? [],
            'mileage_km' => $vehicle->mileage_km === null ? '' : (string) $vehicle->mileage_km,
            'owners_count' => $vehicle->owners_count === null ? '' : (string) $vehicle->owners_count,
            'condition_grade' => $vehicle->condition_grade !== null ? $vehicle->condition_grade->value : '',
            'vin' => $vehicle->vin ?? '',
            'registration_number' => $vehicle->registration_number ?? '',
            'body_number' => $vehicle->body_number ?? '',
            'pts_document_type' => $vehicle->pts_document_type !== null ? $vehicle->pts_document_type->value : '',
            'pts_number' => $vehicle->pts_number ?? '',
            'sts_number' => $vehicle->sts_number ?? '',
            'on_warranty' => $vehicle->on_warranty,
            'is_certified' => $vehicle->is_certified,
            'not_customs_cleared' => $vehicle->not_customs_cleared,
            'no_mileage_in_ru' => $vehicle->no_mileage_in_ru,
            'registered_in_ru' => $vehicle->registered_in_ru,
            'vat_available' => $vehicle->vat_available,
            'price' => $vehicle->price_minor === null ? '' : Money::toInput($vehicle->price_minor, $vehicle->currency),
            'trade_in_benefit' => $vehicle->trade_in_benefit_minor === null ? '' : Money::toInput($vehicle->trade_in_benefit_minor, $vehicle->currency),
            'direct_benefit' => $vehicle->direct_benefit_minor === null ? '' : Money::toInput($vehicle->direct_benefit_minor, $vehicle->currency),
            'received_at' => $vehicle->received_at?->format('Y-m-d\TH:i') ?? '',
            'availability' => $vehicle->availability->value,
            'inner_id' => $vehicle->inner_id ?? '',
            'dealership_name' => $vehicle->dealership_name ?? '',
            'key_number' => $vehicle->key_number ?? '',
            'parking_place' => $vehicle->parking_place ?? '',
            'internal_note' => $vehicle->internal_note ?? '',
            'is_withdrawn' => $vehicle->is_withdrawn,
            'withdrawn_at' => $vehicle->withdrawn_at?->format('Y-m-d\TH:i') ?? '',
            'withdrawn_reason' => $vehicle->withdrawn_reason !== null ? $vehicle->withdrawn_reason->value : '',
            'withdrawn_note' => $vehicle->withdrawn_note ?? '',
            'source_url' => $vehicle->source_url ?? '',
            'location_address' => $vehicle->location_address ?? '',
            'description' => $vehicle->description ?? '',
            'video_url' => $vehicle->video_url ?? '',
            'panorama_url' => $vehicle->panorama_url ?? '',
            'status' => $vehicle->status->value,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function detail(StockVehicle $vehicle): array
    {
        $series = $this->catalog->series($vehicle->catalog_series_ref);
        $names = $series === null ? null : $this->catalog->title($series);
        $facts = $this->modificationFacts($vehicle);
        $equipment = $this->resolveEquipment($vehicle);

        return [
            ...$this->card($vehicle),
            'series_ref' => $vehicle->catalog_series_ref,
            'equipment_ref' => $vehicle->catalog_equipment_ref,
            'generation' => $names['generation'] ?? null,
            'generation_years' => $names['years'] ?? null,
            'series_name' => $names['series'] ?? null,
            'modification_label' => $facts?->label(),
            'price_input' => $vehicle->price_minor === null ? '' : Money::toInput($vehicle->price_minor, $vehicle->currency),
            'vin' => $vehicle->vin,
            'vin_masked' => $this->maskVin($vehicle->vin),
            'pts_document_type' => $vehicle->pts_document_type?->value,
            'pts_document_label' => $vehicle->pts_document_type?->label(),
            'purchased_year' => $vehicle->purchased_year,
            'purchased_month' => $vehicle->purchased_month,
            'on_warranty' => $vehicle->on_warranty,
            'not_customs_cleared' => $vehicle->not_customs_cleared,
            'description' => $vehicle->description,
            'modification_ref' => $vehicle->catalog_modification_ref,
            'registration_number' => $vehicle->registration_number,
            'body_number' => $vehicle->body_number,
            'steering' => $vehicle->steering->value,
            'condition_grade' => $vehicle->condition_grade?->value,
            'condition_grade_label' => $vehicle->condition_grade?->label(),
            'pts_number' => $vehicle->pts_number,
            'sts_number' => $vehicle->sts_number,
            'is_certified' => $vehicle->is_certified,
            'registered_in_ru' => $vehicle->registered_in_ru,
            'no_mileage_in_ru' => $vehicle->no_mileage_in_ru,
            'vat_available' => $vehicle->vat_available,
            'trade_in_benefit_input' => $vehicle->trade_in_benefit_minor === null ? '' : Money::toInput($vehicle->trade_in_benefit_minor, $vehicle->currency),
            'direct_benefit_input' => $vehicle->direct_benefit_minor === null ? '' : Money::toInput($vehicle->direct_benefit_minor, $vehicle->currency),
            'rrp' => $vehicle->rrp_minor === null ? null : Money::format($vehicle->rrp_minor, $vehicle->currency),
            'received_at' => $vehicle->received_at?->format('Y-m-d\TH:i'),
            'dealership_name' => $vehicle->dealership_name,
            'key_number' => $vehicle->key_number,
            'parking_place' => $vehicle->parking_place,
            'internal_note' => $vehicle->internal_note,
            'withdrawn_at' => $vehicle->withdrawn_at?->format('Y-m-d\TH:i'),
            'withdrawn_reason' => $vehicle->withdrawn_reason?->value,
            'withdrawn_reason_label' => $vehicle->withdrawn_reason?->label(),
            'withdrawn_note' => $vehicle->withdrawn_note,
            'source_url' => $vehicle->source_url,
            'location_address' => $vehicle->location_address,
            'video_url' => $vehicle->video_url,
            'panorama_url' => $vehicle->panorama_url,
            'selected_options' => $vehicle->selected_options ?? [],
            'specs' => $this->specs($vehicle, $names, $facts),
            'options' => $this->selectedOptions(
                $vehicle,
                $equipment === null ? [] : ($this->catalog->options([$equipment->id])[$equipment->id] ?? []),
            ),
            'photos' => $vehicle->photos->map(fn (VehiclePhoto $photo): array => [
                'public_id' => $photo->public_id,
                'url' => $photo->url(),
                'original_name' => $photo->original_name,
            ])->values()->all(),
        ];
    }

    /**
     * @param  array{mark: string, model: string, generation: string, years: string|null, series: string, title: string}|null  $names
     * @return list<array{label: string, value: string, emphasis: bool}>
     */
    private function specs(StockVehicle $vehicle, ?array $names, ?ModificationFacts $facts): array
    {
        $volume = null;
        $power = null;
        $engine = null;
        $transmission = null;
        $drive = null;

        if ($facts !== null) {
            foreach ($facts->specs() as $spec) {
                match ($spec['label']) {
                    'Объём двигателя' => $volume = $spec['value'],
                    'Мощность' => $power = $spec['value'],
                    'Двигатель' => $engine = $spec['value'],
                    'Коробка передач' => $transmission = $spec['value'],
                    'Привод' => $drive = $spec['value'],
                    default => null,
                };
            }
        }

        $generation = null;

        if ($names !== null) {
            $generation = trim($names['generation'].($names['years'] ? ' ('.$names['years'].')' : ''));
        }

        $rows = [
            ['label' => 'Марка', 'value' => $names['mark'] ?? null, 'emphasis' => true],
            ['label' => 'Модель', 'value' => $names['model'] ?? null, 'emphasis' => true],
            ['label' => 'Поколение', 'value' => $generation === '' ? null : $generation, 'emphasis' => false],
            ['label' => 'Модификация', 'value' => $facts?->label(), 'emphasis' => false],
            ['label' => 'Год', 'value' => (string) $vehicle->year, 'emphasis' => true],
        ];

        if ($vehicle->condition === StockCondition::Used) {
            $rows[] = [
                'label' => 'Пробег',
                'value' => $vehicle->mileage_km === null ? null : number_format($vehicle->mileage_km, 0, ',', ' ').' км',
                'emphasis' => true,
            ];
            $rows[] = [
                'label' => 'Владельцы',
                'value' => $vehicle->owners_count === null ? null : (string) $vehicle->owners_count,
                'emphasis' => true,
            ];
        }

        $rows = [
            ...$rows,
            ['label' => 'Тип кузова', 'value' => $vehicle->body_name ?? ($names['series'] ?? null), 'emphasis' => true],
            ['label' => 'Цвет', 'value' => $vehicle->color_name, 'emphasis' => false],
            ['label' => 'VIN', 'value' => $vehicle->condition === StockCondition::Used ? $this->maskVin($vehicle->vin) : null, 'emphasis' => false],
            ['label' => 'Тип двигателя', 'value' => $engine, 'emphasis' => false],
            ['label' => 'Объём двигателя', 'value' => $volume, 'emphasis' => false],
            ['label' => 'Руль', 'value' => $vehicle->steering === StockSteering::Right ? 'Правый' : 'Левый', 'emphasis' => false],
            ['label' => 'КПП', 'value' => $transmission, 'emphasis' => false],
            ['label' => 'Привод', 'value' => $drive, 'emphasis' => false],
            ['label' => 'Мощность двигателя', 'value' => $power, 'emphasis' => false],
        ];

        $filled = [];

        foreach ($rows as $row) {
            if ($row['value'] === null || $row['value'] === '') {
                continue;
            }

            $filled[] = [
                'label' => $row['label'],
                'value' => $row['value'],
                'emphasis' => (bool) $row['emphasis'],
            ];
        }

        return $filled;
    }

    private function modificationFacts(StockVehicle $vehicle): ?ModificationFacts
    {
        $series = $this->catalog->series($vehicle->catalog_series_ref);

        if ($series === null) {
            return null;
        }

        $trims = $this->catalog->trims($series);

        if ($vehicle->catalog_modification_ref !== null) {
            foreach ($trims as $trim) {
                if ((string) $trim['modification']->external_id === $vehicle->catalog_modification_ref) {
                    return $trim['facts'];
                }
            }
        }

        if ($vehicle->catalog_equipment_ref !== null) {
            foreach ($trims as $trim) {
                foreach ($trim['equipments'] as $equipment) {
                    if ($equipment->external_key === $vehicle->catalog_equipment_ref) {
                        return $trim['facts'];
                    }
                }
            }
        }

        return $trims[0]['facts'] ?? null;
    }

    private function resolveEquipment(StockVehicle $vehicle): ?AutoEquipment
    {
        if ($vehicle->catalog_equipment_ref === null) {
            return null;
        }

        $series = $this->catalog->series($vehicle->catalog_series_ref);

        return $series === null ? null : $this->catalog->equipment($series, $vehicle->catalog_equipment_ref);
    }

    /**
     * Options of the item page: the dealer's own picks grouped by the platform list, plus picks that only exist
     * in the catalog Equipment. Older items without a stored pick show the whole Equipment list.
     *
     * @param  list<array{group: string, items: list<array{name: string, availability: string}>}>  $sections
     * @return list<array{group: string, items: list<array{name: string, availability: string}>}>
     */
    private function selectedOptions(StockVehicle $vehicle, array $sections): array
    {
        if ($vehicle->selected_options === null) {
            return $sections;
        }

        $chosen = array_flip($vehicle->selected_options);
        $result = [];
        $known = [];

        foreach (StockOptionDictionary::groups() as $group) {
            $names = [...$group['items'], ...array_merge(...array_column($group['selects'], 'choices') ?: [[]])];
            $items = [];

            foreach ($names as $name) {
                $known[$name] = true;

                if (isset($chosen[$name])) {
                    $items[] = ['name' => $name, 'availability' => 'selected'];
                }
            }

            $result[$group['title']] = $items;
        }

        foreach ($sections as $section) {
            foreach ($section['items'] as $item) {
                if (isset($chosen[$item['name']]) && ! isset($known[$item['name']])) {
                    $result[$section['group']][] = $item;
                    $known[$item['name']] = true;
                }
            }
        }

        $groups = [];

        foreach ($result as $title => $items) {
            if ($items !== []) {
                $groups[] = ['group' => (string) $title, 'items' => $items];
            }
        }

        return $groups;
    }

    private function maskVin(?string $vin): ?string
    {
        if ($vin === null || $vin === '') {
            return null;
        }

        $visible = mb_substr($vin, 0, 4);

        return $visible.str_repeat('*', max(0, mb_strlen($vin) - 4));
    }
}
