<?php

namespace Tests\Feature\Popups;

use App\Popups\PopupDesign;
use App\Popups\PopupLaunch;
use PHPUnit\Framework\TestCase;

class PopupDesignTest extends TestCase
{
    public function test_defaults_survive_normalization_unchanged(): void
    {
        $this->assertSame(PopupDesign::defaults(), PopupDesign::normalize(PopupDesign::defaults()));
    }

    public function test_launch_canvas_carries_element_design_for_both_devices(): void
    {
        $launch = PopupLaunch::present(['canvas' => []]);

        foreach (['appearance', 'appearance_mobile'] as $key) {
            $this->assertSame(PopupDesign::ORDER_KEYS, $launch['canvas'][$key]['order']);
            $this->assertSame(PopupDesign::FIELD_KEYS, array_keys($launch['canvas'][$key]['fields']));
            $this->assertTrue($launch['canvas'][$key]['fields']['phone']['required']);
        }
    }

    public function test_invalid_values_fall_back_and_unknown_keys_are_dropped(): void
    {
        $result = PopupDesign::normalize([
            'button_width' => 99999,
            'button_hover' => 'explode',
            'button_icon' => '<script>',
            'button_icon_file' => 'not-a-ulid',
            'consent_text_color' => ['c' => 'red', 'o' => 50],
            'unknown' => 'x',
            'fields' => [
                'name' => ['label_text' => str_repeat('я', 200), 'border_width' => 99, 'variant' => 'weird'],
            ],
        ]);

        $defaults = PopupDesign::defaults();

        $this->assertSame($defaults['button_width'], $result['button_width']);
        $this->assertSame('grow', $result['button_hover']);
        $this->assertSame('phone_1', $result['button_icon']);
        $this->assertNull($result['button_icon_file']);
        $this->assertSame($defaults['consent_text_color'], $result['consent_text_color']);
        $this->assertArrayNotHasKey('unknown', $result);
        $this->assertSame(80, mb_strlen($result['fields']['name']['label_text']));
        $this->assertSame(1, $result['fields']['name']['border_width']);
        $this->assertSame('standard', $result['fields']['name']['variant']);
    }

    public function test_media_block_never_exceeds_room_left_beside_the_form(): void
    {
        $launch = PopupLaunch::present(['canvas' => [
            'width' => 900,
            'appearance' => ['media_width' => 900],
        ]]);

        $this->assertSame(300, $launch['canvas']['appearance']['media_width']);

        $roomy = PopupLaunch::present(['canvas' => [
            'width' => 478,
            'appearance' => ['media_width' => 700],
        ]]);

        $this->assertSame(700, $roomy['canvas']['appearance']['media_width']);
    }

    public function test_backdrop_blur_defaults_to_four_and_is_clamped(): void
    {
        $blur = fn (mixed $value): int => PopupLaunch::present(['canvas' => ['appearance' => ['backdrop_blur' => $value]]])['canvas']['appearance']['backdrop_blur'];

        $this->assertSame(4, PopupLaunch::present(['canvas' => []])['canvas']['appearance']['backdrop_blur']);
        $this->assertSame(0, $blur(0));
        $this->assertSame(50, $blur(50));
        $this->assertSame(4, $blur(51));
        $this->assertSame(4, $blur(-5));
        $this->assertSame(4, $blur('junk'));
    }

    public function test_backdrop_and_copyright_are_off_for_a_new_popup(): void
    {
        $canvas = PopupLaunch::present(['canvas' => []])['canvas'];

        foreach (['desktop_blocks', 'mobile_blocks'] as $key) {
            $this->assertFalse($canvas[$key]['backdrop']);
            $this->assertFalse($canvas[$key]['copyright']);
        }
    }

    public function test_timer_settings_are_validated(): void
    {
        $valid = PopupDesign::normalize([
            'timer_variant' => 'modern',
            'timer_seconds' => false,
            'timer_start_date' => '2026-11-28',
            'timer_start_time' => '15:11',
            'timer_end_date' => '2026-11-29',
            'timer_end_time' => '15:11',
            'timer_corner' => 'top_right',
            'timer_place' => 'top',
            'timer_text' => 'Скидка заканчивается',
        ]);

        $this->assertSame('modern', $valid['timer_variant']);
        $this->assertFalse($valid['timer_seconds']);
        $this->assertSame('2026-11-28', $valid['timer_start_date']);
        $this->assertSame('15:11', $valid['timer_end_time']);
        $this->assertSame('top_right', $valid['timer_corner']);
        $this->assertSame('top', $valid['timer_place']);

        $invalid = PopupDesign::normalize([
            'timer_variant' => 'fancy',
            'timer_start_date' => '2026-02-31',
            'timer_end_time' => '25:99',
            'timer_corner' => 'center',
            'timer_x' => 9999,
            'timer_text' => str_repeat('я', 100),
        ]);
        $defaults = PopupDesign::defaults();

        $this->assertSame('classic', $invalid['timer_variant']);
        $this->assertSame('', $invalid['timer_start_date']);
        $this->assertSame('', $invalid['timer_end_time']);
        $this->assertSame($defaults['timer_corner'], $invalid['timer_corner']);
        $this->assertSame($defaults['timer_x'], $invalid['timer_x']);
        $this->assertSame(40, mb_strlen($invalid['timer_text']));
    }

    public function test_custom_blocks_are_limited_deduplicated_and_ordered(): void
    {
        $blocks = [
            ['id' => 'custom_a', 'kind' => 'input'],
            ['id' => 'custom_a', 'kind' => 'select'],
            ['id' => 'bad id', 'kind' => 'input'],
            ['id' => 'custom_b', 'kind' => 'iframe'],
            ['id' => 'custom_c', 'kind' => 'text', 'enabled' => false, 'text' => ['text' => 'Привет', 'size' => 1]],
        ];

        $result = PopupDesign::normalize([
            'custom' => $blocks,
            'order' => ['custom_c', 'button', 'ghost', 'button', 'title'],
        ]);

        $this->assertSame(['custom_a', 'custom_c'], array_column($result['custom'], 'id'));
        $this->assertFalse($result['custom'][1]['enabled']);
        $this->assertSame('Привет', $result['custom'][1]['text']['text']);
        $this->assertSame(12, $result['custom'][1]['text']['size']);
        $this->assertSame(['custom_c', 'button', 'title'], array_slice($result['order'], 0, 3));
        $this->assertCount(count(PopupDesign::ORDER_KEYS) + 2, $result['order']);
        $this->assertSame(array_unique($result['order']), $result['order']);
    }

    public function test_consent_blocks_are_limited_and_never_empty(): void
    {
        $many = array_fill(0, 8, ['text' => 'Согласие', 'checkbox' => true]);

        $this->assertCount(PopupDesign::CONSENT_LIMIT, PopupDesign::normalize(['consent_items' => $many])['consent_items']);
        $this->assertCount(1, PopupDesign::normalize(['consent_items' => []])['consent_items']);
    }

    public function test_select_options_are_trimmed_to_ten_short_lines(): void
    {
        $lines = implode("\n", array_map(fn (int $i): string => "  Отдел $i  ", range(1, 15)))."\n\n";
        $result = PopupDesign::normalize(['custom' => [['id' => 'custom_s', 'kind' => 'select', 'field' => ['options' => $lines]]]]);

        $options = explode("\n", $result['custom'][0]['field']['options']);

        $this->assertCount(10, $options);
        $this->assertSame('Отдел 1', $options[0]);
    }
}
