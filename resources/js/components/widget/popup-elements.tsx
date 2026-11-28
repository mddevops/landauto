import {
    ChevronDown,
    Headphones,
    Headset,
    Phone,
    PhoneCall,
    PhoneForwarded,
    PhoneIncoming,
    PhoneOutgoing,
    Smartphone,
    Voicemail,
} from 'lucide-react';
import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import type { LiveConsent, LiveField } from '@/components/widget/popup-live';
import type { CSSProperties, ElementType } from 'react';
import { MediaView, usePopupMedia } from '@/components/widget/popup-media';
import { cn } from '@/lib/utils';
import { fieldPalette, lineHeight, withAlpha } from '@/popups/design';
import type { FieldDesign, FieldState } from '@/popups/design';
import type { PopupAppearance } from '@/popups/launch';
import { buttonBackground } from '@/popups/launcher';
import { RichText } from '@/popups/rich-text';

export const BUTTON_ICON_COMPONENTS: Record<string, ElementType> = {
    phone_1: Phone,
    phone_2: PhoneCall,
    phone_3: PhoneIncoming,
    phone_4: PhoneOutgoing,
    phone_5: PhoneForwarded,
    phone_6: Headset,
    phone_7: Headphones,
    phone_8: Smartphone,
    phone_9: Voicemail,
};

type MarginPrefix =
    | 'title'
    | 'subtitle'
    | 'call_time'
    | 'button'
    | 'consent'
    | 'copyright';

/** CSS `margin` блока по ключам `<prefix>_margin_*`. */
export function marginOf(appearance: PopupAppearance, prefix: MarginPrefix) {
    return `${appearance[`${prefix}_margin_top`]}px ${appearance[`${prefix}_margin_right`]}px ${appearance[`${prefix}_margin_bottom`]}px ${appearance[`${prefix}_margin_left`]}px`;
}

export const fieldMargin = (design: FieldDesign) =>
    `${design.margin_top}px ${design.margin_right}px ${design.margin_bottom}px ${design.margin_left}px`;

export const justifyOf = (align: 'left' | 'center' | 'right') =>
    align === 'center'
        ? 'center'
        : align === 'right'
          ? 'flex-end'
          : 'flex-start';

export const FIELD_STATE_LABELS: Record<FieldState, string> = {
    normal: 'Обычное',
    hover: 'Наведение',
    focus: 'Фокус',
    filled: 'Заполненное',
    error: 'Ошибка',
};

/** Поле ввода или выпадающий список по настройкам дизайна. */
export function FieldView(props: Parameters<typeof FieldBox>[0]) {
    const error = props.live?.error;

    return (
        <>
            <FieldBox {...props} />
            {error?.trim() && (
                <p
                    role="alert"
                    className="mt-1 text-[11px] leading-[14px]"
                    style={{
                        color: fieldPalette(props.design, 'error').border,
                    }}
                >
                    {error}
                </p>
            )}
        </>
    );
}

