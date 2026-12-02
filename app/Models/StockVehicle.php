<?php

namespace App\Models;

use App\Catalog\AutoCatalog;
use App\Enums\StockAvailability;
use App\Enums\StockCondition;
use App\Enums\StockConditionGrade;
use App\Enums\StockPtsDocumentType;
use App\Enums\StockSteering;
use App\Enums\StockVehicleStatus;
use App\Enums\StockWithdrawalReason;
use App\Exceptions\InvalidCatalogDataException;
use App\Models\Concerns\HasImmutablePublicId;
use App\Support\Money;
use Database\Factories\StockVehicleFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use LogicException;

/**
 * Workspace-owned Stock vehicle for sale (ADR-012). Concrete unit, not a Series family page.
 *
 * @property int $id
 * @property string $public_id
 * @property int $workspace_id
 * @property StockCondition $condition
 * @property string $catalog_series_ref
 * @property string|null $catalog_modification_ref
 * @property string|null $catalog_equipment_ref
 * @property int $year
 * @property string|null $body_name
 * @property string $color_name
 * @property string|null $color_swatch_hex
 * @property int|null $mileage_km
 * @property int|null $owners_count
 * @property string|null $vin
 * @property string|null $registration_number
 * @property string|null $body_number
 * @property StockSteering $steering
 * @property StockConditionGrade|null $condition_grade
 * @property string|null $pts_number
 * @property string|null $sts_number
 * @property bool $is_certified
 * @property bool $registered_in_ru
 * @property bool $no_mileage_in_ru
 * @property bool $vat_available
 * @property int|null $trade_in_benefit_minor
 * @property int|null $direct_benefit_minor
 * @property int|null $rrp_minor
 * @property string|null $source_url
 * @property string|null $location_address
 * @property string|null $video_url
 * @property string|null $panorama_url
 * @property list<string>|null $selected_options
 * @property StockAvailability $availability
 * @property Carbon|null $received_at
 * @property string|null $dealership_name
 * @property string|null $key_number
 * @property string|null $parking_place
 * @property string|null $internal_note
 * @property bool $is_withdrawn
 * @property Carbon|null $withdrawn_at
 * @property StockWithdrawalReason|null $withdrawn_reason
 * @property string|null $withdrawn_note
 * @property int|null $price_minor
 * @property string $currency
 * @property string|null $inner_id
 * @property string $stock_number
 * @property StockVehicleStatus $status
 * @property StockPtsDocumentType|null $pts_document_type
 * @property int|null $purchased_year
 * @property int|null $purchased_month
 * @property bool $on_warranty
 * @property bool $not_customs_cleared
 * @property string|null $description
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Workspace|null $workspace
 */
#[Fillable([
    'catalog_modification_ref',
    'catalog_equipment_ref',
    'year',
    'body_name',
    'color_name',
    'color_swatch_hex',
    'mileage_km',
    'owners_count',
    'vin',
    'registration_number',
    'body_number',
    'steering',
    'condition_grade',
    'pts_number',
    'sts_number',
    'is_certified',
    'registered_in_ru',
    'no_mileage_in_ru',
    'vat_available',
    'trade_in_benefit_minor',
    'direct_benefit_minor',
    'received_at',
    'dealership_name',
    'key_number',
    'parking_place',
    'internal_note',
    'is_withdrawn',
    'withdrawn_at',
    'withdrawn_reason',
    'withdrawn_note',
    'source_url',
    'location_address',
    'video_url',
    'panorama_url',
    'selected_options',
    'availability',
    'price_minor',
    'currency',
    'inner_id',
    'status',
    'pts_document_type',
    'purchased_year',
    'purchased_month',
    'on_warranty',
    'not_customs_cleared',
    'description',
])]
#[Hidden(['id', 'workspace_id'])]
class StockVehicle extends Model
{
    /** @use HasFactory<StockVehicleFactory> */
    use HasFactory, HasImmutablePublicId;

