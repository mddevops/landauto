<?php

namespace App\Popups;

/**
 * Дизайн элементов формы попапа: поля, тексты, кнопка, согласие, порядок блоков.
 *
 * Структура повторяет настройки элементов в редакторе формы Calltouch и зеркалит
 * `resources/js/popups/design.ts`. Значения только нормализуются: цвета, числа и списки
 * ограничены, произвольный HTML и скрипты не принимаются.
 */
final class PopupDesign
{
    public const FIELD_KEYS = ['name', 'phone', 'email', 'comment', 'department'];

    public const ORDER_KEYS = [
        'logo', 'title', 'subtitle', 'name', 'phone', 'email', 'comment',
        'call_time', 'department', 'button', 'consent', 'copyright',
    ];

    public const CUSTOM_KINDS = ['input', 'select', 'text'];

    public const CUSTOM_LIMIT = 6;

    public const CONSENT_LIMIT = 3;

    private const ALIGN = ['left', 'center', 'right'];

    private const ICONS = ['none', 'upload', 'phone_1', 'phone_2', 'phone_3', 'phone_4', 'phone_5', 'phone_6', 'phone_7', 'phone_8', 'phone_9'];

    /**
     * @return array<string, mixed>
     */
    public static function defaults(): array
    {
        $fields = [];

        foreach (self::FIELD_KEYS as $key) {
            $fields[$key] = self::fieldDefaults($key);
        }

        return [
            ...self::elementDefaults(),
            'fields' => $fields,
            'custom' => [],
            'order' => self::ORDER_KEYS,
        ];
    }

