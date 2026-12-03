<?php

namespace Tests\Feature\Automotive;

use App\Automotive\SectionCatalog;
use App\Automotive\StockVehiclePages;
use App\Automotive\VehiclePages;
use App\Enums\OfferAvailability;
use App\Enums\SiteSectionType;
use App\Enums\SiteType;
use App\Enums\StockAvailability;
use App\Enums\StockCondition;
use App\Enums\StockVehicleStatus;
use App\Models\Catalog\AutoCharacteristic;
use App\Models\Catalog\AutoEquipment;
use App\Models\Catalog\AutoGeneration;
use App\Models\Catalog\AutoMark;
use App\Models\Catalog\AutoModel;
use App\Models\Catalog\AutoModification;
use App\Models\Catalog\AutoSeries;
use App\Models\Site;
use App\Models\SiteOffer;
use App\Models\SiteSection;
use App\Models\SiteStockListing;
use App\Models\SiteVehicle;
use App\Models\StockVehicle;
use App\Models\Workspace;
use App\Stock\StockColors;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\RefreshCatalogDatabase;
use Tests\TestCase;

class ListingFilterFactsTest extends TestCase
{
    use RefreshCatalogDatabase, RefreshDatabase;

    public function test_stock_colors_map_exact_hex_to_palette_id(): void
    {
        $this->assertSame('FAFBFB', StockColors::idByHex('#FFFFFF'));
        $this->assertSame('FAFBFB', StockColors::idByHex('#ffffff'));
        $this->assertSame('040001', StockColors::idByHex('#000000'));
        $this->assertNull(StockColors::idByHex('#123456'));
        $this->assertNull(StockColors::idByHex(null));
    }

    public function test_catalog_vehicle_pages_include_filter_facts_from_offers(): void
    {
        $site = Site::factory()->create(['site_type' => SiteType::MultiPage]);
        $mark = AutoMark::factory()->create(['name' => 'Kia', 'url' => 'kia', 'country' => 'Корея']);
        $model = AutoModel::factory()->for($mark, 'mark')->create(['name' => 'Rio', 'url' => 'rio']);
        $generation = AutoGeneration::factory()->for($model, 'model')->create([
            'name' => 'IV',
            'year_from' => 2020,
            'year_to' => 2023,
        ]);
        $series = AutoSeries::factory()->for($generation, 'generation')->create(['name' => 'Седан']);
        $modification = AutoModification::factory()->for($series, 'series')->create([
            'engine_volume' => '1.6',
            'engine_power' => 123,
            'engine' => 'бензин',
            'transmission' => 'Автомат',
            'drive' => 'Передний',
            'consumption_100_km' => '6.6',
            'acceleration_0_100' => '11.2',
        ]);
        $equipment = AutoEquipment::factory()->for($modification, 'modification')->create(['name' => 'Comfort']);

        $dimensions = AutoCharacteristic::factory()->create(['name' => 'Размеры']);
        $catalog = DB::connection('catalog');

        foreach ([['Клиренс', '160', 'мм'], ['Объем багажника мин/макс, л', '480', 'л'], ['Количество мест', '5', null]] as [$name, $value, $unit]) {
            $characteristic = AutoCharacteristic::factory()->create(['name' => $name, 'parent_id' => $dimensions->id]);
            $catalog->table('auto_characteristic_values')->insert([
                'modification_id' => $modification->id,
                'characteristic_id' => $characteristic->id,
                'value' => $value,
                'unit' => $unit,
            ]);
        }

        $vehicle = SiteVehicle::factory()->for($site)->forSeries($series)->create(['status' => true]);
        SiteOffer::factory()->for($vehicle, 'vehicle')->forEquipment($equipment)->create([
            'price_minor' => 1_500_000_00,
            'availability' => OfferAvailability::InStock,
            'status' => true,
        ]);

        $pages = app(VehiclePages::class)->forSite($site);

        $this->assertCount(1, $pages);
        $filter = $pages[0]['filter'];
        $this->assertSame('Корея', $filter['country']);
        $this->assertSame([1_500_000_00], $filter['prices']);
        $this->assertSame(['in_stock'], $filter['availabilities']);
        $this->assertSame(['Седан'], $filter['bodies']);
        $this->assertSame(['Автомат'], $filter['transmissions']);
        $this->assertSame(['Передний'], $filter['drives']);
        $this->assertSame(['бензин'], $filter['engines']);
        $this->assertSame([1.6], $filter['volumes']);
        $this->assertSame([123], $filter['powers']);
        $this->assertSame([11.2], $filter['accelerations']);
        $this->assertSame([6.6], $filter['consumptions']);
        $this->assertSame([5], $filter['seats']);
        $this->assertSame([160], $filter['clearances']);
        $this->assertSame([480], $filter['trunks']);
        $this->assertSame(2020, $filter['year_from']);
        $this->assertSame(2023, $filter['year_to']);
    }

