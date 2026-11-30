import { defaultElementDesign } from '@/popups/design';
import type { ElementDesign } from '@/popups/design';

export const AUTO_DELAY_SECONDS = 8;

export const CONDITION_TYPES = [
    'pages',
    'devices',
    'visit',
    'goals',
    'geo',
    'channel',
    'source',
    'campaign',
] as const;

export type ConditionType = (typeof CONDITION_TYPES)[number];

export const OPERATORS: Record<ConditionType, readonly string[]> = {
    pages: ['contains', 'not_contains', 'equals', 'not_equals', 'regex'],
    devices: ['equals', 'not_equals'],
    visit: ['not_visited', 'visited', 'unique'],
    goals: ['equals', 'not_equals'],
    geo: ['equals', 'not_equals'],
    channel: ['contains', 'not_contains', 'equals', 'not_equals', 'regex'],
    source: ['contains', 'not_contains', 'equals', 'not_equals', 'regex'],
    campaign: ['contains', 'not_contains', 'equals', 'not_equals', 'regex'],
};

export const TYPE_LABELS: Record<ConditionType, string> = {
    pages: 'Страницы',
    devices: 'Устройства',
    visit: 'Посещение сайта',
    goals: 'Цели',
    geo: 'Геотаргетинг',
    channel: 'Канал',
    source: 'Источник',
    campaign: 'Кампания',
};

export const OPERATOR_LABELS: Record<string, string> = {
    contains: 'Содержит',
    not_contains: 'Не содержит',
    equals: 'Равно',
    not_equals: 'Не равно',
    regex: 'Регулярное выражение',
    not_visited: 'Не был на сайте',
    visited: 'Был на сайте',
    unique: 'Уникальный пользователь',
};

export type ConditionRule = {
    type: ConditionType;
    operator: string;
    value: string | number | null;
};

export type ConditionGroup = {
    join: 'and' | 'or';
    rules: ConditionRule[];
};

export const CANVAS_BLOCKS = [
    'logo',
    'title',
    'subtitle',
    'name',
    'phone',
    'email',
    'comment',
    'call_time',
    'department',
    'button',
    'consent',
    'copyright',
    'image',
    'close',
    'ad_label',
    'promo_timer',
    'backdrop',
    'media',
] as const;

export const CONFIRM_BLOCKS = [
    'icon',
    'timer',
    'title',
    'subtitle',
    'logo',
    'button',
    'copyright',
    'media',
    'background',
    'close',
] as const;

/** Иконки подтверждения: контурный и залитый вариант каждого образа. */
export const CONFIRM_ICONS = [
    'circle_line',
    'circle_fill',
    'phone_line',
    'phone_fill',
    'envelope_line',
    'envelope_fill',
    'message_line',
    'message_fill',
    'check_line',
    'check_fill',
    'badge_line',
    'badge_fill',
] as const;

export type ConfirmIcon = (typeof CONFIRM_ICONS)[number] | 'upload';
export type ConfirmKind = 'notice' | 'replace';
export type ConfirmPlace =
    | 'left'
    | 'center'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right'
    | 'top'
    | 'bottom';

export type CanvasBlock = (typeof CANVAS_BLOCKS)[number];
export type ConfirmBlock = (typeof CONFIRM_BLOCKS)[number];
export type ShowScenario =
    | 'auto'
    | 'off'
    | 'once_session'
    | 'periodic'
    | 'custom';
export type FormPosition =
    | 'left'
    | 'center'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right';