function FieldBox({
    design,
    state,
    radius,
    select = false,
    interactive = false,
    live,
}: {
    design: FieldDesign;
    state?: FieldState;
    radius: number;
    select?: boolean;
    interactive?: boolean;
    live?: LiveField;
}) {
    const [hover, setHover] = useState(false);
    const [focus, setFocus] = useState(false);
    const current: FieldState =
        state ??
        (live
            ? live.error
                ? 'error'
                : focus
                  ? 'focus'
                  : live.value
                    ? 'filled'
                    : hover
                      ? 'hover'
                      : 'normal'
            : interactive && hover
              ? 'hover'
              : 'normal');
    const palette = fieldPalette(design, current);
    const text =
        current === 'filled'
            ? select
                ? 'Отдел продаж'
                : 'Значение'
            : current === 'focus'
              ? 'Знач'
              : current === 'error'
                ? 'Значение с ошибкой'
                : design.placeholder;
    const placeholder = live
        ? !live.value
        : current === 'normal' || current === 'hover';
    const label = `${design.label_text}${design.required ? '*' : ''}`;
    const combined = design.variant === 'combined';
    const box: CSSProperties = {
        borderRadius: radius,
        background: palette.bg,
        border: `${design.border_width}px solid ${palette.border}`,
        boxShadow:
            current === 'focus' && design.border_double
                ? `inset 0 0 0 1px ${palette.border}`
                : undefined,
    };
    const valueStyle: CSSProperties = {
        fontSize: design.value_size,
        lineHeight: `${design.value_size + 4}px`,
        minHeight: design.value_size + 4,
    };
    const liveValue = live ? (
        <span className="relative flex min-w-0 flex-1 items-center">
            {live.kind === 'select' ? (
                <>
                    <span
                        className="min-w-0 flex-1 truncate"
                        style={{
                            ...valueStyle,
                            color: live.value
                                ? palette.value
                                : palette.placeholder,
                        }}
                    >
                        {live.value || design.placeholder}
                    </span>
                    <select
                        aria-label={design.label_text || design.placeholder}
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                        value={live.value}
                        onChange={(event) => live.onChange(event.target.value)}
                        onFocus={() => setFocus(true)}
                        onBlur={() => {
                            setFocus(false);
                            live.onBlur();
                        }}
                    >
                        <option value="">{design.placeholder}</option>
                        {(live.options ?? []).map((option) => (
                            <option key={option} value={option}>
                                {option}
                            </option>
                        ))}
                    </select>
                </>
            ) : (
                <>
                    {!live.value && (
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 flex items-center truncate"
                            style={{
                                ...valueStyle,
                                color: palette.placeholder,
                            }}
                        >
                            {design.placeholder}
                        </span>
                    )}
                    <input
                        aria-label={design.label_text || design.placeholder}
                        aria-invalid={live.error ? true : undefined}
                        className="w-full min-w-0 bg-transparent p-0 outline-none"
                        style={{
                            ...valueStyle,
                            color: palette.value,
                            caretColor: palette.value,
                        }}
                        type={live.kind === 'email' ? 'email' : 'text'}
                        inputMode={
                            live.kind === 'phone'
                                ? 'tel'
                                : live.kind === 'email'
                                  ? 'email'
                                  : 'text'
                        }
                        autoComplete={
                            live.kind === 'phone'
                                ? 'tel'
                                : live.kind === 'email'
                                  ? 'email'
                                  : 'off'
                        }
                        value={live.value}
                        onChange={(event) => live.onChange(event.target.value)}
                        onFocus={() => {
                            setFocus(true);

                            if (live.kind === 'phone' && !live.value) {
                                live.onChange('7');
                            }
                        }}
                        onBlur={() => {
                            setFocus(false);
                            live.onBlur();
                        }}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                                event.preventDefault();
                                live.onSubmit();
                            }
                        }}
                    />
                </>
            )}
        </span>
    ) : null;
    const value = liveValue ?? (
        <span
            className="flex min-w-0 flex-1 items-center truncate"
            style={{
                fontSize: design.value_size,
                lineHeight: `${design.value_size + 4}px`,
                color: placeholder ? palette.placeholder : palette.value,
                minHeight: design.value_size + 4,
            }}
        >
            {text}
            {current === 'focus' && (
                <span
                    aria-hidden="true"
                    className="ml-px inline-block h-[1em] w-px"
                    style={{ background: palette.value }}
                />
            )}
        </span>
    );
    const chevron = select ? (
        <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0"
            style={{ color: palette.value }}
        />
    ) : null;

    if (combined) {
        return (
            <div
                onMouseEnter={() => setHover(true)}
                onMouseLeave={() => setHover(false)}
                className="flex items-center"
                style={{
                    ...box,
                    padding: `${design.value_pad_y}px ${design.value_pad_x}px`,
                }}
            >
                <div className="min-w-0 flex-1">
                    {design.label_on && (
                        <p
                            style={{
                                fontSize: design.label_size,
                                lineHeight: `${design.label_line}px`,
                                color: palette.label,
                                marginBottom: design.value_gap,
                            }}
                        >
                            {label}
                        </p>
                    )}
                    {value}
                </div>
                {chevron}
            </div>
        );
    }

    return (
        <div
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
        >
            {design.label_on && (
                <p
                    style={{
                        fontSize: design.label_size,
                        lineHeight: `${design.label_line}px`,
                        color: palette.label,
                        marginBottom: design.label_gap,
                        paddingLeft: design.label_align_value
                            ? design.value_pad_x
                            : 0,
                    }}
                >
                    {label}
                </p>
            )}
            <div
                className="flex items-center gap-1"
                style={{
                    ...box,
                    height: design.value_height,
                    padding: `0 ${design.value_pad_x}px`,
                }}
            >
                {value}
                {chevron}
            </div>
        </div>
    );
}

