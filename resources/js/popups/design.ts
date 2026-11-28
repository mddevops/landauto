/**
 * Дизайн элементов формы попапа: поля ввода, тексты, кнопка, согласие.
 * Структура повторяет настройки элементов в редакторе формы Calltouch.
 */

export type Tone = { c: string; o: number };
export type Align3 = 'left' | 'center' | 'right';

export type TimerVariant = 'text' | 'plate' | 'classic' | 'modern';
export type TimerCorner =
    | 'top_left'
    | 'top_right'
    | 'bottom_right'
    | 'bottom_left';

export const tone = (c: string, o = 100): Tone => ({ c, o });

export const FIELD_KEYS = [
    'name',
    'phone',
    'email',
    'comment',
    'department',
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

/** Регулируемые блоки в порядке по умолчанию (логотип и далее сверху вниз). */
export const ORDER_KEYS = [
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
] as const;

export const CUSTOM_LIMIT = 6;
export const CONSENT_LIMIT = 3;

export type FieldDesign = {
    variant: 'standard' | 'combined';
    required: boolean;
    custom_colors: boolean;
    light_theme: boolean;
    bg_normal: Tone;
    bg_hover: Tone;
    bg_focus: Tone;
    bg_error: Tone;
    border_width: number;
    border_normal: Tone;
    border_hover: Tone;
    border_focus: Tone;
    border_error: Tone;
    border_double: boolean;
    label_on: boolean;
    label_text: string;
    label_size: number;
    label_line: number;
    label_gap: number;
    label_align_value: boolean;
    label_color: Tone;
    label_error: Tone;
    placeholder: string;
    value_size: number;
    value_pad_x: number;
    value_height: number;
    value_pad_y: number;
    value_gap: number;
    placeholder_color: Tone;
    value_color: Tone;
    value_error: Tone;
    margin_left: number;
    margin_right: number;
    margin_top: number;
    margin_bottom: number;
    orient: 'down' | 'up';
    options: string;
};

export type TextDesign = {
    text: string;
    size: number;
    line: number;
    line_auto: boolean;
    color: string;
    link_color: string;
    align: Align3;
    margin_left: number;
    margin_right: number;
    margin_top: number;
    margin_bottom: number;
};

export type CustomKind = 'input' | 'select' | 'text';

export type CustomBlock = {
    id: string;
    kind: CustomKind;
    enabled: boolean;
    field: FieldDesign;
    text: TextDesign;
};

export type ConsentItem = { text: string; checkbox: boolean };

export const CUSTOM_LABELS: Record<CustomKind, string> = {
    input: 'Поле ввода',
    select: 'Выпадающий список',
    text: 'Текстовый блок',
};

export const BUTTON_ICONS = [
    'phone_1',
    'phone_2',
    'phone_3',
    'phone_4',
    'phone_5',
    'phone_6',
    'phone_7',
    'phone_8',
    'phone_9',
] as const;

export type ButtonIcon = 'none' | 'upload' | (typeof BUTTON_ICONS)[number];
export type ButtonHover = 'grow' | 'fade' | 'shadow' | 'custom' | 'none';

type Margins<P extends string> = {
    [K in `${P}_margin_${'left' | 'right' | 'top' | 'bottom'}`]: number;
};

export type ElementDesign = Margins<
    'title' | 'subtitle' | 'call_time' | 'button' | 'consent' | 'copyright'
> & {
    title_line: number;
    title_line_auto: boolean;
    title_link_color: string;
    subtitle_line: number;
    subtitle_line_auto: boolean;
    subtitle_color: string;
    subtitle_align: Align3;
    subtitle_link_color: string;
    call_time_orient: 'down' | 'up';
    button_width_auto: boolean;
    button_width: number;
    button_hover: ButtonHover;
    button_color_opacity: number;
    button_gradient: boolean;
    button_color_2: string;
    button_color_2_opacity: number;
    button_angle: number;
    button_hover_color: string;
    button_hover_opacity: number;
    button_hover_color_2: string;
    button_hover_color_2_opacity: number;
    button_hover_angle: number;
    button_border_color: string;
    button_border_opacity: number;
    button_border_hover_color: string;
    button_border_hover_opacity: number;
    button_border_width: number;
    button_border_hover_width: number;
    button_icon: ButtonIcon;
    button_icon_file: string | null;
    button_icon_size: number;
    button_icon_gap: number;
    button_icon_color: string;
    button_font_size: number;
    button_text_color: string;
    button_align: Align3;
    consent_items: ConsentItem[];
    consent_custom_colors: boolean;
    consent_size: number;
    consent_line: number;
    consent_line_auto: boolean;
    consent_text_color: Tone;
    consent_error_color: Tone;
    consent_link_color: Tone;
    consent_link_hover_color: Tone;
    consent_box_auto: boolean;
    consent_box_size: number;
    consent_box_color: Tone;
    consent_box_border: Tone;
    consent_box_error: Tone;
    consent_align: Align3;
    copyright_inherit: boolean;
    copyright_color: string;
    copyright_align: Align3;
    timer_variant: TimerVariant;
    timer_hours: boolean;
    timer_minutes: boolean;
    timer_seconds: boolean;
    timer_zero: boolean;
    timer_start_date: string;
    timer_start_time: string;
    timer_end_date: string;
    timer_end_time: string;
    timer_extend: boolean;
    timer_gradient: boolean;
    timer_color_from: Tone;
    timer_color_to: Tone;
    timer_angle: number;
    timer_text: string;
    timer_text_color: Tone;
    timer_corner: TimerCorner;
    timer_x: number;
    timer_y: number;
    timer_place: 'top' | 'bottom';
    timer_align: Align3;
    fields: Record<FieldKey, FieldDesign>;
    custom: CustomBlock[];
    order: string[];
};

export const FIELD_LABELS: Record<FieldKey, string> = {
    name: 'Имя',
    phone: 'Телефон',
    email: 'E-mail',
    comment: 'Комментарий',
    department: 'Выбор отдела',
};

const FIELD_TITLES: Record<FieldKey, string> = {
    name: 'Ваше имя',
    phone: 'Ваш номер телефона',
    email: 'Ваш e-mail',
    comment: 'Ваш комментарий',
    department: 'С кем соединить?',
};

export const defaultField = (
    kind: FieldKey | 'input' | 'select' = 'input',
): FieldDesign => {
    const department = kind === 'department' || kind === 'select';

    return {
        variant: 'standard',
        required: kind === 'phone',
        custom_colors: true,
        light_theme: true,
        bg_normal: tone('#FFFFFF'),
        bg_hover: tone('#FFFFFF'),
        bg_focus: tone('#FFFFFF'),
        bg_error: tone('#FDF2F2'),
        border_width: 1,
        border_normal: tone('#8F9496'),
        border_hover: tone('#8F9496'),
        border_focus: tone('#8F9496'),
        border_error: tone('#CB2424'),
        border_double: false,
        label_on: true,
        label_text:
            kind === 'input'
                ? 'Новое поле'
                : kind === 'select'
                  ? 'Выберите значение'
                  : FIELD_TITLES[kind],
        label_size: 12,
        label_line: 12,
        label_gap: 4,
        label_align_value: true,
        label_color: tone('#1F282C', 70),
        label_error: tone('#CB2424', 50),
        placeholder: '',
        value_size: department ? 14 : 18,
        value_pad_x: 7,
        value_height: 36,
        value_pad_y: 8,
        value_gap: 4,
        placeholder_color: tone('#1F282C'),
        value_color: tone('#1F282C'),
        value_error: tone('#CB2424'),
        margin_left: 0,
        margin_right: kind === 'department' ? 192 : 0,
        margin_top: 0,
        margin_bottom: department ? 7 : 12,
        orient: 'down',
        options: department ? 'Отдел продаж\nСервис\nБухгалтерия' : '',
    };
};

export const defaultTextDesign = (): TextDesign => ({
    text: 'Новый текстовый блок',
    size: 12,
    line: 18,
    line_auto: false,
    color: '#1F282C',
    link_color: '#28ADCB',
    align: 'left',
    margin_left: 0,
    margin_right: 0,
    margin_top: 0,
    margin_bottom: 8,
});

export const defaultConsent = (): ConsentItem => ({
    text: 'Вы даете согласие на <обработку персональных данных|/privacy>.',
    checkbox: false,
});

export const defaultElementDesign = (): ElementDesign => ({
    title_line: 26,
    title_line_auto: false,
    title_link_color: '#28ADCB',
    title_margin_left: 0,
    title_margin_right: 0,
    title_margin_top: 8,
    title_margin_bottom: 4,
    subtitle_line: 18,
    subtitle_line_auto: false,
    subtitle_color: '#1F282C',
    subtitle_align: 'left',
    subtitle_link_color: '#28ADCB',
    subtitle_margin_left: 0,
    subtitle_margin_right: 100,
    subtitle_margin_top: 0,
    subtitle_margin_bottom: 8,
    call_time_orient: 'down',
    call_time_margin_left: 0,
    call_time_margin_right: 0,
    call_time_margin_top: 11,
    call_time_margin_bottom: 15,
    button_width_auto: true,
    button_width: 143,
    button_hover: 'grow',
    button_color_opacity: 100,
    button_gradient: false,
    button_color_2: '#186677',
    button_color_2_opacity: 100,
    button_angle: 180,
    button_hover_color: '#3DAFCC',
    button_hover_opacity: 100,
    button_hover_color_2: '#226E81',
    button_hover_color_2_opacity: 100,
    button_hover_angle: 180,
    button_border_color: '#2658A6',
    button_border_opacity: 100,
    button_border_hover_color: '#2658A6',
    button_border_hover_opacity: 100,
    button_border_width: 0,
    button_border_hover_width: 2,
    button_icon: 'phone_1',
    button_icon_file: null,
    button_icon_size: 24,
    button_icon_gap: 8,
    button_icon_color: '#FFFFFF',
    button_font_size: 14,
    button_text_color: '#FFFFFF',
    button_align: 'center',
    button_margin_left: 0,
    button_margin_right: 0,
    button_margin_top: 4,
    button_margin_bottom: 14,
    consent_items: [defaultConsent()],
    consent_custom_colors: true,
    consent_size: 8,
    consent_line: 8,
    consent_line_auto: true,
    consent_text_color: tone('#1F282C'),
    consent_error_color: tone('#CB2424'),
    consent_link_color: tone('#28ADCB'),
    consent_link_hover_color: tone('#28ADCB'),
    consent_box_auto: true,
    consent_box_size: 12,
    consent_box_color: tone('#28ADCB'),
    consent_box_border: tone('#28ADCB'),
    consent_box_error: tone('#CB2424'),
    consent_align: 'left',
    consent_margin_left: 0,
    consent_margin_right: 0,
    consent_margin_top: 0,
    consent_margin_bottom: 0,
    copyright_inherit: true,
    copyright_color: '#1F282C',
    copyright_align: 'left',
    copyright_margin_left: 0,
    copyright_margin_right: 0,
    copyright_margin_top: 4,
    copyright_margin_bottom: 0,
    timer_variant: 'classic',
    timer_hours: true,
    timer_minutes: true,
    timer_seconds: true,
    timer_zero: true,
    timer_start_date: '',
    timer_start_time: '',
    timer_end_date: '',
    timer_end_time: '',
    timer_extend: false,
    timer_gradient: true,
    timer_color_from: tone('#C76EEC'),
    timer_color_to: tone('#C76EEC'),
    timer_angle: 240,
    timer_text: 'До окончания акции',
    timer_text_color: tone('#FFFFFF'),
    timer_corner: 'bottom_left',
    timer_x: 24,
    timer_y: 24,
    timer_place: 'bottom',
    timer_align: 'center',
    fields: {
        name: defaultField('name'),
        phone: defaultField('phone'),
        email: defaultField('email'),
        comment: defaultField('comment'),
        department: defaultField('department'),
    },
    custom: [],
    order: [...ORDER_KEYS],
});

/** Порядок блоков: известные ключи и id своих блоков без повторов, недостающие — в конец. */
export function completeOrder(order: unknown, custom: CustomBlock[]): string[] {
    const known = new Set<string>([
        ...ORDER_KEYS,
        ...custom.map((block) => block.id),
    ]);
    const result: string[] = [];

    for (const key of Array.isArray(order) ? order : []) {
        if (
            typeof key === 'string' &&
            known.has(key) &&
            !result.includes(key)
        ) {
            result.push(key);
        }
    }

    for (const key of known) {
        if (!result.includes(key)) {
            result.push(key);
        }
    }

    return result;
}

/** Сливает сохранённые настройки дизайна с значениями по умолчанию. */
export function completeElementDesign(
    raw: Partial<ElementDesign> | undefined,
): ElementDesign {
    const base = defaultElementDesign();
    const merged = { ...base, ...raw } as ElementDesign;
    const fields = { ...base.fields };

    for (const key of FIELD_KEYS) {
        fields[key] = { ...base.fields[key], ...raw?.fields?.[key] };
    }

    const custom = (Array.isArray(raw?.custom) ? raw.custom : []).map(
        (block) => ({
            ...block,
            enabled: block.enabled !== false,
            field: {
                ...defaultField(block.kind === 'select' ? 'select' : 'input'),
                ...block.field,
            },
            text: { ...defaultTextDesign(), ...block.text },
        }),
    );

    merged.fields = fields;
    merged.custom = custom;
    merged.order = completeOrder(raw?.order, custom);
    merged.consent_items =
        Array.isArray(raw?.consent_items) && raw.consent_items.length > 0
            ? raw.consent_items
            : base.consent_items;

    return merged;
}

export const withAlpha = (value: Tone): string => {
    const alpha = Math.round((Math.min(100, Math.max(0, value.o)) / 100) * 255)
        .toString(16)
        .padStart(2, '0');

    return `${value.c}${alpha}`;
};

export type FieldState = 'normal' | 'hover' | 'focus' | 'filled' | 'error';

export type FieldPalette = {
    bg: string;
    border: string;
    label: string;
    value: string;
    placeholder: string;
};

/** Цвета поля в состоянии; при выключенных «Индивидуальных настройках» берётся светлая/тёмная палитра. */
export function fieldPalette(
    design: FieldDesign,
    state: FieldState,
): FieldPalette {
    const error = state === 'error';

    if (!design.custom_colors) {
        const ink = design.light_theme ? '#1F282C' : '#FFFFFF';
        const fill = design.light_theme ? '#FFFFFF' : '#1F282C';
        const line = design.light_theme ? '#8F9496' : '#B1B3B5';

        return {
            bg: error ? '#FDF2F2' : fill,
            border: error ? '#CB2424' : line,
            label: error ? withAlpha(design.label_error) : ink,
            value: error ? '#CB2424' : ink,
            placeholder: ink,
        };
    }

    const bg =
        state === 'hover'
            ? design.bg_hover
            : state === 'focus'
              ? design.bg_focus
              : error
                ? design.bg_error
                : design.bg_normal;
    const border =
        state === 'hover'
            ? design.border_hover
            : state === 'focus'
              ? design.border_focus
              : error
                ? design.border_error
                : design.border_normal;

    return {
        bg: withAlpha(bg),
        border: withAlpha(border),
        label: withAlpha(error ? design.label_error : design.label_color),
        value: withAlpha(error ? design.value_error : design.value_color),
        placeholder: withAlpha(design.placeholder_color),
    };
}

export type RichPart =
    | { kind: 'text'; value: string }
    | { kind: 'link'; value: string; href: string };

const RICH_LINK = /<([^<>|]+)\|([^<>]+)>/g;

/** Допустимы только http(s), относительные пути, tel: и mailto:. */
export const safeHref = (href: string): string | null => {
    const value = href.trim();

    return /^(https?:\/\/|\/|tel:|mailto:|#)/i.test(value) ? value : null;
};

/** Разбор разметки ссылок вида <Текст|https://site.ru>. */
export function parseRich(text: string): RichPart[] {
    const parts: RichPart[] = [];
    let cursor = 0;

    for (const match of text.matchAll(RICH_LINK)) {
        const index = match.index ?? 0;
        const href = safeHref(match[2]);

        if (index > cursor) {
            parts.push({ kind: 'text', value: text.slice(cursor, index) });
        }

        parts.push(
            href === null
                ? { kind: 'text', value: match[1] }
                : { kind: 'link', value: match[1], href },
        );
        cursor = index + match[0].length;
    }

    if (cursor < text.length) {
        parts.push({ kind: 'text', value: text.slice(cursor) });
    }

    return parts;
}

export const LINK_TEMPLATE = '<Текст вашей ссылки|https://site.ru> ';

export const lineHeight = (size: number, line: number, auto: boolean) =>
    auto ? Math.round(size * 1.25) : line;