type BaseAppearance = {
    height: number;
    height_auto: boolean;
    gradient: boolean;
    color_from: string;
    opacity_from: number;
    color_to: string;
    opacity_to: number;
    angle: number;
    border_color: string;
    border_opacity: number;
    border_width: number;
    pad_left: number;
    pad_right: number;
    pad_top: number;
    pad_bottom: number;
    theme: 'light' | 'dark';
    confirm_width: number;
    confirm_height: number;
    confirm_height_auto: boolean;
    confirm_radius: number;
    confirm_element_radius: number;
    button_label: string;
    button_color: string;
    button_height: number;
    title_size: number;
    title_color: string;
    title_align: 'left' | 'center' | 'right';
    subtitle_size: number;
    illustration_kind: IllustrationKind;
    illustration_width: number;
    illustration_height: number;
    illustration_opacity: number;
    illustration_corner: Corner;
    illustration_x: number;
    illustration_y: number;
    backdrop_shape: 'circle' | 'image';
    backdrop_width: number;
    backdrop_height: number;
    backdrop_gradient: boolean;
    backdrop_from: string;
    backdrop_from_opacity: number;
    backdrop_to: string;
    backdrop_to_opacity: number;
    backdrop_angle: number;
    backdrop_corner: Corner;
    backdrop_x: number;
    backdrop_y: number;
    /** Размытие заднего плана, px (0–50). */
    backdrop_blur: number;
    call_time_variant: 'bullets' | 'row';
    call_time_size: number;
    call_time_line: number;
    call_time_color: string;
    call_time_bullet_color: string;
    call_time_link_color: string;
    call_time_align: 'left' | 'center' | 'right';
    logo_media: string | null;
    logo_opacity: number;
    logo_align: 'left' | 'center' | 'right';
    logo_margin_left: number;
    logo_margin_right: number;
    logo_margin_top: number;
    logo_margin_bottom: number;
    media_file: string | null;
    media_position: 'left' | 'right';
    media_opacity: number;
    media_width: number;
    media_height: number;
    media_align_x: 'left' | 'center' | 'right';
    media_align_y: 'top' | 'center' | 'bottom';
    illustration_file: string | null;
    backdrop_file: string | null;
    background_file: string | null;
    close_variant: 'filled' | 'plain' | 'image';
    close_file: string | null;
    close_size: number;
    close_radius: number;
    close_color: string;
    close_color_opacity: number;
    close_hover_color: string;
    close_hover_opacity: number;
    close_bg_color: string;
    close_bg_opacity: number;
    close_bg_hover_color: string;
    close_bg_hover_opacity: number;
    close_x: number;
    close_y: number;
    ad_text: string;
    // Подтверждение заявки: у каждого вида и устройства своя копия настроек.
    confirm_on: Record<ConfirmBlock, boolean>;
    confirm_close_scenario: 'auto' | 'manual';
    confirm_close_after: number;
    confirm_place: ConfirmPlace;
    confirm_title: string;
    confirm_subtitle: string;
    icon_style: ConfirmIcon;
    icon_file: string | null;
    icon_color: string;
    icon_opacity: number;
    icon_width: number;
    icon_height: number;
    icon_margin_top: number;
    icon_margin_bottom: number;
    ctimer_seconds: number;
    ctimer_color: string;
    ctimer_opacity: number;
    ctimer_size: number;
    ctimer_font_size: number;
    button_link: string;
    button_stretch: boolean;
    button_pad_x: number;
    button_pad_y: number;
};

export type PopupAppearance = BaseAppearance & ElementDesign;

export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type IllustrationKind = 'upload' | 'manager' | 'manager_woman' | 'night';

