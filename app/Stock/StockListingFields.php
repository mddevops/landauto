<?php

namespace App\Stock;

use App\Catalog\AutoCatalog;
use App\Enums\StockConditionGrade;
use App\Enums\StockSteering;
use App\Enums\StockWithdrawalReason;
use App\Models\Catalog\AutoEquipment;
use App\Models\Catalog\AutoSeries;
use App\Support\Money;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Single-page Stock form fields shared by the add and edit requests (ADR-012):
 * documents, extra price, media links, catalog modification and selected options.
 */
final class StockListingFields
{
    /** @var list<string> */
    private const BOOLEANS = ['is_certified', 'registered_in_ru', 'no_mileage_in_ru', 'vat_available', 'is_withdrawn'];

    /** @var list<string> */
    private const STRINGS = [
        'registration_number',
        'body_number',
        'pts_number',
        'sts_number',
        'source_url',
        'location_address',
        'video_url',
        'panorama_url',
        'dealership_name',
        'key_number',
        'parking_place',
        'internal_note',
        'withdrawn_note',
    ];

    private const DATE_FORMAT = 'Y-m-d\TH:i';

    /**
     * @return array<string, mixed>
     */
    public static function rules(): array
    {
        return [
            'registration_number' => ['nullable', 'string', 'max:16'],
            'body_number' => ['nullable', 'string', 'max:32'],
            'steering' => ['nullable', Rule::enum(StockSteering::class)],
            'condition_grade' => ['nullable', Rule::enum(StockConditionGrade::class)],
            'pts_number' => ['nullable', 'string', 'max:32'],
            'sts_number' => ['nullable', 'string', 'max:32'],
            'is_certified' => ['nullable', 'boolean'],
            'registered_in_ru' => ['nullable', 'boolean'],
            'no_mileage_in_ru' => ['nullable', 'boolean'],
            'vat_available' => ['nullable', 'boolean'],
            'trade_in_benefit' => ['nullable', 'string', 'max:32'],
            'direct_benefit' => ['nullable', 'string', 'max:32'],
            'received_at' => ['nullable', 'date_format:'.self::DATE_FORMAT],
            'dealership_name' => ['nullable', 'string', 'max:120'],
            'key_number' => ['nullable', 'string', 'max:64'],
            'parking_place' => ['nullable', 'string', 'max:64'],
            'internal_note' => ['nullable', 'string', 'max:5000'],
            'is_withdrawn' => ['nullable', 'boolean'],
            'withdrawn_at' => ['nullable', 'date_format:'.self::DATE_FORMAT],
            'withdrawn_reason' => ['nullable', Rule::enum(StockWithdrawalReason::class)],
            'withdrawn_note' => ['nullable', 'string', 'max:2000'],
            'source_url' => ['nullable', 'url:http,https', 'max:500'],
            'location_address' => ['nullable', 'string', 'max:255'],
            'video_url' => ['nullable', 'url:http,https', 'max:500'],
            'panorama_url' => ['nullable', 'url:http,https', 'max:500'],
        ];
    }

