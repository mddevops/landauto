<?php

namespace App\Popups;

use Illuminate\Validation\Validator;

/**
 * Auto-show and audience rules for a Site Popup.
 *
 * Landflow decisions (not Calltouch claims):
 * - Conditions apply only to automatic show. A visitor click always opens the chosen published Popup.
 * - When several auto-show Popups match, only the first by name then public_id opens; never stack modals.
 * - `auto` waits 8 seconds (Landflow default). Scroll, exit-intent and extra triggers are out of scope.
 * - Missing visitor data (geo, goals) makes that rule false.
 */
final class PopupLaunch
{
    public const AUTO_DELAY_SECONDS = 8;

    public const MODES = ['off', 'auto', 'once_session', 'periodic', 'custom'];

    public const JOINS = ['and', 'or'];

    public const CONFIRMATIONS = ['replace', 'notice'];

    /** Form width/height limits copied from the Calltouch form editor. */
    public const MIN_WIDTH = 260;

    public const MAX_WIDTH = 1200;

    public const MIN_HEIGHT = 92;

    public const MAX_HEIGHT = 600;

    /** Appearance fields holding a popup media `public_id`. */
    public const MEDIA_KEYS = ['logo_media', 'media_file', 'illustration_file', 'backdrop_file', 'background_file', 'close_file', 'button_icon_file', 'icon_file'];

    /** @var array<string, list<string>> */
    public const OPERATORS = [
        'pages' => ['contains', 'not_contains', 'equals', 'not_equals', 'regex'],
        'devices' => ['equals', 'not_equals'],
        'visit' => ['not_visited', 'visited', 'unique'],
        'goals' => ['equals', 'not_equals'],
        'geo' => ['equals', 'not_equals'],
        'channel' => ['contains', 'not_contains', 'equals', 'not_equals', 'regex'],
        'source' => ['contains', 'not_contains', 'equals', 'not_equals', 'regex'],
        'campaign' => ['contains', 'not_contains', 'equals', 'not_equals', 'regex'],
    ];

