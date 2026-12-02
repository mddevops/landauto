<?php

namespace Tests\Feature\Stock;

use App\Enums\Entitlement;
use App\Enums\StockAvailability;
use App\Enums\StockCondition;
use App\Enums\StockConditionGrade;
use App\Enums\StockSteering;
use App\Enums\StockVehicleStatus;
use App\Enums\WorkspaceRole;
use App\Models\Catalog\AutoEquipment;
use App\Models\Catalog\AutoGeneration;
use App\Models\Catalog\AutoMark;
use App\Models\Catalog\AutoModel;
use App\Models\Catalog\AutoModification;
use App\Models\Catalog\AutoOption;
use App\Models\Catalog\AutoSeries;
use App\Models\Plan;
use App\Models\StockVehicle;
use App\Models\User;
use App\Models\Workspace;
use App\Support\WorkspaceContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\RefreshCatalogDatabase;
use Tests\TestCase;

class StockWizardTest extends TestCase
{
    use RefreshCatalogDatabase, RefreshDatabase;

    private Workspace $workspace;

    private User $owner;

    private AutoSeries $series;

    private AutoEquipment $equipment;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');

        $this->workspace = Workspace::factory()->create();
        $this->owner = User::factory()->create();
        $this->workspace->addMember($this->owner, WorkspaceRole::Owner);
        $this->enableMultiPage();