    /**
     * Rules only for the add request: the catalog modification and the chosen options.
     *
     * @return array<string, mixed>
     */
    public static function catalogRules(): array
    {
        return [
            'modification' => ['nullable', 'string', 'max:32'],
            'options' => ['nullable', 'array', 'max:500'],
            'options.*' => ['string', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function attributes(): array
    {
        return [
            'registration_number' => 'Гос. номер',
            'body_number' => 'Номер кузова',
            'pts_number' => 'Номер ПТС',
            'sts_number' => 'СТС',
            'trade_in_benefit' => 'Трейд-ин',
            'direct_benefit' => 'Прямая выгода',
            'received_at' => 'Дата приёма',
            'dealership_name' => 'Автосалон',
            'key_number' => '№ ключа',
            'parking_place' => 'Машиноместо',
            'internal_note' => 'Дополнительная информация',
            'withdrawn_at' => 'Дата выбытия',
            'withdrawn_reason' => 'Причина выбытия',
            'withdrawn_note' => 'Комментарий к выбытию',
            'source_url' => 'Ссылка на авто на сайте',
            'location_address' => 'Адрес авто',
            'video_url' => 'Ссылка на видео',
            'panorama_url' => 'Ссылка на панораму',
            'condition_grade' => 'Состояние автомобиля',
        ];
    }

    /**
     * Benefits and the «выбыл со склада» dates of the Stock tab.
     */
    public static function validateWarehouse(Validator $validator, FormRequest $request): void
    {
        foreach (['trade_in_benefit' => 'Трейд-ин', 'direct_benefit' => 'Прямая выгода'] as $key => $label) {
            if (self::money($request->input($key)) === false) {
                $validator->errors()->add($key, $label.': укажите сумму в рублях, например 50 000.');
            }
        }

        $received = self::date($request->input('received_at'));
        $withdrawn = self::date($request->input('withdrawn_at'));

        if ($received !== null && $withdrawn !== null && $withdrawn->lt($received)) {
            $validator->errors()->add('withdrawn_at', 'Дата выбытия не может быть раньше даты приёма.');
        }
    }

    /**
     * Modification must belong to the Series, Equipment to the Modification; options are checked against the platform list and the Equipment.
     */
    public static function validateCatalog(Validator $validator, FormRequest $request, AutoSeries $series, ?string $equipmentKey): void
    {
        $catalog = app(AutoCatalog::class);
        $modification = trim($request->string('modification')->toString());
        $options = self::options($request);
        $trims = $catalog->trims($series);
        $equipment = null;

        if ($modification !== '') {
            $trim = null;

            foreach ($trims as $candidate) {
                if ((string) $candidate['modification']->external_id === $modification) {
                    $trim = $candidate;

                    break;
                }
            }

            if ($trim === null) {
                $validator->errors()->add('modification', 'Выберите модификацию этого кузова.');

                return;
            }

            if ($equipmentKey !== null) {
                $equipment = collect($trim['equipments'])->first(
                    fn (AutoEquipment $item): bool => $item->external_key === $equipmentKey,
                );

                if ($equipment === null) {
                    $validator->errors()->add('equipment', 'Выберите комплектацию выбранной модификации.');

                    return;
                }
            }
        } elseif ($equipmentKey !== null) {
            $equipment = $catalog->equipment($series, $equipmentKey);
        }

        self::validateOptions($validator, $options, $equipment === null ? [] : ($catalog->options([$equipment->id])[$equipment->id] ?? []));
    }

    /**
     * Options come from the platform list and, when an Equipment is chosen, from its catalog options.
     * Each single-choice list may hold at most one choice.
     *
     * @param  list<string>  $options
     * @param  list<array{group: string, items: list<array{name: string, availability: string}>}>  $catalogSections
     */
    private static function validateOptions(Validator $validator, array $options, array $catalogSections): void
    {
        if ($options === []) {
            return;
        }

        $allowed = StockOptionDictionary::names();

        foreach ($catalogSections as $section) {
            foreach ($section['items'] as $item) {
                $allowed[$item['name']] = true;
            }
        }

        foreach ($options as $name) {
            if (! isset($allowed[$name])) {
                $validator->errors()->add('options', 'Выбрана опция, которой нет в списке.');

                return;
            }
        }

        foreach (StockOptionDictionary::exclusiveSets() as $choices) {
            if (count(array_intersect($choices, $options)) > 1) {
                $validator->errors()->add('options', 'В списке можно выбрать только один вариант.');

                return;
            }
        }
    }

    /**
     * Column values for the fields present in the request; absent keys are left out so a partial
     * edit form never wipes them.
     *
     * @return array<string, mixed>
     */
    public static function values(FormRequest $request): array
    {
        $values = [];

        foreach (self::STRINGS as $key) {
            if ($request->has($key)) {
                $value = trim($request->string($key)->toString());
                $values[$key] = $value === '' ? null : $value;
            }
        }

        foreach (self::BOOLEANS as $key) {
            if ($request->has($key)) {
                $values[$key] = $request->boolean($key);
            }
        }

        if ($request->has('steering')) {
            $values['steering'] = StockSteering::tryFrom($request->string('steering')->toString()) ?? StockSteering::Left;
        }

        if ($request->has('condition_grade')) {
            $values['condition_grade'] = StockConditionGrade::tryFrom($request->string('condition_grade')->toString());
        }

        foreach (['trade_in_benefit' => 'trade_in_benefit_minor', 'direct_benefit' => 'direct_benefit_minor'] as $key => $column) {
            if ($request->has($key)) {
                $price = self::money($request->input($key));
                $values[$column] = is_int($price) ? $price : null;
            }
        }

        // The receipt date is never cleared: an empty value keeps the stored one.
        if ($request->filled('received_at')) {
            $values['received_at'] = self::date($request->input('received_at'));
        }

        if ($request->has('withdrawn_at')) {
            $values['withdrawn_at'] = self::date($request->input('withdrawn_at'));
        }

        if ($request->has('withdrawn_reason')) {
            $values['withdrawn_reason'] = StockWithdrawalReason::tryFrom($request->string('withdrawn_reason')->toString());
        }

        return $values;
    }

    /**
     * @return list<string>
     */
    public static function options(FormRequest $request): array
    {
        $options = $request->input('options');

        if (! is_array($options)) {
            return [];
        }

        return array_values(array_unique(array_filter(
            array_map(fn (mixed $name): string => is_string($name) ? trim($name) : '', $options),
            fn (string $name): bool => $name !== '',
        )));
    }

    private static function date(mixed $value): ?Carbon
    {
        $value = trim((string) $value);

        if ($value === '') {
            return null;
        }

        $date = Carbon::createFromFormat(self::DATE_FORMAT, $value);

        return $date instanceof Carbon ? $date : null;
    }

    private static function money(mixed $value): int|false|null
    {
        $value = trim((string) $value);

        if ($value === '') {
            return null;
        }

        return Money::parse($value) ?? false;
    }
}
