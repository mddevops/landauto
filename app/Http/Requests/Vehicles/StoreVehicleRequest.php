<?php

namespace App\Http\Requests\Vehicles;

use App\Automotive\VehiclePages;
use App\Catalog\AutoCatalog;
use App\Enums\MediaAngle;
use App\Enums\WorkspacePermission;
use App\Models\Catalog\AutoSeries;
use App\Models\Site;
use App\Support\DesignerScope;
use App\Support\ImageUpload;
use App\Support\Money;
use App\Support\SitePaths;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Add-vehicle wizard (ADR-010): catalog Series, photos copied from the platform library or
 * uploaded, trims with optional prices (with and without discount), for the customer Catalog or
 * a Site.
 *
 * @phpstan-type OfferInput array{equipment: string, price_minor: int|null, trade_in_minor: int|null, direct_benefit_minor: int|null, rrp_minor: int|null}
 */
class StoreVehicleRequest extends FormRequest
{
    public const MAX_UPLOADS = 20;

    public const MAX_CUSTOM_COLORS = 10;

    private ?AutoSeries $series = null;

    /**
     * Checked before validation so members without access never learn about catalog data.
     */
    public function authorize(): bool
    {
        $site = $this->route('site');

        if ($site instanceof Site) {
            app(DesignerScope::class)->site($site);

            return Gate::allows('editVehicles', $site);
        }

        return Gate::allows(WorkspacePermission::ManageWorkspaceVehicleLibrary->value);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'series' => ['required', 'string', 'max:48'],
            'custom_name' => ['nullable', 'string', 'max:120'],
            'colors' => ['nullable', 'array', 'max:30'],
            'colors.*' => ['string', 'size:26'],
            'gallery' => ['nullable', 'array', 'max:100'],
            'gallery.*' => ['string', 'size:26'],
            'catalog_image' => ['nullable', 'boolean'],
            'primary_angle' => ['nullable', Rule::enum(MediaAngle::class)],
            'uploads' => ['nullable', 'array', 'max:'.self::MAX_UPLOADS],
            'uploads.*' => ImageUpload::rules(),
            'year' => ['nullable', 'integer', 'between:1900,2100'],
            'slug' => ['nullable', 'string', 'max:'.VehiclePages::SLUG_MAX, 'regex:'.SitePaths::PATTERN],
            'custom_colors' => ['nullable', 'array', 'max:'.self::MAX_CUSTOM_COLORS],
            'custom_colors.*.name' => ['required', 'string', 'max:60'],
            'custom_colors.*.hex' => ['nullable', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'custom_colors.*.position' => ['nullable', 'integer', 'min:1', 'max:60'],
            'custom_colors.*.photo' => ImageUpload::rules(),
            ...self::offerRules(),
            'collections' => ['nullable', 'array', 'max:50'],
            'collections.*' => ['string', 'size:26'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'series.required' => 'Выберите кузов автомобиля.',
            'uploads.max' => 'Можно загрузить не больше '.self::MAX_UPLOADS.' фото.',
            'custom_colors.max' => 'Можно добавить не больше '.self::MAX_CUSTOM_COLORS.' своих цветов.',
            'slug.regex' => 'Адрес может содержать только строчные латинские буквы, цифры и дефисы.',
            'custom_colors.*.name.required' => 'Укажите название цвета.',
            'custom_colors.*.hex.regex' => 'Укажите цвет в формате #rrggbb.',
            ...ImageUpload::messages('uploads.*'),
            ...ImageUpload::messages('custom_colors.*.photo'),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'custom_name' => 'Название',
            'year' => 'Год',
            'slug' => 'Адрес страницы',
            'custom_colors.*.name' => 'Название цвета',
            'custom_colors.*.photo' => 'Фото',
            'offers.*.price' => 'Цена продажи',
            'offers.*.trade_in' => 'Трейд-ин',
            'offers.*.direct_benefit' => 'Прямая выгода',
            'offers.*.rrp' => 'РРЦ',
        ];
    }

    /**
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $catalog = app(AutoCatalog::class);
            $this->series = $catalog->series($this->string('series')->toString());

            if ($this->series === null) {
                $validator->errors()->add('series', 'Кузов не найден в каталоге. Обновите страницу и выберите снова.');

                return;
            }

            foreach ($this->uploads() as $index => $file) {
                ImageUpload::checkDecoded($validator, $file, "uploads.{$index}");
            }

            foreach ($this->customColorInput() as $index => $color) {
                ImageUpload::checkDecoded($validator, $color['photo'] ?? null, "custom_colors.{$index}.photo");
            }

            $this->checkYear($validator, $this->series);

            self::checkOffers($validator, $catalog, $this->series, $this->offerInput());
        }];
    }

    /**
     * @return array<string, mixed>
     */
    public static function offerRules(): array
    {
        return [
            'offers' => ['nullable', 'array', 'max:300'],
            'offers.*.equipment' => ['required', 'string', 'max:64'],
            'offers.*.price' => ['nullable', 'string', 'max:32'],
            'offers.*.trade_in' => ['nullable', 'string', 'max:32'],
            'offers.*.direct_benefit' => ['nullable', 'string', 'max:32'],
            'offers.*.rrp' => ['nullable', 'string', 'max:32'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function offerAttributes(): array
    {
        return [
            'offers.*.price' => 'Цена продажи',
            'offers.*.trade_in' => 'Трейд-ин',
            'offers.*.direct_benefit' => 'Прямая выгода',
            'offers.*.rrp' => 'РРЦ',
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $input
     */
    public static function checkOffers(Validator $validator, AutoCatalog $catalog, AutoSeries $series, array $input): void
    {
        $keys = array_map(fn (array $offer): string => (string) ($offer['equipment'] ?? ''), $input);

        if (count($keys) !== count(array_unique($keys))) {
            $validator->errors()->add('offers', 'Каждую комплектацию можно выбрать только один раз.');
        } elseif ($catalog->equipments([$series->id => $keys])->count() !== count($keys)) {
            $validator->errors()->add('offers', 'Выберите комплектации этого кузова. Обновите страницу.');
        }

        foreach ($input as $index => $offer) {
            $price = self::money($offer['price'] ?? null);
            $tradeIn = self::money($offer['trade_in'] ?? null);
            $direct = self::money($offer['direct_benefit'] ?? null);
            $rrp = self::money($offer['rrp'] ?? null);

            foreach ([['price', $price, 'Укажите цену в рублях, например 1 850 000.'], ['trade_in', $tradeIn, 'Укажите выгоду в рублях, например 100 000.'], ['direct_benefit', $direct, 'Укажите выгоду в рублях, например 50 000.'], ['rrp', $rrp, 'Укажите цену в рублях, например 1 990 000.']] as [$field, $value, $message]) {
                if ($value === false) {
                    $validator->errors()->add("offers.{$index}.{$field}", $message);
                }
            }

            if (is_int($price) && is_int($rrp) && $rrp < $price) {
                $validator->errors()->add("offers.{$index}.rrp", 'РРЦ должна быть не меньше цены продажи.');
            }

            if (! $price && (is_int($tradeIn) && $tradeIn > 0 || is_int($direct) && $direct > 0)) {
                $validator->errors()->add("offers.{$index}.price", 'Укажите цену продажи — выгоды считаются от неё.');
            }

            if (is_int($price) && is_int($tradeIn ?: 0) && is_int($direct ?: 0) && $price + ($tradeIn ?: 0) + ($direct ?: 0) > Money::MAX_MINOR) {
                $validator->errors()->add("offers.{$index}.price", 'Сумма цены и выгод слишком велика.');
            }
        }
    }

    /**
     * @param  list<array<string, mixed>>  $input
     * @return list<OfferInput>
     */
    public static function parseOffers(array $input): array
    {
        return array_map(function (array $offer): array {
            $price = self::money($offer['price'] ?? null) ?: null;
            $tradeIn = self::money($offer['trade_in'] ?? null) ?: null;
            $direct = self::money($offer['direct_benefit'] ?? null) ?: null;
            $rrp = self::money($offer['rrp'] ?? null) ?: null;

            return [
                'equipment' => (string) $offer['equipment'],
                'price_minor' => $price,
                'trade_in_minor' => $tradeIn,
                'direct_benefit_minor' => $direct,
                // РРЦ is authoritative on the server: price + trade-in + direct benefit.
                'rrp_minor' => $price !== null && ($tradeIn !== null || $direct !== null)
                    ? $price + ($tradeIn ?? 0) + ($direct ?? 0)
                    : $rrp,
            ];
        }, $input);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function offerList(mixed $offers): array
    {
        return is_array($offers) ? array_values(array_filter($offers, 'is_array')) : [];
    }

    public function series(): AutoSeries
    {
        return $this->series ?? abort(422);
    }

    /**
     * @return array{series: string, year: int|null, slug: string|null, custom_name: string|null, colors: list<string>, gallery: list<string>, catalog_image: bool, primary_angle: MediaAngle|null, uploads: list<UploadedFile>, custom_colors: list<array{name: string, hex: string|null, position: int|null, photo: UploadedFile}>, offers: list<OfferInput>}
     */
    public function draft(): array
    {
        return [
            'series' => (string) $this->series()->ref(),
            'year' => $this->year(),
            'slug' => $this->slug(),
            'custom_name' => $this->customName(),
            'colors' => $this->strings('colors'),
            'gallery' => $this->strings('gallery'),
            'catalog_image' => $this->boolean('catalog_image'),
            'primary_angle' => $this->primaryAngle(),
            'uploads' => $this->uploads(),
            'custom_colors' => $this->customColors(),
            'offers' => $this->offers(),
        ];
    }

    /**
     * @return list<OfferInput>
     */
    public function offers(): array
    {
        return self::parseOffers($this->offerInput());
    }

    /**
     * @return list<string>
     */
    public function strings(string $key): array
    {
        $values = $this->input($key, []);

        return is_array($values) ? array_values(array_unique(array_map('strval', $values))) : [];
    }

    /**
     * @return list<UploadedFile>
     */
    public function uploads(): array
    {
        $files = $this->file('uploads');

        return is_array($files) ? array_values($files) : [];
    }

    public function year(): ?int
    {
        $year = $this->input('year');

        return is_numeric($year) ? (int) $year : null;
    }

    /**
     * Own colours: name, optional #rrggbb, one photo and the wished place among all colours.
     *
     * @return list<array{name: string, hex: string|null, position: int|null, photo: UploadedFile}>
     */
    public function customColors(): array
    {
        $colors = [];

        foreach ($this->customColorInput() as $color) {
            $photo = $color['photo'] ?? null;
            $hex = trim((string) ($color['hex'] ?? ''));
            $position = $color['position'] ?? null;

            if ($photo instanceof UploadedFile) {
                $colors[] = [
                    'name' => trim((string) ($color['name'] ?? '')),
                    'hex' => $hex === '' ? null : mb_strtolower($hex),
                    'position' => is_numeric($position) ? (int) $position : null,
                    'photo' => $photo,
                ];
            }
        }

        return $colors;
    }

    /**
     * The year must lie inside the production years of the chosen body's generation.
     */
    public static function yearError(AutoSeries $series, int $year): ?string
    {
        $generation = $series->generation;
        $from = $generation->year_from ?? 1900;
        $to = $generation->year_to ?? ((int) date('Y') + 1);

        return $year < $from || $year > $to
            ? 'Выберите год из периода выпуска кузова: '.($generation->years() ?? "{$from}–{$to}").'.'
            : null;
    }

    private function checkYear(Validator $validator, AutoSeries $series): void
    {
        $year = $this->year();
        $error = $year === null ? null : self::yearError($series, $year);

        if ($error !== null) {
            $validator->errors()->add('year', $error);
        }
    }

    /**
     * @return array<int|string, array<string, mixed>>
     */
    private function customColorInput(): array
    {
        $colors = $this->all()['custom_colors'] ?? [];

        return is_array($colors) ? array_filter($colors, 'is_array') : [];
    }

    public function primaryAngle(): ?MediaAngle
    {
        return MediaAngle::tryFrom($this->string('primary_angle')->toString());
    }

    public function customName(): ?string
    {
        $name = trim($this->string('custom_name')->toString());

        return $name === '' ? null : $name;
    }

    public function slug(): ?string
    {
        $slug = trim($this->string('slug')->toString());

        return $slug === '' ? null : $slug;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function offerInput(): array
    {
        return self::offerList($this->input('offers', []));
    }

    /**
     * Blank → null, invalid → false.
     */
    private static function money(mixed $value): int|false|null
    {
        $value = trim((string) $value);

        if ($value === '') {
            return null;
        }

        return Money::parse($value) ?? false;
    }
}