export const defaultAppearance = (): PopupAppearance => ({
    ...defaultElementDesign(),
    height: 296,
    height_auto: true,
    gradient: false,
    color_from: '#FFFFFF',
    opacity_from: 100,
    color_to: '#28ADCB',
    opacity_to: 100,
    angle: 240,
    border_color: '#C76EEC',
    border_opacity: 0,
    border_width: 1,
    pad_left: 24,
    pad_right: 24,
    pad_top: 24,
    pad_bottom: 18,
    theme: 'light',
    confirm_width: 300,
    confirm_height: 150,
    confirm_height_auto: true,
    confirm_radius: 16,
    confirm_element_radius: 4,
    button_label: 'Жду звонка',
    button_color: '#2AA3C7',
    button_height: 44,
    title_size: 24,
    title_color: '#1F282C',
    title_align: 'left',
    subtitle_size: 14,
    illustration_kind: 'manager',
    illustration_width: 107,
    illustration_height: 230,
    illustration_opacity: 100,
    illustration_corner: 'bottom-right',
    illustration_x: 28,
    illustration_y: 0,
    backdrop_shape: 'circle',
    backdrop_width: 419,
    backdrop_height: 419,
    backdrop_gradient: true,
    backdrop_from: '#28ADCB',
    backdrop_from_opacity: 100,
    backdrop_to: '#C76EEC',
    backdrop_to_opacity: 100,
    backdrop_angle: 240,
    backdrop_corner: 'bottom-right',
    backdrop_x: -85,
    backdrop_y: -30,
    backdrop_blur: 4,
    call_time_variant: 'bullets',
    call_time_size: 12,
    call_time_line: 14,
    call_time_color: '#1F282C',
    call_time_bullet_color: '#C76EEC',
    call_time_link_color: '#28ADCB',
    call_time_align: 'left',
    logo_media: null,
    logo_opacity: 100,
    logo_align: 'left',
    logo_margin_left: 0,
    logo_margin_right: 0,
    logo_margin_top: 0,
    logo_margin_bottom: 5,
    media_file: null,
    media_position: 'left',
    media_opacity: 100,
    media_width: 381,
    media_height: 381,
    media_align_x: 'center',
    media_align_y: 'center',
    illustration_file: null,
    backdrop_file: null,
    background_file: null,
    close_variant: 'plain',
    close_file: null,
    close_size: 16,
    close_radius: 8,
    close_color: '#CABCAA',
    close_color_opacity: 100,
    close_hover_color: '#2D2C2C',
    close_hover_opacity: 100,
    close_bg_color: '#CABCAA',
    close_bg_opacity: 20,
    close_bg_hover_color: '#2D2C2C',
    close_bg_hover_opacity: 20,
    close_x: 12,
    close_y: 12,
    ad_text: '',
    confirm_on: confirmBlocks('notice'),
    confirm_close_scenario: 'auto',
    confirm_close_after: 5,
    confirm_place: 'bottom-right',
    confirm_title: 'Заявка принята',
    confirm_subtitle: 'Мы скоро вам перезвоним с номера {Телефон}',
    icon_style: 'phone_fill',
    icon_file: null,
    icon_color: '#FFFFFF',
    icon_opacity: 80,
    icon_width: 50,
    icon_height: 50,
    icon_margin_top: 0,
    icon_margin_bottom: 0,
    ctimer_seconds: 25,
    ctimer_color: '#FFFFFF',
    ctimer_opacity: 80,
    ctimer_size: 50,
    ctimer_font_size: 24,
    button_link: '',
    button_stretch: true,
    button_pad_x: 24,
    button_pad_y: 13,
});

/** Включённые элементы подтверждения по умолчанию. */
function confirmBlocks(
    kind: ConfirmKind | 'mobile',
): Record<ConfirmBlock, boolean> {
    const on: ConfirmBlock[] =
        kind === 'replace'
            ? ['icon', 'title', 'subtitle', 'button', 'copyright', 'close']
            : ['icon', 'title', 'subtitle', 'close'];

    return Object.fromEntries(
        CONFIRM_BLOCKS.map((key) => [key, on.includes(key)]),
    ) as Record<ConfirmBlock, boolean>;
}

/**
 * Начальные настройки подтверждения: уведомление и «На форме» на десктопе,
 * отдельный вариант для телефона (как в редакторе Calltouch).
 */