    public const STOCK_NUMBER_LENGTH = 10;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'currency' => Money::DEFAULT_CURRENCY,
        'status' => StockVehicleStatus::Draft->value,
        'availability' => StockAvailability::InStock->value,
        'on_warranty' => false,
        'not_customs_cleared' => false,
        'steering' => 'left',
        'is_certified' => false,
        'registered_in_ru' => false,
        'no_mileage_in_ru' => false,
        'vat_available' => false,
        'is_withdrawn' => false,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'condition' => StockCondition::class,
            'availability' => StockAvailability::class,
            'status' => StockVehicleStatus::class,
            'pts_document_type' => StockPtsDocumentType::class,
            'steering' => StockSteering::class,
            'condition_grade' => StockConditionGrade::class,
            'selected_options' => 'array',
            'trade_in_benefit_minor' => 'integer',
            'direct_benefit_minor' => 'integer',
            'rrp_minor' => 'integer',
            'received_at' => 'datetime',
            'is_withdrawn' => 'boolean',
            'withdrawn_at' => 'datetime',
            'withdrawn_reason' => StockWithdrawalReason::class,
            'is_certified' => 'boolean',
            'registered_in_ru' => 'boolean',
            'no_mileage_in_ru' => 'boolean',
            'vat_available' => 'boolean',
            'year' => 'integer',
            'mileage_km' => 'integer',
            'owners_count' => 'integer',
            'price_minor' => 'integer',
            'purchased_year' => 'integer',
            'purchased_month' => 'integer',
            'on_warranty' => 'boolean',
            'not_customs_cleared' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (StockVehicle $vehicle): void {
            $number = $vehicle->attributes['stock_number'] ?? '';

            if ($number === '') {
                $vehicle->stock_number = static::allocateStockNumber((int) $vehicle->workspace_id);
            }

            $vehicle->received_at ??= Carbon::now();
        });

        static::saving(function (StockVehicle $vehicle): void {
            if ($vehicle->exists && $vehicle->isDirty(['workspace_id', 'condition', 'stock_number'])) {
                throw new LogicException('Stock vehicle Workspace, condition and stock number are immutable.');
            }

            if ($vehicle->exists && $vehicle->isDirty('catalog_series_ref')) {
                throw new LogicException('Stock vehicle Series is immutable.');
            }

            if (! $vehicle->exists && app(AutoCatalog::class)->series($vehicle->catalog_series_ref) === null) {
                throw new InvalidCatalogDataException('Stock vehicle Series does not exist in the catalog.');
            }

            if ($vehicle->condition === StockCondition::New) {
                $vehicle->mileage_km = null;
                $vehicle->owners_count = null;
                $vehicle->vin = null;
                $vehicle->registration_number = null;
                $vehicle->sts_number = null;
                $vehicle->condition_grade = null;
                $vehicle->registered_in_ru = false;
                $vehicle->no_mileage_in_ru = false;
            }

            if (! $vehicle->is_withdrawn) {
                $vehicle->withdrawn_at = null;
                $vehicle->withdrawn_reason = null;
                $vehicle->withdrawn_note = null;
            }

            // Recommended retail price = price + trade-in benefit + direct benefit (never typed by hand).
            $vehicle->rrp_minor = $vehicle->price_minor === null
                ? null
                : $vehicle->price_minor + ($vehicle->trade_in_benefit_minor ?? 0) + ($vehicle->direct_benefit_minor ?? 0);

            if ($vehicle->condition === StockCondition::Used && $vehicle->status === StockVehicleStatus::Ready) {
                if ($vehicle->mileage_km === null) {
                    throw new LogicException('Used Stock vehicles require mileage when Ready.');
                }

                if ($vehicle->owners_count === null) {
                    throw new LogicException('Used Stock vehicles require owners count when Ready.');
                }
            }

            if ($vehicle->vin !== null) {
                $vin = strtoupper(preg_replace('/\s+/', '', $vehicle->vin) ?? '');
                $vehicle->vin = $vin === '' ? null : $vin;
            }

            $currency = $vehicle->attributes['currency'] ?? Money::DEFAULT_CURRENCY;

            if ($currency === '') {
                $currency = Money::DEFAULT_CURRENCY;
                $vehicle->currency = $currency;
            }

            if (! Money::supports($currency)) {
                throw new InvalidCatalogDataException('Unsupported Stock currency.');
            }

            if ($vehicle->price_minor !== null && ($vehicle->price_minor < 0 || $vehicle->price_minor > Money::MAX_MINOR)) {
                throw new InvalidCatalogDataException('Stock price is out of range.');
            }

            if ($vehicle->inner_id !== null) {
                $vehicle->inner_id = trim($vehicle->inner_id);
                if ($vehicle->inner_id === '') {
                    $vehicle->inner_id = null;
                }
            }
        });
    }

    /**
     * Public URL last segment for Used / Specials (D-132): dealer `inner_id` when set, otherwise
     * the platform `stock_number`. Never the ULID. Path-safe lowercase `[a-z0-9-]+`.
     */
    public function publicPathKey(): string
    {
        $raw = $this->inner_id !== null && $this->inner_id !== ''
            ? $this->inner_id
            : $this->stock_number;
        $slug = strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '-', $raw), '-'));

        return $slug !== '' ? $slug : $this->stock_number;
    }

    public static function allocateStockNumber(int $workspaceId): string
    {
        do {
            $number = strtolower(Str::random(self::STOCK_NUMBER_LENGTH));
        } while (static::query()
            ->where('workspace_id', $workspaceId)
            ->where('stock_number', $number)
            ->exists());

        return $number;
    }

    /**
     * @return BelongsTo<Workspace, $this>
     */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function photoOwnerColumn(): string
    {
        return 'stock_vehicle_id';
    }

    public function photoWorkspaceId(): int
    {
        return $this->workspace_id;
    }

    /**
     * @return HasMany<VehiclePhoto, $this>
     */
    public function photos(): HasMany
    {
        return $this->hasMany(VehiclePhoto::class, 'stock_vehicle_id')->orderBy('sort_order')->orderBy('id');
    }

    /**
     * A vehicle may reach a Site only when it is Ready and still in the warehouse.
     */
    public function isPublishable(): bool
    {
        return $this->status === StockVehicleStatus::Ready && ! $this->is_withdrawn;
    }

    /**
     * @param  Builder<static>  $query
     */
    public function scopeReady(Builder $query): void
    {
        $query->where('status', StockVehicleStatus::Ready)->where('is_withdrawn', false);
    }

    /**
     * @param  Builder<static>  $query
     */
    public function scopeOrdered(Builder $query): void
    {
        $query->orderByDesc('id');
    }
}