/** Кнопка формы: обычное состояние или наведение. */
export function ButtonView({
    appearance,
    state = 'normal',
    radius,
    interactive = false,
    live,
    padX,
}: {
    appearance: PopupAppearance;
    state?: 'normal' | 'hover';
    radius: number;
    interactive?: boolean;
    /** Кнопка по ширине содержимого с боковыми отступами. */
    padX?: number;
    live?: { sending: boolean; onClick: () => void };
}) {
    const [hover, setHover] = useState(false);
    const hovered = state === 'hover' || ((interactive || !!live) && hover);
    const custom = hovered && appearance.button_hover === 'custom';
    const background = buttonBackground({
        gradient: appearance.button_gradient,
        color_from: custom
            ? appearance.button_hover_color
            : appearance.button_color,
        opacity_from: custom
            ? appearance.button_hover_opacity
            : appearance.button_color_opacity,
        color_to: custom
            ? appearance.button_hover_color_2
            : appearance.button_color_2,
        opacity_to: custom
            ? appearance.button_hover_color_2_opacity
            : appearance.button_color_2_opacity,
        angle: custom ? appearance.button_hover_angle : appearance.button_angle,
        icon_color: '#FFFFFF',
        position: 'bottom-right',
        radius: 0,
        offset_x: 0,
        offset_y: 0,
    });
    const width = custom
        ? appearance.button_border_hover_width
        : appearance.button_border_width;
    const borderColor = withAlpha({
        c: custom
            ? appearance.button_border_hover_color
            : appearance.button_border_color,
        o: custom
            ? appearance.button_border_hover_opacity
            : appearance.button_border_opacity,
    });
    const uploaded = usePopupMedia(appearance.button_icon_file);
    const Icon = BUTTON_ICON_COMPONENTS[appearance.button_icon];
    const icon =
        appearance.button_icon === 'none' ? null : appearance.button_icon ===
          'upload' ? (
            uploaded ? (
                <span
                    className="inline-flex"
                    style={{
                        width: appearance.button_icon_size,
                        height: appearance.button_icon_size,
                    }}
                >
                    <MediaView
                        file={uploaded}
                        fit="contain"
                        className="size-full"
                    />
                </span>
            ) : null
        ) : Icon ? (
            <Icon
                aria-hidden="true"
                fill="currentColor"
                style={{
                    width: appearance.button_icon_size,
                    height: appearance.button_icon_size,
                    color: appearance.button_icon_color,
                }}
            />
        ) : null;

    const Tag: ElementType = live ? 'button' : 'span';

    return (
        <Tag
            {...(live
                ? {
                      type: 'button',
                      disabled: live.sending,
                      onClick: live.onClick,
                  }
                : {})}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            className={cn(
                'flex items-center justify-center transition-all duration-150',
                live && 'cursor-pointer disabled:cursor-wait',
            )}
            style={{
                width: padX === undefined ? '100%' : 'auto',
                paddingInline: padX,
                height: appearance.button_height,
                borderRadius: radius,
                background,
                border: `${width}px solid ${borderColor}`,
                color: appearance.button_text_color,
                fontSize: appearance.button_font_size,
                gap: appearance.button_icon_gap,
                transform:
                    hovered && appearance.button_hover === 'grow'
                        ? 'scale(1.04)'
                        : undefined,
                opacity:
                    hovered && appearance.button_hover === 'fade'
                        ? 0.8
                        : undefined,
                boxShadow:
                    hovered && appearance.button_hover === 'shadow'
                        ? '0 4px 12px rgba(0,0,0,.35)'
                        : undefined,
            }}
        >
            {live?.sending ? (
                <Loader2
                    aria-hidden="true"
                    className="animate-spin"
                    style={{
                        width: appearance.button_icon_size,
                        height: appearance.button_icon_size,
                    }}
                />
            ) : (
                icon
            )}
            {live?.sending ? 'Отправляем…' : appearance.button_label}
        </Tag>
    );
}

/** Блок текста с поддержкой ссылок: заголовок, подзаголовок, свой текстовый блок. */
export function TextLine({
    text,
    size,
    line,
    auto,
    color,
    linkColor,
    align,
    className,
}: {
    text: string;
    size: number;
    line: number;
    auto: boolean;
    color: string;
    linkColor: string;
    align: 'left' | 'center' | 'right';
    className?: string;
}) {
    return (
        <p
            className={cn('whitespace-pre-line', className)}
            style={{
                fontSize: size,
                lineHeight: `${lineHeight(size, line, auto)}px`,
                color,
                textAlign: align,
            }}
        >
            <RichText text={text} linkColor={linkColor} mock />
        </p>
    );
}