export const defaultConfirmDesign = (
    kind: ConfirmKind | 'mobile',
): PopupAppearance => {
    const mobile = kind === 'mobile';
    const notice = kind === 'notice';
    const base = defaultAppearance();

    return {
        ...base,
        gradient: true,
        color_from: '#C76EEC',
        color_to: '#28ADCB',
        angle: 240,
        border_opacity: 0,
        confirm_on: confirmBlocks(kind),
        confirm_width: 300,
        confirm_height: 150,
        confirm_height_auto: true,
        confirm_radius: mobile ? 0 : 16,
        confirm_element_radius: 10,
        confirm_place: mobile ? 'bottom' : 'bottom-right',
        pad_left: mobile ? 24 : 20,
        pad_right: mobile ? 24 : 20,
        pad_top: mobile ? 24 : notice ? 16 : 24,
        pad_bottom: mobile ? 24 : notice ? 16 : 20,
        title_color: '#FFFFFF',
        title_size: 18,
        title_line: 24,
        title_line_auto: false,
        title_align: notice ? 'left' : 'center',
        title_margin_top: 0,
        title_margin_bottom: 0,
        title_margin_left: 0,
        title_margin_right: 0,
        subtitle_color: '#FFFFFF',
        subtitle_size: 14,
        subtitle_line: 18,
        subtitle_line_auto: false,
        subtitle_align: notice ? 'left' : 'center',
        subtitle_margin_top: 0,
        subtitle_margin_bottom: notice ? 0 : 12,
        subtitle_margin_left: 0,
        subtitle_margin_right: 0,
        icon_width: mobile ? 80 : 50,
        icon_height: mobile ? 80 : 50,
        icon_margin_bottom: notice ? 0 : 8,
        button_color: '#1E66B3',
        button_height: 44,
        button_font_size: mobile ? 20 : 16,
        button_hover: mobile ? 'none' : 'grow',
        button_icon: mobile ? 'none' : 'phone_1',
        button_icon_size: 20,
        button_border_color: '#FFFFFF',
        button_margin_top: 0,
        button_margin_bottom: mobile ? 16 : 12,
        button_margin_left: 0,
        button_margin_right: 0,
        copyright_inherit: false,
        copyright_color: '#FFFFFF',
        copyright_align: 'center',
        copyright_margin_top: 0,
        consent_size: 10,
        consent_line_auto: true,
        logo_align: 'center',
        close_variant: mobile ? 'plain' : 'filled',
        close_size: mobile ? 24 : 26,
        close_radius: 16,
        close_color: '#FFFFFF',
        close_color_opacity: 80,
        close_hover_color: '#FFFFFF',
        close_hover_opacity: 80,
        close_bg_color: '#C76EEC',
        close_bg_opacity: 80,
        close_bg_hover_color: '#C76EEC',
        close_bg_hover_opacity: 80,
        close_x: mobile ? 12 : 0,
        close_y: mobile ? 12 : -40,
    };
};

/** Автозакрытие подтверждения: при включённом таймере время берётся из него. */
export function confirmClose(design: PopupAppearance): {
    auto: boolean;
    seconds: number;
} {
    const timer = design.confirm_on.timer;

    return {
        auto: timer || design.confirm_close_scenario === 'auto',
        seconds: timer ? design.ctimer_seconds : design.confirm_close_after,
    };
}

export type PopupCanvas = {
    desktop_scenario: ShowScenario;
    mobile_scenario: ShowScenario;
    preset: string;
    desktop_blocks: Record<CanvasBlock, boolean>;
    mobile_blocks: Record<CanvasBlock, boolean>;
    confirmation_kind: ConfirmKind;
    confirm: Record<ConfirmKind | 'mobile', PopupAppearance>;
    width: number;
    radius: number;
    element_radius: number;
    position: FormPosition;
    appearance: PopupAppearance;
    appearance_mobile: PopupAppearance;
};

const allOn = <T extends string>(keys: readonly T[]): Record<T, boolean> =>
    Object.fromEntries(keys.map((key) => [key, true])) as Record<T, boolean>;

/** Блоки формы, выключенные у нового попапа. */
const OFF_BY_DEFAULT = {
    media: false,
    backdrop: false,
    copyright: false,
} as const;

/**
 * Копирайт «Сделано в Landflow» определяет тариф, а не настройка попапа:
 * без права `remove_branding` он всегда на форме, с правом — его нет.
 */
export const withBranding = (
    blocks: Record<CanvasBlock, boolean>,
    branding: boolean,
): Record<CanvasBlock, boolean> => ({ ...blocks, copyright: branding });

export const defaultCanvas = (): PopupCanvas => ({
    desktop_scenario: 'auto',
    mobile_scenario: 'off',
    preset: '',
    desktop_blocks: { ...allOn(CANVAS_BLOCKS), ...OFF_BY_DEFAULT },
    mobile_blocks: { ...allOn(CANVAS_BLOCKS), ...OFF_BY_DEFAULT },
    confirmation_kind: 'notice',
    confirm: {
        notice: defaultConfirmDesign('notice'),
        replace: defaultConfirmDesign('replace'),
        mobile: defaultConfirmDesign('mobile'),
    },
    width: 300,
    radius: 16,
    element_radius: 10,
    position: 'bottom-right',
    appearance: defaultAppearance(),
    appearance_mobile: defaultAppearance(),
});