    public function test_stock_used_pages_include_palette_color_mileage_and_steering(): void
    {
        $workspace = Workspace::factory()->create();
        $site = Site::factory()->for($workspace)->create(['site_type' => SiteType::MultiPage]);
        $mark = AutoMark::factory()->create(['name' => 'Kia', 'url' => 'kia', 'country' => 'Корея']);
        $model = AutoModel::factory()->for($mark, 'mark')->create(['name' => 'Rio', 'url' => 'rio']);
        $generation = AutoGeneration::factory()->for($model, 'model')->create(['name' => 'IV']);
        $series = AutoSeries::factory()->for($generation, 'generation')->create(['name' => 'Седан']);

        $vehicle = StockVehicle::factory()->for($workspace)->forSeries($series)->used(42_000, 2)->ready()->create([
            'year' => 2021,
            'color_name' => 'Белый',
            'color_swatch_hex' => '#FFFFFF',
            'availability' => StockAvailability::InTransit,
            'price_minor' => 900_000_00,
            'body_name' => 'Седан',
            'inner_id' => 'u-1',
        ]);
        SiteStockListing::factory()->create([
            'site_id' => $site->id,
            'stock_vehicle_id' => $vehicle->id,
            'price_minor' => 850_000_00,
        ]);

        $pages = app(StockVehiclePages::class)->forSite($site, SiteSectionType::Used);

        $this->assertCount(1, $pages);
        $filter = $pages[0]['filter'];
        $this->assertSame('Корея', $filter['country']);
        $this->assertSame([850_000_00], $filter['prices']);
        $this->assertSame(['in_transit'], $filter['availabilities']);
        $this->assertSame(['FAFBFB'], $filter['color_ids']);
        $this->assertSame(2021, $filter['year_from']);
        $this->assertSame(2021, $filter['year_to']);
        $this->assertSame('left', $filter['steering']);
        $this->assertSame(42_000, $filter['mileage_km']);
        $this->assertSame(2, $filter['owners_count']);

        $section = SiteSection::factory()->for($site)->create([
            'type' => SiteSectionType::Used,
            'title' => 'С пробегом',
            'prefix' => 'used',
            'enabled' => true,
        ]);
        $props = app(SectionCatalog::class)->props($site, $section);
        $this->assertSame('stock', $props['source']);
        $this->assertSame('used', $props['kind']);
        $this->assertSame(['FAFBFB'], $props['vehicles'][0]['filter']['color_ids']);
    }

    public function test_withdrawn_stock_is_not_listed(): void
    {
        $workspace = Workspace::factory()->create();
        $site = Site::factory()->for($workspace)->create(['site_type' => SiteType::MultiPage]);
        $series = AutoSeries::factory()->create();
        $vehicle = StockVehicle::factory()->for($workspace)->forSeries($series)->used()->ready()->create([
            'is_withdrawn' => true,
            'condition' => StockCondition::Used,
            'status' => StockVehicleStatus::Ready,
            'inner_id' => 'gone',
        ]);
        SiteStockListing::factory()->create([
            'site_id' => $site->id,
            'stock_vehicle_id' => $vehicle->id,
        ]);

        $this->assertSame([], app(StockVehiclePages::class)->forSite($site, SiteSectionType::Used));
    }
}