/** Согласие на обработку данных: один или несколько блоков, чекбокс по желанию. */
export function ConsentView({
    appearance,
    dark,
    live,
}: {
    appearance: PopupAppearance;
    dark: boolean;
    live?: LiveConsent;
}) {
    const custom = appearance.consent_custom_colors;
    const text = custom
        ? withAlpha(appearance.consent_text_color)
        : dark
          ? '#D4D4D4'
          : '#1F282C';
    const link = custom ? withAlpha(appearance.consent_link_color) : '#28ADCB';
    const size = appearance.consent_size;
    const box = appearance.consent_box_auto
        ? Math.max(8, Math.round(size * 1.5))
        : appearance.consent_box_size;

    return (
        <div
            className="grid gap-1"
            style={{
                textAlign: appearance.consent_align,
                justifyItems:
                    appearance.consent_align === 'center'
                        ? 'center'
                        : appearance.consent_align === 'right'
                          ? 'end'
                          : 'start',
            }}
        >
            {appearance.consent_items.map((item, index) => (
                <p
                    key={index}
                    className="flex items-start gap-1.5"
                    style={{
                        fontSize: size,
                        lineHeight: `${lineHeight(size, appearance.consent_line, appearance.consent_line_auto)}px`,
                        color: text,
                    }}
                >
                    {item.checkbox &&
                        (live ? (
                            <button
                                type="button"
                                role="checkbox"
                                aria-checked={live.checked[index]}
                                aria-label="Согласие"
                                className="mt-px inline-flex shrink-0 cursor-pointer items-center justify-center border"
                                style={{
                                    width: box,
                                    height: box,
                                    borderColor: live.error
                                        ? '#CB2424'
                                        : withAlpha(
                                              appearance.consent_box_border,
                                          ),
                                    background: withAlpha(
                                        appearance.consent_box_color,
                                    ),
                                    color: text,
                                }}
                                onClick={() => live.onToggle(index)}
                            >
                                {live.checked[index] && (
                                    <Check
                                        aria-hidden="true"
                                        strokeWidth={3}
                                        style={{
                                            width: box * 0.75,
                                            height: box * 0.75,
                                        }}
                                    />
                                )}
                            </button>
                        ) : (
                            <span
                                aria-hidden="true"
                                className="mt-px inline-block shrink-0 border"
                                style={{
                                    width: box,
                                    height: box,
                                    borderColor: withAlpha(
                                        appearance.consent_box_border,
                                    ),
                                    background: withAlpha(
                                        appearance.consent_box_color,
                                    ),
                                }}
                            />
                        ))}
                    <span>
                        <RichText
                            text={item.text}
                            linkColor={link}
                            mock={!live}
                        />
                    </span>
                </p>
            ))}
            {live?.error && (
                <p
                    role="alert"
                    className="text-[11px] leading-[14px]"
                    style={{ color: '#CB2424' }}
                >
                    {live.error}
                </p>
            )}
        </div>
    );
}

/** Плавающая карточка «Состояния»: как выглядит поле или кнопка в каждом состоянии. */
export function StatesCard({
    field,
    select = false,
    appearance,
    radius,
}: {
    field?: FieldDesign;
    select?: boolean;
    appearance: PopupAppearance;
    radius: number;
}) {
    const [open, setOpen] = useState(true);
    const states: FieldState[] = [
        'normal',
        'hover',
        'focus',
        'filled',
        'error',
    ];

    return (
        <div
            role="region"
            aria-label="Состояния элемента"
            className="pointer-events-auto w-64 bg-white p-3 shadow-lg"
        >
            <button
                type="button"
                aria-expanded={open}
                className="flex w-full items-center justify-between text-left text-sm font-semibold text-[#1F282C]"
                onClick={() => setOpen((value) => !value)}
            >
                Состояния
                <ChevronDown
                    aria-hidden="true"
                    className={cn(
                        'size-4 transition-transform',
                        open && 'rotate-180',
                    )}
                />
            </button>
            {open && (
                <div className="mt-3 grid gap-3">
                    {field
                        ? states.map((state) => (
                              <div key={state}>
                                  <p className="mb-1 text-right text-[11px] text-[#8F9496]">
                                      {FIELD_STATE_LABELS[state]}
                                  </p>
                                  <FieldView
                                      design={field}
                                      state={state}
                                      radius={radius}
                                      select={select}
                                  />
                              </div>
                          ))
                        : (['normal', 'hover'] as const).map((state) => (
                              <div key={state}>
                                  <p className="mb-1 text-right text-[11px] text-[#8F9496]">
                                      {FIELD_STATE_LABELS[state]}
                                  </p>
                                  <ButtonView
                                      appearance={appearance}
                                      state={state}
                                      radius={radius}
                                  />
                              </div>
                          ))}
                </div>
            )}
        </div>
    );
}