/** Starting point for a new popup, matching the widget reference screens. */
export const screenshotCanvas = (): PopupCanvas => {
    const appearance = {
        ...defaultAppearance(),
        button_color: '#28ADCB',
        button_height: 36,
        title_size: 22,
        subtitle_size: 12,
    };

    return {
        ...defaultCanvas(),
        width: 478,
        radius: 0,
        element_radius: 0,
        position: 'center',
        appearance,
        appearance_mobile: { ...appearance },
        desktop_blocks: {
            ...allOn(CANVAS_BLOCKS),
            logo: false,
            name: false,
            email: false,
            comment: false,
            department: false,
            ad_label: false,
            promo_timer: false,
            ...OFF_BY_DEFAULT,
        },
        mobile_blocks: {
            ...allOn(CANVAS_BLOCKS),
            logo: false,
            subtitle: false,
            name: false,
            email: false,
            comment: false,
            department: false,
            image: false,
            ad_label: false,
            promo_timer: false,
            ...OFF_BY_DEFAULT,
        },
    };
};

export type PopupLaunch = {
    auto_show: 'off' | 'auto' | 'once_session' | 'periodic' | 'custom';
    delay_seconds: number;
    period_seconds: number;
    shows: { delay_seconds: number }[];
    confirmation: 'replace' | 'notice';
    conditions: {
        join: 'and' | 'or';
        groups: ConditionGroup[];
        name: string;
        enabled: boolean;
    };
    canvas: PopupCanvas;
};

export const defaultLaunch = (): PopupLaunch => ({
    auto_show: 'off',
    delay_seconds: AUTO_DELAY_SECONDS,
    period_seconds: 60,
    shows: [],
    confirmation: 'replace',
    conditions: { join: 'and', groups: [], name: '', enabled: true },
    canvas: defaultCanvas(),
});

export const defaultRule = (type: ConditionType = 'pages'): ConditionRule => {
    if (type === 'visit') {
        return { type, operator: 'visited', value: 3 };
    }

    if (type === 'devices') {
        return { type, operator: 'equals', value: 'mobile' };
    }

    const operator = OPERATORS[type].includes('equals')
        ? 'equals'
        : OPERATORS[type][0];

    return { type, operator, value: '' };
};

const visitorKey = (siteId: string) => `lf.visitor.${siteId}`;
const firstVisitKey = (siteId: string) => `lf.first-visit.${siteId}`;
const sessionKey = (popupId: string) => `lf.popup.session.${popupId}`;
const lastShownKey = (popupId: string) => `lf.popup.last.${popupId}`;

function rememberVisitor(siteId: string): {
    unique: boolean;
    firstVisit: number;
} {
    if (typeof window === 'undefined') {
        return { unique: true, firstVisit: Date.now() };
    }

    const existing = window.localStorage.getItem(visitorKey(siteId));
    const unique = existing === null;

    if (unique) {
        window.localStorage.setItem(visitorKey(siteId), '1');
    }

    const stored = window.localStorage.getItem(firstVisitKey(siteId));
    const firstVisit = stored ? Number(stored) : Date.now();

    if (!stored) {
        window.localStorage.setItem(firstVisitKey(siteId), String(firstVisit));
    }

    return { unique, firstVisit };
}

function utm(name: string): string {
    if (typeof window === 'undefined') {
        return '';
    }

    return new URLSearchParams(window.location.search).get(name) ?? '';
}

function compareText(
    operator: string,
    actual: string,
    expected: string,
): boolean {
    const haystack = actual.toLowerCase();
    const needle = expected.toLowerCase();

    switch (operator) {
        case 'contains':
            return haystack.includes(needle);
        case 'not_contains':
            return !haystack.includes(needle);
        case 'equals':
            return haystack === needle;
        case 'not_equals':
            return haystack !== needle;
        case 'regex': {
            try {
                return new RegExp(expected, 'u').test(actual);
            } catch {
                return false;
            }
        }
        default:
            return false;
    }
}