    /**
     * @param  array<string, mixed>|null  $base
     * @return array<string, mixed>
     */
    public static function normalize(mixed $input, ?array $base = null): array
    {
        $input = is_array($input) ? $input : [];
        $defaults = self::defaults();
        // $base — свои значения по умолчанию (например, для подтверждения заявки).
        $elements = self::elementDefaults();
        $elements = array_merge($elements, array_intersect_key($base ?? [], $elements));
        $result = self::bySpec($input, $elements, self::elementSpec());

        $fields = [];
        $rawFields = is_array($input['fields'] ?? null) ? $input['fields'] : [];

        foreach (self::FIELD_KEYS as $key) {
            $fields[$key] = self::normalizeField($rawFields[$key] ?? null, $key);
        }

        $custom = self::normalizeCustom($input['custom'] ?? null);

        return [
            ...$result,
            'consent_items' => self::normalizeConsent($input['consent_items'] ?? null),
            'fields' => $fields,
            'custom' => $custom,
            'order' => self::normalizeOrder($input['order'] ?? null, $custom, $defaults['order']),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function fieldDefaults(string $kind): array
    {
        $department = $kind === 'department' || $kind === 'select';
        $titles = [
            'name' => 'Ваше имя',
            'phone' => 'Ваш номер телефона',
            'email' => 'Ваш e-mail',
            'comment' => 'Ваш комментарий',
            'department' => 'С кем соединить?',
            'input' => 'Новое поле',
            'select' => 'Выберите значение',
        ];

        return [
            'variant' => 'standard',
            'required' => $kind === 'phone',
            'custom_colors' => true,
            'light_theme' => true,
            'bg_normal' => self::tone('#FFFFFF'),
            'bg_hover' => self::tone('#FFFFFF'),
            'bg_focus' => self::tone('#FFFFFF'),
            'bg_error' => self::tone('#FDF2F2'),
            'border_width' => 1,
            'border_normal' => self::tone('#8F9496'),
            'border_hover' => self::tone('#8F9496'),
            'border_focus' => self::tone('#8F9496'),
            'border_error' => self::tone('#CB2424'),
            'border_double' => false,
            'label_on' => true,
            'label_text' => $titles[$kind] ?? 'Новое поле',
            'label_size' => 12,
            'label_line' => 12,
            'label_gap' => 4,
            'label_align_value' => true,
            'label_color' => self::tone('#1F282C', 70),
            'label_error' => self::tone('#CB2424', 50),
            'placeholder' => '',
            'value_size' => $department ? 14 : 18,
            'value_pad_x' => 7,
            'value_height' => 36,
            'value_pad_y' => 8,
            'value_gap' => 4,
            'placeholder_color' => self::tone('#1F282C'),
            'value_color' => self::tone('#1F282C'),
            'value_error' => self::tone('#CB2424'),
            'margin_left' => 0,
            'margin_right' => $kind === 'department' ? 192 : 0,
            'margin_top' => 0,
            'margin_bottom' => $department ? 7 : 12,
            'orient' => 'down',
            'options' => $department ? "Отдел продаж\nСервис\nБухгалтерия" : '',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function textDefaults(): array
    {
        return [
            'text' => 'Новый текстовый блок',
            'size' => 12,
            'line' => 18,
            'line_auto' => false,
            'color' => '#1F282C',
            'link_color' => '#28ADCB',
            'align' => 'left',
            'margin_left' => 0,
            'margin_right' => 0,
            'margin_top' => 0,
            'margin_bottom' => 8,
        ];
    }

    /**
     * @return array{c: string, o: int}
     */
    private static function tone(string $color, int $opacity = 100): array
    {
        return ['c' => $color, 'o' => $opacity];
    }

    /**
     * @return array<string, mixed>
     */
    private static function elementDefaults(): array
    {
        return [
            'title_line' => 26,
            'title_line_auto' => false,
            'title_link_color' => '#28ADCB',
            'title_margin_left' => 0,
            'title_margin_right' => 0,
            'title_margin_top' => 8,
            'title_margin_bottom' => 4,
            'subtitle_line' => 18,
            'subtitle_line_auto' => false,
            'subtitle_color' => '#1F282C',
            'subtitle_align' => 'left',
            'subtitle_link_color' => '#28ADCB',
            'subtitle_margin_left' => 0,
            'subtitle_margin_right' => 100,
            'subtitle_margin_top' => 0,
            'subtitle_margin_bottom' => 8,
            'call_time_orient' => 'down',
            'call_time_margin_left' => 0,
            'call_time_margin_right' => 0,
            'call_time_margin_top' => 11,
            'call_time_margin_bottom' => 15,
            'button_width_auto' => true,
            'button_width' => 143,
            'button_hover' => 'grow',
            'button_color_opacity' => 100,
            'button_gradient' => false,
            'button_color_2' => '#186677',
            'button_color_2_opacity' => 100,
            'button_angle' => 180,
            'button_hover_color' => '#3DAFCC',
            'button_hover_opacity' => 100,
            'button_hover_color_2' => '#226E81',
            'button_hover_color_2_opacity' => 100,
            'button_hover_angle' => 180,
            'button_border_color' => '#2658A6',
            'button_border_opacity' => 100,
            'button_border_hover_color' => '#2658A6',
            'button_border_hover_opacity' => 100,
            'button_border_width' => 0,
            'button_border_hover_width' => 2,
            'button_icon' => 'phone_1',
            'button_icon_file' => null,
            'button_icon_size' => 24,
            'button_icon_gap' => 8,
            'button_icon_color' => '#FFFFFF',
            'button_font_size' => 14,
            'button_text_color' => '#FFFFFF',
            'button_align' => 'center',
            'button_margin_left' => 0,
            'button_margin_right' => 0,
            'button_margin_top' => 4,
            'button_margin_bottom' => 14,
            'consent_items' => [['text' => 'Вы даете согласие на <обработку персональных данных|/privacy>.', 'checkbox' => false]],
            'consent_custom_colors' => true,
            'consent_size' => 8,
            'consent_line' => 8,
            'consent_line_auto' => true,
            'consent_text_color' => self::tone('#1F282C'),
            'consent_error_color' => self::tone('#CB2424'),
            'consent_link_color' => self::tone('#28ADCB'),
            'consent_link_hover_color' => self::tone('#28ADCB'),
            'consent_box_auto' => true,
            'consent_box_size' => 12,
            'consent_box_color' => self::tone('#28ADCB'),
            'consent_box_border' => self::tone('#28ADCB'),
            'consent_box_error' => self::tone('#CB2424'),
            'consent_align' => 'left',
            'consent_margin_left' => 0,
            'consent_margin_right' => 0,
            'consent_margin_top' => 0,
            'consent_margin_bottom' => 0,
            'copyright_inherit' => true,
            'copyright_color' => '#1F282C',
            'copyright_align' => 'left',
            'copyright_margin_left' => 0,
            'copyright_margin_right' => 0,
            'copyright_margin_top' => 4,
            'copyright_margin_bottom' => 0,
            'timer_variant' => 'classic',
            'timer_hours' => true,
            'timer_minutes' => true,
            'timer_seconds' => true,
            'timer_zero' => true,
            'timer_start_date' => '',
            'timer_start_time' => '',
            'timer_end_date' => '',
            'timer_end_time' => '',
            'timer_extend' => false,
            'timer_gradient' => true,
            'timer_color_from' => self::tone('#C76EEC'),
            'timer_color_to' => self::tone('#C76EEC'),
            'timer_angle' => 240,
            'timer_text' => 'До окончания акции',
            'timer_text_color' => self::tone('#FFFFFF'),
            'timer_corner' => 'bottom_left',
            'timer_x' => 24,
            'timer_y' => 24,
            'timer_place' => 'bottom',
            'timer_align' => 'center',
        ];
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    private static function marginSpec(string $prefix, int $max = 400): array
    {
        $spec = [];

        foreach (['left', 'right', 'top', 'bottom'] as $side) {
            $spec["{$prefix}{$side}"] = ['int', 0, $max];
        }

        return $spec;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    private static function elementSpec(): array
    {
        return [
            'title_line' => ['int', 8, 80],
            'title_line_auto' => ['bool'],
            'title_link_color' => ['hex'],
            ...self::marginSpec('title_margin_'),
            'subtitle_line' => ['int', 8, 80],
            'subtitle_line_auto' => ['bool'],
            'subtitle_color' => ['hex'],
            'subtitle_align' => ['choice', self::ALIGN],
            'subtitle_link_color' => ['hex'],
            ...self::marginSpec('subtitle_margin_'),
            'call_time_orient' => ['choice', ['down', 'up']],
            ...self::marginSpec('call_time_margin_'),
            'button_width_auto' => ['bool'],
            'button_width' => ['int', 40, 1200],
            'button_hover' => ['choice', ['grow', 'fade', 'shadow', 'custom', 'none']],
            'button_color_opacity' => ['int', 0, 100],
            'button_gradient' => ['bool'],
            'button_color_2' => ['hex'],
            'button_color_2_opacity' => ['int', 0, 100],
            'button_angle' => ['int', 0, 360],
            'button_hover_color' => ['hex'],
            'button_hover_opacity' => ['int', 0, 100],
            'button_hover_color_2' => ['hex'],
            'button_hover_color_2_opacity' => ['int', 0, 100],
            'button_hover_angle' => ['int', 0, 360],
            'button_border_color' => ['hex'],
            'button_border_opacity' => ['int', 0, 100],
            'button_border_hover_color' => ['hex'],
            'button_border_hover_opacity' => ['int', 0, 100],
            'button_border_width' => ['int', 0, 10],
            'button_border_hover_width' => ['int', 0, 10],
            'button_icon' => ['choice', self::ICONS],
            'button_icon_file' => ['media'],
            'button_icon_size' => ['int', 8, 64],
            'button_icon_gap' => ['int', 0, 40],
            'button_icon_color' => ['hex'],
            'button_font_size' => ['int', 8, 40],
            'button_text_color' => ['hex'],
            'button_align' => ['choice', self::ALIGN],
            ...self::marginSpec('button_margin_'),
            'consent_custom_colors' => ['bool'],
            'consent_size' => ['int', 6, 24],
            'consent_line' => ['int', 6, 48],
            'consent_line_auto' => ['bool'],
            'consent_text_color' => ['tone'],
            'consent_error_color' => ['tone'],
            'consent_link_color' => ['tone'],
            'consent_link_hover_color' => ['tone'],
            'consent_box_auto' => ['bool'],
            'consent_box_size' => ['int', 8, 32],
            'consent_box_color' => ['tone'],
            'consent_box_border' => ['tone'],
            'consent_box_error' => ['tone'],
            'consent_align' => ['choice', self::ALIGN],
            ...self::marginSpec('consent_margin_'),
            'copyright_inherit' => ['bool'],
            'copyright_color' => ['hex'],
            'copyright_align' => ['choice', self::ALIGN],
            ...self::marginSpec('copyright_margin_'),
            'timer_variant' => ['choice', ['text', 'plate', 'classic', 'modern']],
            'timer_hours' => ['bool'],
            'timer_minutes' => ['bool'],
            'timer_seconds' => ['bool'],
            'timer_zero' => ['bool'],
            'timer_start_date' => ['date'],
            'timer_start_time' => ['time'],
            'timer_end_date' => ['date'],
            'timer_end_time' => ['time'],
            'timer_extend' => ['bool'],
            'timer_gradient' => ['bool'],
            'timer_color_from' => ['tone'],
            'timer_color_to' => ['tone'],
            'timer_angle' => ['int', 0, 360],
            'timer_text' => ['string', 40],
            'timer_text_color' => ['tone'],
            'timer_corner' => ['choice', ['top_left', 'top_right', 'bottom_right', 'bottom_left']],
            'timer_x' => ['int', 0, 400],
            'timer_y' => ['int', 0, 400],
            'timer_place' => ['choice', ['top', 'bottom']],
            'timer_align' => ['choice', self::ALIGN],
        ];
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    private static function fieldSpec(): array
    {
        return [
            'variant' => ['choice', ['standard', 'combined']],
            'required' => ['bool'],
            'custom_colors' => ['bool'],
            'light_theme' => ['bool'],
            'bg_normal' => ['tone'],
            'bg_hover' => ['tone'],
            'bg_focus' => ['tone'],
            'bg_error' => ['tone'],
            'border_width' => ['int', 0, 10],
            'border_normal' => ['tone'],
            'border_hover' => ['tone'],
            'border_focus' => ['tone'],
            'border_error' => ['tone'],
            'border_double' => ['bool'],
            'label_on' => ['bool'],
            'label_text' => ['string', 80],
            'label_size' => ['int', 6, 40],
            'label_line' => ['int', 6, 60],
            'label_gap' => ['int', 0, 40],
            'label_align_value' => ['bool'],
            'label_color' => ['tone'],
            'label_error' => ['tone'],
            'placeholder' => ['string', 80],
            'value_size' => ['int', 8, 40],
            'value_pad_x' => ['int', 0, 60],
            'value_height' => ['int', 20, 120],
            'value_pad_y' => ['int', 0, 60],
            'value_gap' => ['int', 0, 40],
            'placeholder_color' => ['tone'],
            'value_color' => ['tone'],
            'value_error' => ['tone'],
            ...self::marginSpec('margin_'),
            'orient' => ['choice', ['down', 'up']],
            'options' => ['lines', 10, 60],
        ];
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    private static function textSpec(): array
    {
        return [
            'text' => ['string', 500],
            'size' => ['int', 6, 60],
            'line' => ['int', 6, 100],
            'line_auto' => ['bool'],
            'color' => ['hex'],
            'link_color' => ['hex'],
            'align' => ['choice', self::ALIGN],
            ...self::marginSpec('margin_'),
        ];
    }

    /**
     * @param  array<string, mixed>  $input
     * @param  array<string, mixed>  $defaults
     * @param  array<string, array<int, mixed>>  $spec
     * @return array<string, mixed>
     */
    private static function bySpec(array $input, array $defaults, array $spec): array
    {
        $result = $defaults;

        foreach ($spec as $key => $rule) {
            $result[$key] = self::value($input[$key] ?? null, $rule, $defaults[$key] ?? null);
        }

        return $result;
    }

    /**
     * @param  array<int, mixed>  $rule
     */
    private static function value(mixed $value, array $rule, mixed $fallback): mixed
    {
        switch ($rule[0]) {
            case 'bool':
                return is_bool($value) ? $value : (is_int($value) ? $value !== 0 : $fallback);
            case 'int':
                if (! is_numeric($value)) {
                    return $fallback;
                }

                $number = (int) $value;

                return $number < $rule[1] || $number > $rule[2] ? $fallback : $number;
            case 'hex':
                return is_string($value) && preg_match('/^#[0-9A-Fa-f]{6}$/', $value) === 1 ? strtoupper($value) : $fallback;
            case 'choice':
                return is_string($value) && in_array($value, $rule[1], true) ? $value : $fallback;
            case 'tone':
                if (! is_array($value) || ! is_string($value['c'] ?? null) || preg_match('/^#[0-9A-Fa-f]{6}$/', $value['c']) !== 1) {
                    return $fallback;
                }

                $opacity = is_numeric($value['o'] ?? null) ? (int) $value['o'] : 100;

                return ['c' => strtoupper($value['c']), 'o' => max(0, min(100, $opacity))];
            case 'string':
                return is_string($value) ? mb_substr(trim($value), 0, $rule[1]) : $fallback;
            case 'date':
                if (! is_string($value)) {
                    return $fallback;
                }

                if ($value === '') {
                    return '';
                }

                return preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $value, $parts) === 1
                    && checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1])
                    ? $value
                    : $fallback;
            case 'time':
                if (! is_string($value)) {
                    return $fallback;
                }

                return $value === '' || preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $value) === 1 ? $value : $fallback;
            case 'lines':
                if (! is_string($value)) {
                    return $fallback;
                }

                $lines = array_slice(array_values(array_filter(
                    array_map(fn (string $line): string => mb_substr(trim($line), 0, $rule[2]), preg_split('/\R/u', $value) ?: []),
                    fn (string $line): bool => $line !== '',
                )), 0, $rule[1]);

                return implode("\n", $lines);
            case 'media':
                return is_string($value) && preg_match('/^[0-9A-Za-z]{26}$/', $value) === 1 ? strtolower($value) : null;
            default:
                return $fallback;
        }
    }

    /**
     * @return array<string, mixed>
     */
    private static function normalizeField(mixed $input, string $kind): array
    {
        return self::bySpec(is_array($input) ? $input : [], self::fieldDefaults($kind), self::fieldSpec());
    }

    /**
     * @return list<array{text: string, checkbox: bool}>
     */
    private static function normalizeConsent(mixed $input): array
    {
        $items = [];

        foreach (is_array($input) ? $input : [] as $item) {
            if (! is_array($item) || ! is_string($item['text'] ?? null)) {
                continue;
            }

            $items[] = [
                'text' => mb_substr(trim($item['text']), 0, 500),
                'checkbox' => (bool) ($item['checkbox'] ?? false),
            ];

            if (count($items) === self::CONSENT_LIMIT) {
                break;
            }
        }

        return $items === [] ? self::elementDefaults()['consent_items'] : $items;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private static function normalizeCustom(mixed $input): array
    {
        $blocks = [];
        $seen = [];

        foreach (is_array($input) ? $input : [] as $item) {
            if (! is_array($item)) {
                continue;
            }

            $id = $item['id'] ?? null;
            $kind = $item['kind'] ?? null;

            if (! is_string($id) || preg_match('/^custom_[a-z0-9]{1,12}$/', $id) !== 1 || isset($seen[$id])) {
                continue;
            }

            if (! is_string($kind) || ! in_array($kind, self::CUSTOM_KINDS, true)) {
                continue;
            }

            $seen[$id] = true;
            $blocks[] = [
                'id' => $id,
                'kind' => $kind,
                'enabled' => (bool) ($item['enabled'] ?? true),
                'field' => self::normalizeField($item['field'] ?? null, $kind === 'select' ? 'select' : 'input'),
                'text' => self::bySpec(is_array($item['text'] ?? null) ? $item['text'] : [], self::textDefaults(), self::textSpec()),
            ];

            if (count($blocks) === self::CUSTOM_LIMIT) {
                break;
            }
        }

        return $blocks;
    }

    /**
     * @param  list<array<string, mixed>>  $custom
     * @param  list<string>  $fallback
     * @return list<string>
     */
    private static function normalizeOrder(mixed $input, array $custom, array $fallback): array
    {
        $known = [...$fallback, ...array_column($custom, 'id')];
        $order = [];

        foreach (is_array($input) ? $input : [] as $key) {
            if (is_string($key) && in_array($key, $known, true) && ! in_array($key, $order, true)) {
                $order[] = $key;
            }
        }

        foreach ($known as $key) {
            if (! in_array($key, $order, true)) {
                $order[] = $key;
            }
        }

        return $order;
    }
}