    /**
     * @return array<string, mixed>
     */
    public static function defaults(): array
    {
        return [
            'auto_show' => 'off',
            'delay_seconds' => self::AUTO_DELAY_SECONDS,
            'period_seconds' => 60,
            'shows' => [],
            'confirmation' => 'replace',
            'conditions' => [
                'join' => 'and',
                'groups' => [],
                'name' => '',
                'enabled' => true,
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function present(mixed $raw): array
    {
        $normalized = self::tryNormalize($raw);

        return $normalized ?? self::defaults();
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function tryNormalize(mixed $input): ?array
    {
        if ($input === null || $input === []) {
            return self::defaults();
        }

        if (! is_array($input)) {
            return null;
        }

        $defaults = self::defaults();
        $mode = $input['auto_show'] ?? $defaults['auto_show'];

        if (! is_string($mode) || ! in_array($mode, self::MODES, true)) {
            return null;
        }

        $delay = $input['delay_seconds'] ?? $defaults['delay_seconds'];
        $period = $input['period_seconds'] ?? $defaults['period_seconds'];
        $confirmation = $input['confirmation'] ?? $defaults['confirmation'];

        if (! is_numeric($delay) || (int) $delay < 0 || (int) $delay > 300) {
            return null;
        }

        if (! is_numeric($period) || (int) $period < 10 || (int) $period > 86_400) {
            return null;
        }

        if (! is_string($confirmation) || ! in_array($confirmation, self::CONFIRMATIONS, true)) {
            return null;
        }

        $shows = [];

        if (isset($input['shows'])) {
            if (! is_array($input['shows']) || count($input['shows']) > 10) {
                return null;
            }

            foreach ($input['shows'] as $show) {
                if (! is_array($show) || ! is_numeric($show['delay_seconds'] ?? null)) {
                    return null;
                }

                $seconds = (int) $show['delay_seconds'];

                if ($seconds < 0 || $seconds > 300) {
                    return null;
                }

                $shows[] = ['delay_seconds' => $seconds];
            }
        }

        $conditions = $input['conditions'] ?? $defaults['conditions'];
        $normalizedConditions = self::normalizeConditions($conditions);

        if ($normalizedConditions === null) {
            return null;
        }

        if ($mode === 'custom' && $shows === []) {
            return null;
        }

        return [
            'auto_show' => $mode,
            'delay_seconds' => (int) $delay,
            'period_seconds' => (int) $period,
            'shows' => $shows,
            'confirmation' => $confirmation,
            'conditions' => $normalizedConditions,
            'canvas' => self::normalizeCanvas($input['canvas'] ?? null, $confirmation),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function normalizeCanvas(mixed $input, string $confirmation): array
    {
        $defaults = self::canvasDefaults($confirmation);

        if (! is_array($input)) {
            return $defaults;
        }

        $modes = ['auto', 'off', 'once_session', 'periodic', 'custom'];
        $scenario = function (mixed $value, string $fallback) use ($modes): string {
            return is_string($value) && in_array($value, $modes, true) ? $value : $fallback;
        };
        $blocks = fn (mixed $value, array $fallback): array => self::normalizeBlocks($value, $fallback);
        $width = is_numeric($input['width'] ?? null) ? (int) $input['width'] : $defaults['width'];
        $radius = is_numeric($input['radius'] ?? null) ? (int) $input['radius'] : $defaults['radius'];
        $elementRadius = is_numeric($input['element_radius'] ?? null) ? (int) $input['element_radius'] : $defaults['element_radius'];
        $positions = ['left', 'center', 'bottom-left', 'bottom-center', 'bottom-right'];
        $position = $input['position'] ?? $defaults['position'];
        $kind = $input['confirmation_kind'] ?? $defaults['confirmation_kind'];

        $formWidth = $width < self::MIN_WIDTH || $width > self::MAX_WIDTH ? $defaults['width'] : $width;
        $appearance = self::normalizeAppearance($input['appearance'] ?? null);
        // Блок картинки делит попап с формой: вместе они не шире MAX_WIDTH.
        $appearance['media_width'] = min($appearance['media_width'], max(50, self::MAX_WIDTH - $formWidth));

        return [
            'desktop_scenario' => $scenario($input['desktop_scenario'] ?? null, $defaults['desktop_scenario']),
            'mobile_scenario' => $scenario($input['mobile_scenario'] ?? null, $defaults['mobile_scenario']),
            'preset' => is_string($input['preset'] ?? null) ? mb_substr($input['preset'], 0, 80) : '',
            'desktop_blocks' => $blocks($input['desktop_blocks'] ?? null, $defaults['desktop_blocks']),
            'mobile_blocks' => $blocks($input['mobile_blocks'] ?? null, $defaults['mobile_blocks']),
            'confirmation_kind' => $kind === 'notice' || $kind === 'replace' ? $kind : $defaults['confirmation_kind'],
            'confirm' => self::normalizeConfirm($input['confirm'] ?? null),
            'width' => $formWidth,
            'radius' => $radius < 0 || $radius > 40 ? $defaults['radius'] : $radius,
            'element_radius' => $elementRadius < 0 || $elementRadius > 40 ? $defaults['element_radius'] : $elementRadius,
            'position' => is_string($position) && in_array($position, $positions, true) ? $position : $defaults['position'],
            'appearance' => $appearance,
            'appearance_mobile' => self::normalizeAppearance($input['appearance_mobile'] ?? null),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function canvasDefaults(string $confirmation): array
    {
        $blocks = [
            'logo' => true, 'title' => true, 'subtitle' => true, 'name' => true, 'phone' => true,
            'email' => true, 'comment' => true, 'call_time' => true, 'department' => true,
            'button' => true, 'consent' => true, 'copyright' => false, 'image' => true,
            'close' => true, 'ad_label' => true, 'promo_timer' => true, 'backdrop' => false,
            'media' => false,
        ];

        return [
            'desktop_scenario' => 'auto',
            'mobile_scenario' => 'off',
            'preset' => '',
            'desktop_blocks' => $blocks,
            'mobile_blocks' => $blocks,
            'confirmation_kind' => $confirmation === 'notice' ? 'notice' : 'replace',
            'confirm' => self::normalizeConfirm(null),
            'width' => 300,
            'radius' => 16,
            'element_radius' => 10,
            'position' => 'bottom-right',
            'appearance' => self::appearanceDefaults(),
            'appearance_mobile' => self::appearanceDefaults(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function appearanceDefaults(): array
    {
        return [
            'height' => 296,
            'height_auto' => true,
            'gradient' => false,
            'color_from' => '#FFFFFF',
            'opacity_from' => 100,
            'color_to' => '#28ADCB',
            'opacity_to' => 100,
            'angle' => 240,
            'border_color' => '#C76EEC',
            'border_opacity' => 0,
            'border_width' => 1,
            'pad_left' => 24,
            'pad_right' => 24,
            'pad_top' => 24,
            'pad_bottom' => 18,
            'theme' => 'light',
            'confirm_width' => 300,
            'confirm_height' => 150,
            'confirm_height_auto' => true,
            'confirm_radius' => 16,
            'confirm_element_radius' => 4,
            'button_label' => 'Жду звонка',
            'button_color' => '#2AA3C7',
            'button_height' => 44,
            'title_size' => 24,
            'title_color' => '#1F282C',
            'title_align' => 'left',
            'subtitle_size' => 14,
            'illustration_kind' => 'manager',
            'illustration_width' => 107,
            'illustration_height' => 230,
            'illustration_opacity' => 100,
            'illustration_corner' => 'bottom-right',
            'illustration_x' => 28,
            'illustration_y' => 0,
            'backdrop_shape' => 'circle',
            'backdrop_width' => 419,
            'backdrop_height' => 419,
            'backdrop_gradient' => true,
            'backdrop_from' => '#28ADCB',
            'backdrop_from_opacity' => 100,
            'backdrop_to' => '#C76EEC',
            'backdrop_to_opacity' => 100,
            'backdrop_angle' => 240,
            'backdrop_corner' => 'bottom-right',
            'backdrop_x' => -85,
            'backdrop_y' => -30,
            'backdrop_blur' => 4,
            'call_time_variant' => 'bullets',
            'call_time_size' => 12,
            'call_time_line' => 14,
            'call_time_color' => '#1F282C',
            'call_time_bullet_color' => '#C76EEC',
            'call_time_link_color' => '#28ADCB',
            'call_time_align' => 'left',
            'logo_media' => null,
            'logo_opacity' => 100,
            'logo_align' => 'left',
            'logo_margin_left' => 0,
            'logo_margin_right' => 0,
            'logo_margin_top' => 0,
            'logo_margin_bottom' => 5,
            'media_file' => null,
            'media_position' => 'left',
            'media_opacity' => 100,
            'media_width' => 381,
            'media_height' => 381,
            'media_align_x' => 'center',
            'media_align_y' => 'center',
            'illustration_file' => null,
            'backdrop_file' => null,
            'background_file' => null,
            'close_variant' => 'plain',
            'close_file' => null,
            'close_size' => 16,
            'close_radius' => 8,
            'close_color' => '#CABCAA',
            'close_color_opacity' => 100,
            'close_hover_color' => '#2D2C2C',
            'close_hover_opacity' => 100,
            'close_bg_color' => '#CABCAA',
            'close_bg_opacity' => 20,
            'close_bg_hover_color' => '#2D2C2C',
            'close_bg_hover_opacity' => 20,
            'close_x' => 12,
            'close_y' => 12,
            'ad_text' => '',
            'confirm_on' => self::confirmBlocks('notice'),
            'confirm_close_scenario' => 'auto',
            'confirm_close_after' => 5,
            'confirm_place' => 'bottom-right',
            'confirm_title' => 'Заявка принята',
            'confirm_subtitle' => 'Мы скоро вам перезвоним с номера {Телефон}',
            'icon_style' => 'phone_fill',
            'icon_file' => null,
            'icon_color' => '#FFFFFF',
            'icon_opacity' => 80,
            'icon_width' => 50,
            'icon_height' => 50,
            'icon_margin_top' => 0,
            'icon_margin_bottom' => 0,
            'ctimer_seconds' => 25,
            'ctimer_color' => '#FFFFFF',
            'ctimer_opacity' => 80,
            'ctimer_size' => 50,
            'ctimer_font_size' => 24,
            'button_link' => '',
            'button_stretch' => true,
            'button_pad_x' => 24,
            'button_pad_y' => 13,
            ...PopupDesign::defaults(),
        ];
    }

    /**
     * Включённые элементы подтверждения по умолчанию.
     *
     * @return array<string, bool>
     */
    private static function confirmBlocks(string $kind): array
    {
        $keys = ['icon', 'timer', 'title', 'subtitle', 'logo', 'button', 'copyright', 'media', 'background', 'close'];
        $on = $kind === 'replace'
            ? ['icon', 'title', 'subtitle', 'button', 'copyright', 'close']
            : ['icon', 'title', 'subtitle', 'close'];

        return array_combine($keys, array_map(fn (string $key): bool => in_array($key, $on, true), $keys));
    }

    /**
     * Начальные настройки подтверждения заявки: уведомление и «На форме» на десктопе, вариант для телефона.
     * Зеркалит `defaultConfirmDesign` в `resources/js/popups/launch.ts`.
     *
     * @return array<string, mixed>
     */
    private static function confirmDefaults(string $kind): array
    {
        $mobile = $kind === 'mobile';
        $notice = $kind === 'notice';

        return [
            ...self::appearanceDefaults(),
            'gradient' => true,
            'color_from' => '#C76EEC',
            'color_to' => '#28ADCB',
            'angle' => 240,
            'border_opacity' => 0,
            'confirm_on' => self::confirmBlocks($kind),
            'confirm_width' => 300,
            'confirm_height' => 150,
            'confirm_height_auto' => true,
            'confirm_radius' => $mobile ? 0 : 16,
            'confirm_element_radius' => 10,
            'confirm_place' => $mobile ? 'bottom' : 'bottom-right',
            'pad_left' => $mobile ? 24 : 20,
            'pad_right' => $mobile ? 24 : 20,
            'pad_top' => $mobile ? 24 : ($notice ? 16 : 24),
            'pad_bottom' => $mobile ? 24 : ($notice ? 16 : 20),
            'title_color' => '#FFFFFF',
            'title_size' => 18,
            'title_line' => 24,
            'title_line_auto' => false,
            'title_align' => $notice ? 'left' : 'center',
            'title_margin_top' => 0,
            'title_margin_bottom' => 0,
            'title_margin_left' => 0,
            'title_margin_right' => 0,
            'subtitle_color' => '#FFFFFF',
            'subtitle_size' => 14,
            'subtitle_line' => 18,
            'subtitle_line_auto' => false,
            'subtitle_align' => $notice ? 'left' : 'center',
            'subtitle_margin_top' => 0,
            'subtitle_margin_bottom' => $notice ? 0 : 12,
            'subtitle_margin_left' => 0,
            'subtitle_margin_right' => 0,
            'icon_width' => $mobile ? 80 : 50,
            'icon_height' => $mobile ? 80 : 50,
            'icon_margin_bottom' => $notice ? 0 : 8,
            'button_color' => '#1E66B3',
            'button_height' => 44,
            'button_font_size' => $mobile ? 20 : 16,
            'button_hover' => $mobile ? 'none' : 'grow',
            'button_icon' => $mobile ? 'none' : 'phone_1',
            'button_icon_size' => 20,
            'button_border_color' => '#FFFFFF',
            'button_margin_top' => 0,
            'button_margin_bottom' => $mobile ? 16 : 12,
            'button_margin_left' => 0,
            'button_margin_right' => 0,
            'copyright_inherit' => false,
            'copyright_color' => '#FFFFFF',
            'copyright_align' => 'center',
            'copyright_margin_top' => 0,
            'consent_size' => 10,
            'consent_line_auto' => true,
            'logo_align' => 'center',
            'close_variant' => $mobile ? 'plain' : 'filled',
            'close_size' => $mobile ? 24 : 26,
            'close_radius' => 16,
            'close_color' => '#FFFFFF',
            'close_color_opacity' => 80,
            'close_hover_color' => '#FFFFFF',
            'close_hover_opacity' => 80,
            'close_bg_color' => '#C76EEC',
            'close_bg_opacity' => 80,
            'close_bg_hover_color' => '#C76EEC',
            'close_bg_hover_opacity' => 80,
            'close_x' => $mobile ? 12 : 0,
            'close_y' => $mobile ? 12 : -40,
        ];
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    private static function normalizeConfirm(mixed $input): array
    {
        $input = is_array($input) ? $input : [];
        $result = [];

        foreach (['notice', 'replace', 'mobile'] as $kind) {
            $design = self::normalizeAppearance($input[$kind] ?? null, self::confirmDefaults($kind));
            $blocks = $design['confirm_on'];

            // Правила Calltouch: иконка и таймер делят одно место (побеждает таймер), крестик есть всегда.
            $blocks['close'] = true;

            if ($kind === 'mobile') {
                $blocks['timer'] = false;
                $blocks['logo'] = false;
                $blocks['background'] = false;
            }

            $blocks['icon'] = $blocks['icon'] && ! $blocks['timer'];

            $design['confirm_on'] = $blocks;
            $place = $design['confirm_place'];
            $design['confirm_place'] = match ($kind) {
                'mobile' => $place === 'top' ? 'top' : 'bottom',
                'notice' => 'bottom-right',
                default => in_array($place, ['top', 'bottom'], true) ? 'bottom-right' : $place,
            };
            $result[$kind] = $design;
        }

        return $result;
    }

    /**
     * @param  array<string, bool>  $fallback
     * @return array<string, bool>
     */
    private static function normalizeBlocks(mixed $value, array $fallback): array
    {
        if (! is_array($value)) {
            return $fallback;
        }

        $normalized = $fallback;

        foreach ($fallback as $key => $enabled) {
            if (array_key_exists($key, $value)) {
                $normalized[$key] = (bool) $value[$key];
            }
        }

        return $normalized;
    }

    /**
     * Popup media (`popup_media.public_id`) referenced by a normalized launch payload, for ownership checks.
     *
     * @return list<string>
     */
    public static function mediaIds(mixed $launch): array
    {
        $normalized = is_array($launch) ? self::tryNormalize($launch) : null;
        $canvas = $normalized['canvas'] ?? null;

        if (! is_array($canvas)) {
            return [];
        }

        $ids = [];

        $designs = [$canvas['appearance'] ?? [], $canvas['appearance_mobile'] ?? [], ...array_values($canvas['confirm'] ?? [])];

        foreach ($designs as $design) {
            foreach (self::MEDIA_KEYS as $field) {
                $value = $design[$field] ?? null;

                if (is_string($value)) {
                    $ids[$value] = true;
                }
            }
        }

        return array_keys($ids);
    }

    /**
     * @param  array<string, mixed>|null  $base
     * @return array<string, mixed>
     */
    private static function normalizeAppearance(mixed $input, ?array $base = null): array
    {
        $defaults = $base ?? self::appearanceDefaults();

        if (! is_array($input)) {
            return $defaults;
        }

        $hex = function (mixed $value, string $fallback): string {
            return is_string($value) && preg_match('/^#[0-9A-Fa-f]{6}$/', $value) === 1
                ? strtoupper($value)
                : $fallback;
        };
        $int = function (mixed $value, int $min, int $max, int $fallback): int {
            if (! is_numeric($value)) {
                return $fallback;
            }

            $number = (int) $value;

            return $number < $min || $number > $max ? $fallback : $number;
        };
        $choice = function (mixed $value, array $allowed, string $fallback): string {
            return is_string($value) && in_array($value, $allowed, true) ? $value : $fallback;
        };
        $media = function (mixed $value): ?string {
            return is_string($value) && preg_match('/^[0-9A-Za-z]{26}$/', $value) === 1 ? strtolower($value) : null;
        };
        $corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
        $align = $input['title_align'] ?? $defaults['title_align'];
        $theme = $input['theme'] ?? $defaults['theme'];

        return [
            'height' => $int($input['height'] ?? null, self::MIN_HEIGHT, self::MAX_HEIGHT, $defaults['height']),
            'height_auto' => (bool) ($input['height_auto'] ?? $defaults['height_auto']),
            'gradient' => (bool) ($input['gradient'] ?? $defaults['gradient']),
            'color_from' => $hex($input['color_from'] ?? null, $defaults['color_from']),
            'opacity_from' => $int($input['opacity_from'] ?? null, 0, 100, $defaults['opacity_from']),
            'color_to' => $hex($input['color_to'] ?? null, $defaults['color_to']),
            'opacity_to' => $int($input['opacity_to'] ?? null, 0, 100, $defaults['opacity_to']),
            'angle' => $int($input['angle'] ?? null, 0, 360, $defaults['angle']),
            'border_color' => $hex($input['border_color'] ?? null, $defaults['border_color']),
            'border_opacity' => $int($input['border_opacity'] ?? null, 0, 100, $defaults['border_opacity']),
            'border_width' => $int($input['border_width'] ?? null, 0, 20, $defaults['border_width']),
            'pad_left' => $int($input['pad_left'] ?? null, 0, 80, $defaults['pad_left']),
            'pad_right' => $int($input['pad_right'] ?? null, 0, 80, $defaults['pad_right']),
            'pad_top' => $int($input['pad_top'] ?? null, 0, 80, $defaults['pad_top']),
            'pad_bottom' => $int($input['pad_bottom'] ?? null, 0, 80, $defaults['pad_bottom']),
            'theme' => $theme === 'dark' ? 'dark' : 'light',
            'confirm_width' => $int($input['confirm_width'] ?? null, 180, 640, $defaults['confirm_width']),
            'confirm_height' => $int($input['confirm_height'] ?? null, 80, 800, $defaults['confirm_height']),
            'confirm_height_auto' => (bool) ($input['confirm_height_auto'] ?? $defaults['confirm_height_auto']),
            'confirm_radius' => $int($input['confirm_radius'] ?? null, 0, 40, $defaults['confirm_radius']),
            'confirm_element_radius' => $int($input['confirm_element_radius'] ?? null, 0, 40, $defaults['confirm_element_radius']),
            'button_label' => is_string($input['button_label'] ?? null) && trim($input['button_label']) !== ''
                ? mb_substr(trim($input['button_label']), 0, 40)
                : $defaults['button_label'],
            'button_color' => $hex($input['button_color'] ?? null, $defaults['button_color']),
            'button_height' => $int($input['button_height'] ?? null, 24, 80, $defaults['button_height']),
            'title_size' => $int($input['title_size'] ?? null, 10, 48, $defaults['title_size']),
            'title_color' => $hex($input['title_color'] ?? null, $defaults['title_color']),
            'title_align' => in_array($align, ['left', 'center', 'right'], true) ? $align : $defaults['title_align'],
            'subtitle_size' => $int($input['subtitle_size'] ?? null, 10, 32, $defaults['subtitle_size']),
            'illustration_kind' => $choice($input['illustration_kind'] ?? null, ['upload', 'manager', 'manager_woman', 'night'], $defaults['illustration_kind']),
            'illustration_width' => $int($input['illustration_width'] ?? null, 10, 600, $defaults['illustration_width']),
            'illustration_height' => $int($input['illustration_height'] ?? null, 10, 600, $defaults['illustration_height']),
            'illustration_opacity' => $int($input['illustration_opacity'] ?? null, 0, 100, $defaults['illustration_opacity']),
            'illustration_corner' => $choice($input['illustration_corner'] ?? null, $corners, $defaults['illustration_corner']),
            'illustration_x' => $int($input['illustration_x'] ?? null, -400, 400, $defaults['illustration_x']),
            'illustration_y' => $int($input['illustration_y'] ?? null, -400, 400, $defaults['illustration_y']),
            'backdrop_shape' => $choice($input['backdrop_shape'] ?? null, ['circle', 'image'], $defaults['backdrop_shape']),
            'backdrop_width' => $int($input['backdrop_width'] ?? null, 50, 900, $defaults['backdrop_width']),
            'backdrop_height' => $int($input['backdrop_height'] ?? null, 50, 900, $defaults['backdrop_height']),
            'backdrop_gradient' => (bool) ($input['backdrop_gradient'] ?? $defaults['backdrop_gradient']),
            'backdrop_from' => $hex($input['backdrop_from'] ?? null, $defaults['backdrop_from']),
            'backdrop_from_opacity' => $int($input['backdrop_from_opacity'] ?? null, 0, 100, $defaults['backdrop_from_opacity']),
            'backdrop_to' => $hex($input['backdrop_to'] ?? null, $defaults['backdrop_to']),
            'backdrop_to_opacity' => $int($input['backdrop_to_opacity'] ?? null, 0, 100, $defaults['backdrop_to_opacity']),
            'backdrop_angle' => $int($input['backdrop_angle'] ?? null, 0, 360, $defaults['backdrop_angle']),
            'backdrop_corner' => $choice($input['backdrop_corner'] ?? null, $corners, $defaults['backdrop_corner']),
            'backdrop_x' => $int($input['backdrop_x'] ?? null, -600, 600, $defaults['backdrop_x']),
            'backdrop_y' => $int($input['backdrop_y'] ?? null, -600, 600, $defaults['backdrop_y']),
            'backdrop_blur' => $int($input['backdrop_blur'] ?? null, 0, 50, $defaults['backdrop_blur']),
            'call_time_variant' => $choice($input['call_time_variant'] ?? null, ['bullets', 'row'], $defaults['call_time_variant']),
            'call_time_size' => $int($input['call_time_size'] ?? null, 8, 32, $defaults['call_time_size']),
            'call_time_line' => $int($input['call_time_line'] ?? null, 8, 48, $defaults['call_time_line']),
            'call_time_color' => $hex($input['call_time_color'] ?? null, $defaults['call_time_color']),
            'call_time_bullet_color' => $hex($input['call_time_bullet_color'] ?? null, $defaults['call_time_bullet_color']),
            'call_time_link_color' => $hex($input['call_time_link_color'] ?? null, $defaults['call_time_link_color']),
            'call_time_align' => $choice($input['call_time_align'] ?? null, ['left', 'center', 'right'], $defaults['call_time_align']),
            'logo_media' => $media($input['logo_media'] ?? null),
            'logo_opacity' => $int($input['logo_opacity'] ?? null, 0, 100, $defaults['logo_opacity']),
            'logo_align' => $choice($input['logo_align'] ?? null, ['left', 'center', 'right'], $defaults['logo_align']),
            'logo_margin_left' => $int($input['logo_margin_left'] ?? null, 0, 100, $defaults['logo_margin_left']),
            'logo_margin_right' => $int($input['logo_margin_right'] ?? null, 0, 100, $defaults['logo_margin_right']),
            'logo_margin_top' => $int($input['logo_margin_top'] ?? null, 0, 100, $defaults['logo_margin_top']),
            'logo_margin_bottom' => $int($input['logo_margin_bottom'] ?? null, 0, 100, $defaults['logo_margin_bottom']),
            'media_file' => $media($input['media_file'] ?? null),
            'media_position' => $choice($input['media_position'] ?? null, ['left', 'right'], $defaults['media_position']),
            'media_opacity' => $int($input['media_opacity'] ?? null, 0, 100, $defaults['media_opacity']),
            'media_width' => $int($input['media_width'] ?? null, 50, self::MAX_WIDTH, $defaults['media_width']),
            'media_height' => $int($input['media_height'] ?? null, 50, self::MAX_HEIGHT, $defaults['media_height']),
            'media_align_x' => $choice($input['media_align_x'] ?? null, ['left', 'center', 'right'], $defaults['media_align_x']),
            'media_align_y' => $choice($input['media_align_y'] ?? null, ['top', 'center', 'bottom'], $defaults['media_align_y']),
            'illustration_file' => $media($input['illustration_file'] ?? null),
            'backdrop_file' => $media($input['backdrop_file'] ?? null),
            'background_file' => $media($input['background_file'] ?? null),
            'close_variant' => $choice($input['close_variant'] ?? null, ['filled', 'plain', 'image'], $defaults['close_variant']),
            'close_file' => $media($input['close_file'] ?? null),
            'close_size' => $int($input['close_size'] ?? null, 8, 48, $defaults['close_size']),
            'close_radius' => $int($input['close_radius'] ?? null, 0, 24, $defaults['close_radius']),
            'close_color' => $hex($input['close_color'] ?? null, $defaults['close_color']),
            'close_color_opacity' => $int($input['close_color_opacity'] ?? null, 0, 100, $defaults['close_color_opacity']),
            'close_hover_color' => $hex($input['close_hover_color'] ?? null, $defaults['close_hover_color']),
            'close_hover_opacity' => $int($input['close_hover_opacity'] ?? null, 0, 100, $defaults['close_hover_opacity']),
            'close_bg_color' => $hex($input['close_bg_color'] ?? null, $defaults['close_bg_color']),
            'close_bg_opacity' => $int($input['close_bg_opacity'] ?? null, 0, 100, $defaults['close_bg_opacity']),
            'close_bg_hover_color' => $hex($input['close_bg_hover_color'] ?? null, $defaults['close_bg_hover_color']),
            'close_bg_hover_opacity' => $int($input['close_bg_hover_opacity'] ?? null, 0, 100, $defaults['close_bg_hover_opacity']),
            'close_x' => $int($input['close_x'] ?? null, -100, 200, $defaults['close_x']),
            'close_y' => $int($input['close_y'] ?? null, -100, 200, $defaults['close_y']),
            'ad_text' => is_string($input['ad_text'] ?? null) ? mb_substr(trim($input['ad_text']), 0, 500) : '',
            'confirm_on' => self::normalizeBlocks($input['confirm_on'] ?? null, $defaults['confirm_on']),
            'confirm_close_scenario' => $choice($input['confirm_close_scenario'] ?? null, ['auto', 'manual'], $defaults['confirm_close_scenario']),
            'confirm_close_after' => $int($input['confirm_close_after'] ?? null, 1, 60, $defaults['confirm_close_after']),
            'confirm_place' => $choice($input['confirm_place'] ?? null, ['left', 'center', 'bottom-left', 'bottom-center', 'bottom-right', 'top', 'bottom'], $defaults['confirm_place']),
            'confirm_title' => is_string($input['confirm_title'] ?? null) ? mb_substr(trim($input['confirm_title']), 0, 160) : $defaults['confirm_title'],
            'confirm_subtitle' => is_string($input['confirm_subtitle'] ?? null) ? mb_substr(trim($input['confirm_subtitle']), 0, 500) : $defaults['confirm_subtitle'],
            'icon_style' => $choice($input['icon_style'] ?? null, ['upload', 'circle_line', 'circle_fill', 'phone_line', 'phone_fill', 'envelope_line', 'envelope_fill', 'message_line', 'message_fill', 'check_line', 'check_fill', 'badge_line', 'badge_fill'], $defaults['icon_style']),
            'icon_file' => $media($input['icon_file'] ?? null),
            'icon_color' => $hex($input['icon_color'] ?? null, $defaults['icon_color']),
            'icon_opacity' => $int($input['icon_opacity'] ?? null, 0, 100, $defaults['icon_opacity']),
            'icon_width' => $int($input['icon_width'] ?? null, 8, 300, $defaults['icon_width']),
            'icon_height' => $int($input['icon_height'] ?? null, 8, 300, $defaults['icon_height']),
            'icon_margin_top' => $int($input['icon_margin_top'] ?? null, 0, 100, $defaults['icon_margin_top']),
            'icon_margin_bottom' => $int($input['icon_margin_bottom'] ?? null, 0, 100, $defaults['icon_margin_bottom']),
            'ctimer_seconds' => $int($input['ctimer_seconds'] ?? null, 1, 60, $defaults['ctimer_seconds']),
            'ctimer_color' => $hex($input['ctimer_color'] ?? null, $defaults['ctimer_color']),
            'ctimer_opacity' => $int($input['ctimer_opacity'] ?? null, 0, 100, $defaults['ctimer_opacity']),
            'ctimer_size' => $int($input['ctimer_size'] ?? null, 20, 160, $defaults['ctimer_size']),
            'ctimer_font_size' => $int($input['ctimer_font_size'] ?? null, 8, 80, $defaults['ctimer_font_size']),
            'button_link' => self::safeLink($input['button_link'] ?? null),
            'button_stretch' => (bool) ($input['button_stretch'] ?? $defaults['button_stretch']),
            'button_pad_x' => $int($input['button_pad_x'] ?? null, 0, 100, $defaults['button_pad_x']),
            'button_pad_y' => $int($input['button_pad_y'] ?? null, 0, 60, $defaults['button_pad_y']),
            ...PopupDesign::normalize($input, $defaults),
        ];
    }

    /**
     * Ссылка кнопки: только http(s), относительный путь, tel: и mailto:.
     */
    private static function safeLink(mixed $value): string
    {
        if (! is_string($value)) {
            return '';
        }

        $link = trim($value);

        return strlen($link) <= 300 && preg_match('#^(https?://|/|tel:|mailto:|\#)#i', $link) === 1 ? $link : '';
    }

    public static function validate(Validator $validator, mixed $input, string $attribute = 'launch'): void
    {
        if (self::tryNormalize($input) === null) {
            $validator->errors()->add($attribute, 'Проверьте настройки запуска и условия аудитории.');
        }
    }

    /**
     * @return array{join: string, groups: list<array{join: string, rules: list<array{type: string, operator: string, value: string|int|null}>}>}|null
     */
    private static function normalizeConditions(mixed $input): ?array
    {
        if (! is_array($input)) {
            return null;
        }

        $join = $input['join'] ?? 'and';

        if (! is_string($join) || ! in_array($join, self::JOINS, true)) {
            return null;
        }

        $groupsInput = $input['groups'] ?? [];

        if (! is_array($groupsInput) || count($groupsInput) > 8) {
            return null;
        }

        $groups = [];

        foreach ($groupsInput as $group) {
            $normalized = self::normalizeGroup($group);

            if ($normalized === null) {
                return null;
            }

            $groups[] = $normalized;
        }

        $name = is_string($input['name'] ?? null) ? mb_substr(trim($input['name']), 0, 80) : '';

        return [
            'join' => $join,
            'groups' => $groups,
            'name' => $name,
            'enabled' => (bool) ($input['enabled'] ?? true),
        ];
    }

    /**
     * @return array{join: string, rules: list<array{type: string, operator: string, value: string|int|null}>}|null
     */
    private static function normalizeGroup(mixed $group): ?array
    {
        if (! is_array($group)) {
            return null;
        }

        $join = $group['join'] ?? 'and';

        if (! is_string($join) || ! in_array($join, self::JOINS, true)) {
            return null;
        }

        $rulesInput = $group['rules'] ?? [];

        if (! is_array($rulesInput) || $rulesInput === [] || count($rulesInput) > 10) {
            return null;
        }

        $rules = [];

        foreach ($rulesInput as $rule) {
            $normalized = self::normalizeRule($rule);

            if ($normalized === null) {
                return null;
            }

            $rules[] = $normalized;
        }

        return ['join' => $join, 'rules' => $rules];
    }

    /**
     * @return array{type: string, operator: string, value: string|int|null}|null
     */
    private static function normalizeRule(mixed $rule): ?array
    {
        if (! is_array($rule) || ! is_string($rule['type'] ?? null) || ! is_string($rule['operator'] ?? null)) {
            return null;
        }

        $type = $rule['type'];
        $operator = $rule['operator'];
        $allowed = self::OPERATORS[$type] ?? null;

        if ($allowed === null || ! in_array($operator, $allowed, true)) {
            return null;
        }

        if ($type === 'visit' && $operator === 'unique') {
            return ['type' => $type, 'operator' => $operator, 'value' => null];
        }

        if ($type === 'visit' && ($operator === 'visited' || $operator === 'not_visited')) {
            if (! is_numeric($rule['value'] ?? null)) {
                return null;
            }

            $days = (int) $rule['value'];

            if ($days < 1 || $days > 365) {
                return null;
            }

            return ['type' => $type, 'operator' => $operator, 'value' => $days];
        }

        if ($type === 'devices') {
            $value = $rule['value'] ?? null;

            if (! is_string($value) || ! in_array($value, ['mobile', 'desktop'], true)) {
                return null;
            }

            return ['type' => $type, 'operator' => $operator, 'value' => $value];
        }

        $value = $rule['value'] ?? null;

        if (! is_string($value)) {
            return null;
        }

        $value = trim($value);

        if (strlen($value) > 200) {
            return null;
        }

        if ($value === '') {
            return ['type' => $type, 'operator' => $operator, 'value' => ''];
        }

        if ($operator === 'regex') {
            $pattern = '#'.str_replace('#', '\#', $value).'#u';

            if (@preg_match($pattern, '') === false) {
                return null;
            }
        }

        return ['type' => $type, 'operator' => $operator, 'value' => $value];
    }
}