function ruleMatches(
    rule: ConditionRule,
    siteId: string,
    visitor: { unique: boolean; firstVisit: number },
): boolean {
    const path =
        typeof window === 'undefined'
            ? '/'
            : `${window.location.pathname}${window.location.search}`;
    const mobile =
        typeof window !== 'undefined' &&
        window.matchMedia('(max-width: 767px)').matches;

    switch (rule.type) {
        case 'pages':
            return (
                typeof rule.value === 'string' &&
                compareText(rule.operator, path, rule.value)
            );
        case 'devices': {
            const actual = mobile ? 'mobile' : 'desktop';
            const expected = rule.value === 'desktop' ? 'desktop' : 'mobile';

            return rule.operator === 'equals'
                ? actual === expected
                : actual !== expected;
        }
        case 'visit': {
            if (rule.operator === 'unique') {
                return visitor.unique;
            }

            const days = typeof rule.value === 'number' ? rule.value : 0;
            const elapsed = Date.now() - visitor.firstVisit;
            const windowMs = days * 24 * 60 * 60 * 1000;
            const wasHere = elapsed <= windowMs && !visitor.unique;

            return rule.operator === 'visited' ? wasHere : !wasHere;
        }
        case 'goals':
        case 'geo':
            // Landflow has no geo/goals visitor data: the rule is false.
            return false;
        case 'channel':
            return (
                typeof rule.value === 'string' &&
                compareText(rule.operator, utm('utm_medium'), rule.value)
            );
        case 'source':
            return (
                typeof rule.value === 'string' &&
                compareText(rule.operator, utm('utm_source'), rule.value)
            );
        case 'campaign':
            return (
                typeof rule.value === 'string' &&
                compareText(rule.operator, utm('utm_campaign'), rule.value)
            );
        default:
            return false;
    }
}

function groupMatches(
    group: ConditionGroup,
    siteId: string,
    visitor: { unique: boolean; firstVisit: number },
): boolean {
    const results = group.rules.map((rule) =>
        ruleMatches(rule, siteId, visitor),
    );

    return group.join === 'or' ? results.some(Boolean) : results.every(Boolean);
}

export function conditionsMatch(launch: PopupLaunch, siteId: string): boolean {
    const groups = launch.conditions.groups;

    if (groups.length === 0) {
        return true;
    }

    const visitor = rememberVisitor(siteId);
    const results = groups.map((group) => groupMatches(group, siteId, visitor));

    return launch.conditions.join === 'or'
        ? results.some(Boolean)
        : results.every(Boolean);
}

export function autoShowDelays(launch: PopupLaunch): number[] {
    switch (launch.auto_show) {
        case 'off':
            return [];
        case 'auto':
            return [AUTO_DELAY_SECONDS * 1000];
        case 'once_session':
            return [launch.delay_seconds * 1000];
        case 'periodic':
            return [launch.delay_seconds * 1000];
        case 'custom':
            return launch.shows.map((show) => show.delay_seconds * 1000);
        default:
            return [];
    }
}

export function mayAutoShowNow(launch: PopupLaunch, popupId: string): boolean {
    if (typeof window === 'undefined') {
        return false;
    }

    if (launch.auto_show === 'once_session') {
        return window.sessionStorage.getItem(sessionKey(popupId)) === null;
    }

    if (launch.auto_show === 'periodic') {
        const last = Number(
            window.localStorage.getItem(lastShownKey(popupId)) ?? '0',
        );

        return Date.now() - last >= launch.period_seconds * 1000;
    }

    return true;
}

export function markAutoShown(launch: PopupLaunch, popupId: string): void {
    if (typeof window === 'undefined') {
        return;
    }

    if (launch.auto_show === 'once_session') {
        window.sessionStorage.setItem(sessionKey(popupId), '1');
    }

    window.localStorage.setItem(lastShownKey(popupId), String(Date.now()));
}

export function firstMatchingAutoPopup<
    T extends { public_id: string; name: string; launch?: PopupLaunch },
>(popups: T[], siteId: string): T | null {
    const ranked = [...popups]
        .filter((popup) => {
            const launch = popup.launch ?? defaultLaunch();

            return (
                launch.auto_show !== 'off' &&
                conditionsMatch(launch, siteId) &&
                mayAutoShowNow(launch, popup.public_id)
            );
        })
        .sort((a, b) => {
            const names = a.name.localeCompare(b.name, 'ru');

            return names !== 0 ? names : a.public_id.localeCompare(b.public_id);
        });

    return ranked[0] ?? null;
}