        $mark = AutoMark::factory()->create(['name' => 'Lada', 'url' => 'lada']);
        $model = AutoModel::factory()->for($mark, 'mark')->create(['name' => 'Granta', 'url' => 'granta']);
        $generation = AutoGeneration::factory()->for($model, 'model')->create([
            'name' => 'I Рестайлинг',
            'year_from' => 2018,
            'year_to' => 2026,
        ]);
        $this->series = AutoSeries::factory()->for($generation, 'generation')->create(['name' => 'Седан']);
        $this->equipment = AutoEquipment::factory()
            ->for(AutoModification::factory()->for($this->series, 'series'), 'modification')
            ->create(['name' => 'Comfort']);
    }

    public function test_create_page_requires_stock_access(): void
    {
        $this->as($this->owner)
            ->get(route('workspace.stock.create_new'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('workspaces/stock/create')->where('condition', 'new')->has('options.condition_grades'));

        $this->as($this->owner)
            ->get(route('workspace.stock.create_used'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('condition', 'used'));

        $designer = User::factory()->create();
        $this->workspace->addMember($designer, WorkspaceRole::Designer);
        $this->as($designer)->get(route('workspace.stock.create_new'))->assertNotFound();
        $this->as($designer)->get(route('workspace.stock.create_used'))->assertNotFound();
    }

    public function test_owner_adds_new_stock_vehicle(): void
    {
        $ref = (string) $this->series->ref();

        $response = $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::New->value,
            'series' => $ref,
            'equipment' => $this->equipment->external_key,
            'year' => 2024,
            'body_name' => 'Седан',
            'color_name' => 'Белый',
            'color_swatch_hex' => '#FFFFFF',
            'availability' => StockAvailability::InStock->value,
            'price' => '1 250 000',
            'inner_id' => 'NEW-1',
        ]);

        $vehicle = StockVehicle::query()->sole();
        $response->assertSessionHasNoErrors()->assertRedirect(route('workspace.stock.show', $vehicle));
        $this->assertSame(StockCondition::New, $vehicle->condition);
        $this->assertSame(StockVehicleStatus::Ready, $vehicle->status);
        $this->assertSame($ref, $vehicle->catalog_series_ref);
        $this->assertSame($this->equipment->external_key, $vehicle->catalog_equipment_ref);
        $this->assertSame(125_000_000, $vehicle->price_minor);
        $this->assertNull($vehicle->mileage_km);
        $this->assertSame('new-1', $vehicle->publicPathKey());
    }

    public function test_owner_adds_used_stock_vehicle_with_photos_later_draft(): void
    {
        $response = $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::Used->value,
            'series' => (string) $this->series->ref(),
            'year' => 2022,
            'color_id' => '040001',
            'color_name' => 'Чёрный',
            'mileage_km' => 57575,
            'condition_grade' => 'b',
            'owners_count' => 2,
            'vin' => 'XTA21900051234567',
            'availability' => StockAvailability::InStock->value,
            'price' => '890000',
            'photos_later' => 1,
            'pts_document_type' => 'original_or_electronic',
            'on_warranty' => 1,
        ]);

        $vehicle = StockVehicle::query()->sole();
        $response->assertSessionHasNoErrors()->assertRedirect(route('workspace.stock.show', $vehicle));
        $this->assertSame(StockCondition::Used, $vehicle->condition);
        $this->assertSame(StockVehicleStatus::Draft, $vehicle->status);
        $this->assertSame(57575, $vehicle->mileage_km);
        $this->assertSame(2, $vehicle->owners_count);
        $this->assertSame('XTA21900051234567', $vehicle->vin);
        $this->assertTrue($vehicle->on_warranty);
        $this->assertSame(0, $vehicle->photos()->count());
    }

    public function test_used_vehicle_requires_mileage_and_owners_new_rejects_them(): void
    {
        $ref = (string) $this->series->ref();

        $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::Used->value,
            'series' => $ref,
            'year' => 2020,
            'color_name' => 'Серый',
            'availability' => StockAvailability::InStock->value,
        ])->assertSessionHasErrors(['mileage_km', 'owners_count']);

        $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::Used->value,
            'series' => $ref,
            'year' => 2020,
            'color_name' => 'Серый',
            'mileage_km' => 10000,
            'availability' => StockAvailability::InStock->value,
        ])->assertSessionHasErrors('owners_count');

        $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::New->value,
            'series' => $ref,
            'year' => 2024,
            'color_name' => 'Белый',
            'mileage_km' => 10,
            'owners_count' => 1,
            'availability' => StockAvailability::InStock->value,
        ])->assertSessionHasErrors(['mileage_km', 'owners_count']);
    }

    public function test_uploads_attach_to_stock_vehicle(): void
    {
        $file = UploadedFile::fake()->image('car.jpg', 800, 600);

        $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::Used->value,
            'series' => (string) $this->series->ref(),
            'year' => 2021,
            'color_name' => 'Синий',
            'mileage_km' => 12000,
            'condition_grade' => 'a',
            'owners_count' => 1,
            'availability' => StockAvailability::OnOrder->value,
            'uploads' => [$file],
        ])->assertSessionHasNoErrors();

        $vehicle = StockVehicle::query()->sole();
        $this->assertSame(StockVehicleStatus::Ready, $vehicle->status);
        $this->assertSame(1, $vehicle->photos()->count());
    }

    public function test_listing_fields_modification_and_options_are_stored(): void
    {
        $this->seedOptions();
        $modification = $this->equipment->modification;

        $response = $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::Used->value,
            'series' => (string) $this->series->ref(),
            'modification' => (string) $modification->external_id,
            'equipment' => $this->equipment->external_key,
            'year' => 2021,
            'color_name' => 'Синий',
            'mileage_km' => 42000,
            'owners_count' => 1,
            'condition_grade' => 'b',
            'registration_number' => 'А123ВС77',
            'body_number' => 'KUZOV123',
            'steering' => 'right',
            'pts_number' => '77 УТ 123456',
            'sts_number' => '99 00 123456',
            'is_certified' => 1,
            'registered_in_ru' => 1,
            'vat_available' => 1,
            'availability' => StockAvailability::InStock->value,
            'price' => '1 000 000',
            'trade_in_benefit' => '30 000',
            'direct_benefit' => '20 000',
            'source_url' => 'https://example.com/car',
            'location_address' => 'Москва, Тверская 1',
            'video_url' => 'https://youtu.be/abc',
            'options' => ['ABS'],
        ]);

        $vehicle = StockVehicle::query()->sole();
        $response->assertSessionHasNoErrors();
        $this->assertSame((string) $modification->external_id, $vehicle->catalog_modification_ref);
        $this->assertSame(['ABS'], $vehicle->selected_options);
        $this->assertSame('А123ВС77', $vehicle->registration_number);
        $this->assertSame(StockSteering::Right, $vehicle->steering);
        $this->assertSame(StockConditionGrade::Good, $vehicle->condition_grade);
        $this->assertSame(3_000_000, $vehicle->trade_in_benefit_minor);
        $this->assertSame(2_000_000, $vehicle->direct_benefit_minor);
        $this->assertSame(105_000_000, $vehicle->rrp_minor);
        $this->assertTrue($vehicle->is_certified);
        $this->assertTrue($vehicle->registered_in_ru);
        $this->assertTrue($vehicle->vat_available);
        $this->assertSame('https://youtu.be/abc', $vehicle->video_url);
    }

    public function test_used_vehicle_requires_condition_grade_and_new_drops_used_only_fields(): void
    {
        $ref = (string) $this->series->ref();

        $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::Used->value,
            'series' => $ref,
            'year' => 2020,
            'color_name' => 'Серый',
            'mileage_km' => 1000,
            'owners_count' => 1,
            'availability' => StockAvailability::InStock->value,
        ])->assertSessionHasErrors('condition_grade');

        $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::New->value,
            'series' => $ref,
            'year' => 2024,
            'color_name' => 'Белый',
            'availability' => StockAvailability::InStock->value,
            'registration_number' => 'А123ВС77',
            'condition_grade' => 'a',
            'registered_in_ru' => 1,
        ])->assertSessionHasNoErrors();

        $vehicle = StockVehicle::query()->sole();
        $this->assertNull($vehicle->registration_number);
        $this->assertNull($vehicle->condition_grade);
        $this->assertFalse($vehicle->registered_in_ru);
    }

    public function test_foreign_modification_equipment_options_and_bad_urls_are_rejected(): void
    {
        $this->seedOptions();
        $otherSeries = AutoSeries::factory()->for($this->series->generation, 'generation')->create(['name' => 'Хэтчбек']);
        $otherModification = AutoModification::factory()->for($otherSeries, 'series')->create();
        $base = [
            'condition' => StockCondition::New->value,
            'series' => (string) $this->series->ref(),
            'year' => 2024,
            'color_name' => 'Белый',
            'availability' => StockAvailability::InStock->value,
        ];

        $this->as($this->owner)->post(route('workspace.stock.store'), [
            ...$base,
            'modification' => (string) $otherModification->external_id,
        ])->assertSessionHasErrors('modification');

        $this->as($this->owner)->post(route('workspace.stock.store'), [
            ...$base,
            'options' => ['ABS'],
        ])->assertSessionHasErrors('options');

        $this->as($this->owner)->post(route('workspace.stock.store'), [
            ...$base,
            'equipment' => $this->equipment->external_key,
            'options' => ['Несуществующая'],
        ])->assertSessionHasErrors('options');

        $this->as($this->owner)->post(route('workspace.stock.store'), [
            ...$base,
            'source_url' => 'javascript:alert(1)',
        ])->assertSessionHasErrors('source_url');

        $this->as($this->owner)->post(route('workspace.stock.store'), [
            ...$base,
            'trade_in_benefit' => 'много',
        ])->assertSessionHasErrors('trade_in_benefit');

        $this->assertSame(0, StockVehicle::query()->count());
    }

    public function test_options_can_be_picked_by_hand_without_equipment(): void
    {
        $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::New->value,
            'series' => (string) $this->series->ref(),
            'year' => 2024,
            'color_name' => 'Белый',
            'availability' => StockAvailability::InStock->value,
            'options' => ['Bluetooth', 'Климат-контроль 2-зонный', 'Литые диски'],
        ])->assertSessionHasNoErrors();

        $vehicle = StockVehicle::query()->sole();
        $this->assertSame(['Bluetooth', 'Климат-контроль 2-зонный', 'Литые диски'], $vehicle->selected_options);

        $this->as($this->owner)->get(route('workspace.stock.show', $vehicle))
            ->assertInertia(fn (Assert $page) => $page
                ->where('vehicle.options.0.group', 'Мультимедиа')
                ->where('vehicle.options.0.items.0.name', 'Bluetooth')
                ->where('vehicle.options.1.group', 'Комфорт')
                ->where('vehicle.options.2.group', 'Элементы экстерьера'));
    }

    public function test_only_one_choice_per_single_choice_list_is_accepted(): void
    {
        $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::New->value,
            'series' => (string) $this->series->ref(),
            'year' => 2024,
            'color_name' => 'Белый',
            'availability' => StockAvailability::InStock->value,
            'options' => ['Литые диски', 'Кованые диски'],
        ])->assertSessionHasErrors('options');

        $this->assertSame(0, StockVehicle::query()->count());
    }

    public function test_warehouse_fields_are_stored(): void
    {
        $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::New->value,
            'series' => (string) $this->series->ref(),
            'year' => 2024,
            'color_name' => 'Белый',
            'availability' => StockAvailability::InStock->value,
            'price' => '1 850 000',
            'trade_in_benefit' => '50 000',
            'direct_benefit' => '100 000',
            'received_at' => '2026-12-02T17:18',
            'dealership_name' => ' АВРОРА Крым ',
            'key_number' => 'K-12',
            'parking_place' => 'Ряд 3, место 7',
            'internal_note' => 'Только для менеджеров',
        ])->assertSessionHasNoErrors();

        $vehicle = StockVehicle::query()->sole();
        $this->assertSame(5_000_000, $vehicle->trade_in_benefit_minor);
        $this->assertSame(10_000_000, $vehicle->direct_benefit_minor);
        // РРЦ = цена + трейд-ин + прямая выгода, always derived on the server.
        $this->assertSame(200_000_000, $vehicle->rrp_minor);
        $this->assertSame('2026-12-02 17:18', $vehicle->received_at?->format('Y-m-d H:i'));
        $this->assertSame('АВРОРА Крым', $vehicle->dealership_name);
        $this->assertSame('K-12', $vehicle->key_number);
        $this->assertSame('Ряд 3, место 7', $vehicle->parking_place);
        $this->assertSame('Только для менеджеров', $vehicle->internal_note);
        $this->assertFalse($vehicle->is_withdrawn);

        $this->as($this->owner)->get(route('workspace.stock.show', $vehicle))
            ->assertInertia(fn (Assert $page) => $page
                ->where('vehicle.received_at', '2026-12-02T17:18')
                ->where('vehicle.warehouse_status_label', 'На складе')
                ->where('vehicle.key_number', 'K-12'));

        $this->as($this->owner)->get(route('workspace.stock.create_new'))
            ->assertInertia(fn (Assert $page) => $page->where('dealerships', ['АВРОРА Крым']));
    }

    public function test_received_at_defaults_to_now_when_missing(): void
    {
        $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::New->value,
            'series' => (string) $this->series->ref(),
            'year' => 2024,
            'color_name' => 'Белый',
            'availability' => StockAvailability::InStock->value,
        ])->assertSessionHasNoErrors();

        $this->assertNotNull(StockVehicle::query()->sole()->received_at);
    }

    public function test_withdrawn_vehicle_keeps_reason_and_dates(): void
    {
        $this->as($this->owner)->post(route('workspace.stock.store'), [
            'condition' => StockCondition::New->value,
            'series' => (string) $this->series->ref(),
            'year' => 2024,
            'color_name' => 'Белый',
            'availability' => StockAvailability::InStock->value,
            'received_at' => '2026-12-02T10:00',
            'is_withdrawn' => 1,
            'withdrawn_at' => '2026-12-05T12:30',
            'withdrawn_reason' => 'sale',
            'withdrawn_note' => 'Продан клиенту',
        ])->assertSessionHasNoErrors();

        $vehicle = StockVehicle::query()->sole();
        $this->assertTrue($vehicle->is_withdrawn);
        $this->assertSame('sale', $vehicle->withdrawn_reason?->value);
        $this->assertSame('Продан клиенту', $vehicle->withdrawn_note);

        $this->as($this->owner)->patch(route('workspace.stock.update', $vehicle), [
            'year' => $vehicle->year,
            'color_name' => $vehicle->color_name,
            'availability' => $vehicle->availability->value,
            'status' => $vehicle->status->value,
            'is_withdrawn' => 0,
        ])->assertSessionHasNoErrors();

        $vehicle->refresh();
        $this->assertFalse($vehicle->is_withdrawn);
        $this->assertNull($vehicle->withdrawn_at);
        $this->assertNull($vehicle->withdrawn_reason);
        $this->assertNull($vehicle->withdrawn_note);
    }

    public function test_warehouse_fields_are_validated(): void
    {
        $base = [
            'condition' => StockCondition::New->value,
            'series' => (string) $this->series->ref(),
            'year' => 2024,
            'color_name' => 'Белый',
            'availability' => StockAvailability::InStock->value,
        ];

        $this->as($this->owner)->post(route('workspace.stock.store'), [...$base, 'direct_benefit' => 'много'])
            ->assertSessionHasErrors('direct_benefit');
        $this->as($this->owner)->post(route('workspace.stock.store'), [...$base, 'withdrawn_reason' => 'lost'])
            ->assertSessionHasErrors('withdrawn_reason');
        $this->as($this->owner)->post(route('workspace.stock.store'), [...$base, 'received_at' => 'вчера'])
            ->assertSessionHasErrors('received_at');
        $this->as($this->owner)->post(route('workspace.stock.store'), [
            ...$base,
            'received_at' => '2026-12-05T10:00',
            'is_withdrawn' => 1,
            'withdrawn_at' => '2026-12-01T10:00',
        ])->assertSessionHasErrors('withdrawn_at');

        $this->assertSame(0, StockVehicle::query()->count());
    }

    public function test_partial_update_keeps_new_fields(): void
    {
        $vehicle = StockVehicle::factory()->for($this->workspace)->create([
            'catalog_series_ref' => (string) $this->series->ref(),
            'registration_number' => 'А123ВС77',
            'selected_options' => ['ABS'],
            'video_url' => 'https://youtu.be/abc',
        ]);

        $this->as($this->owner)->patch(route('workspace.stock.update', $vehicle), [
            'year' => $vehicle->year,
            'color_name' => $vehicle->color_name,
            'availability' => $vehicle->availability->value,
            'status' => $vehicle->status->value,
            'mileage_km' => $vehicle->mileage_km,
            'owners_count' => $vehicle->owners_count,
        ])->assertSessionHasNoErrors();

        $vehicle->refresh();
        $this->assertSame('https://youtu.be/abc', $vehicle->video_url);
        $this->assertSame(['ABS'], $vehicle->selected_options);
    }

    private function seedOptions(): void
    {
        $group = AutoOption::query()->create(['name' => 'Безопасность', 'parent_id' => null, 'sort' => 0]);
        $option = AutoOption::query()->create(['name' => 'ABS', 'parent_id' => $group->id, 'sort' => 1]);
        DB::connection('catalog')->table('auto_option_values')->insert([
            'equipment_id' => $this->equipment->id,
            'option_id' => $option->id,
            'is_base' => true,
        ]);
    }

    private function enableMultiPage(): void
    {
        $plan = Plan::query()->create(['key' => 'stock-wizard-'.uniqid(), 'name' => 'Stock', 'is_active' => true]);
        $plan->setEntitlement(Entitlement::MaxSites, 5);
        $plan->setEntitlement(Entitlement::MultiPageSites, true);
        $this->workspace->forceFill(['plan_id' => $plan->id])->save();
    }

    private function as(User $user): static
    {
        return $this->actingAs($user)->withSession([WorkspaceContext::SESSION_KEY => $this->workspace->public_id]);
    }
}
