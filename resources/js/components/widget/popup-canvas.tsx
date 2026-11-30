import { Info, X } from 'lucide-react';
import type { LiveCallTime, LiveForm } from '@/components/widget/popup-live';
import {
    CALL_HOURS,
    CALL_MINUTES,
    DEFAULT_CALL_TIME,
} from '@/components/widget/popup-live';
import {
    TIME_SELECT_HEIGHT,
    TimeSelect,
} from '@/components/widget/popup-time-select';
import { useEffect, useRef, useState } from 'react';
import type {
    CSSProperties,
    PointerEvent as ReactPointerEvent,
    ReactNode,
} from 'react';
import { Illustration } from '@/components/widget/illustrations';
import {
    MediaPlaceholder,
    MediaView,
    usePopupMedia,
} from '@/components/widget/popup-media';
import {
    ButtonView,
    ConsentView,
    FieldView,
    TextLine,
    fieldMargin,
    justifyOf,
    marginOf,
} from '@/components/widget/popup-elements';
import {
    ConfirmGlyph,
    ConfirmTimerRing,
} from '@/components/widget/popup-confirm-parts';
import { TimerBar } from '@/components/widget/popup-timer';
import { cn } from '@/lib/utils';
import {
    fieldPalette,
    lineHeight,
    withAlpha as toneColor,
} from '@/popups/design';
import type { FieldDesign, TimerCorner } from '@/popups/design';
import { buttonBackground } from '@/popups/launcher';
import type { LauncherLook } from '@/popups/launcher';
import type {
    CanvasBlock,
    Corner,
    PopupAppearance,
    PopupCanvas,
} from '@/popups/launch';

export const RED = '#FF0000';

/** Предельная ширина попапа (форма и блок картинки вместе) по данным Calltouch. */
export const MAX_POPUP_WIDTH = 1200;
export const MEDIA_MIN = 50;

export function gradientLook(
    gradient: boolean,
    from: string,
    fromOpacity: number,
    to: string,
    toOpacity: number,
    angle: number,
): string {
    const look: LauncherLook = {
        gradient,
        color_from: from,
        opacity_from: fromOpacity,
        color_to: to,
        opacity_to: toOpacity,
        angle,
        icon_color: '#FFFFFF',
        position: 'bottom-right',
        radius: 0,
        offset_x: 0,
        offset_y: 0,
    };

    return buttonBackground(look);
}

function cornerStyle(corner: Corner | TimerCorner, x: number, y: number) {
    return {
        [corner.endsWith('left') ? 'left' : 'right']: x,
        [corner.startsWith('top') ? 'top' : 'bottom']: y,
    } as Record<string, number>;
}

const handles: { key: string; style: string; cursor?: string }[] = [
    { key: 'tl', style: 'left-0 top-0' },
    { key: 'tm', style: 'left-1/2 top-0' },
    { key: 'tr', style: 'left-full top-0' },
    { key: 'ml', style: 'left-0 top-1/2', cursor: 'ew-resize' },
    { key: 'mr', style: 'left-full top-1/2', cursor: 'ew-resize' },
    { key: 'bl', style: 'left-0 top-full' },
    { key: 'bm', style: 'left-1/2 top-full', cursor: 'ns-resize' },
    { key: 'br', style: 'left-full top-full' },
];

/** Красная рамка выделения с восемью маркерами, как на экране «Форма». */
export function SelectionFrame({
    onResize,
}: {
    onResize?: (axis: 'x' | 'y', delta: number, side: -1 | 1) => void;
}) {
    const last = useRef<{ x: number; y: number } | null>(null);

    function drag(event: ReactPointerEvent, axis: 'x' | 'y', side: -1 | 1) {
        if (!last.current || event.buttons !== 1) {
            return;
        }

        const delta =
            axis === 'x'
                ? event.clientX - last.current.x
                : event.clientY - last.current.y;
        last.current = { x: event.clientX, y: event.clientY };
        onResize?.(axis, delta, side);
    }

    return (
        <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 border"
            style={{ borderColor: RED }}
        >
            {handles.map((handle) => {
                const axis =
                    handle.key === 'ml' || handle.key === 'mr'
                        ? 'x'
                        : handle.key === 'bm'
                          ? 'y'
                          : null;
                const side: -1 | 1 = handle.key === 'ml' ? -1 : 1;

                return (
                    <span
                        key={handle.key}
                        className={cn(
                            'absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border bg-white',
                            handle.style,
                            axis && onResize
                                ? 'pointer-events-auto touch-none'
                                : '',
                        )}
                        style={{
                            borderColor: RED,
                            cursor:
                                axis && onResize ? handle.cursor : undefined,
                        }}
                        onPointerDown={(event) => {
                            if (!axis || !onResize) {
                                return;
                            }

                            event.currentTarget.setPointerCapture(
                                event.pointerId,
                            );
                            last.current = {
                                x: event.clientX,
                                y: event.clientY,
                            };
                        }}
                        onPointerMove={(event) =>
                            axis && drag(event, axis, side)
                        }
                        onPointerUp={() => {
                            last.current = null;
                        }}
                    />
                );
            })}
        </span>
    );
}

function withAlpha(hex: string, opacity: number): string {
    return `${hex}${Math.round((opacity / 100) * 255)
        .toString(16)
        .padStart(2, '0')}`;
}

function flexAlign(value: string): string {
    return value === 'left' || value === 'top'
        ? 'flex-start'
        : value === 'right' || value === 'bottom'
          ? 'flex-end'
          : 'center';
}

/** Иллюстрация формы: готовый образ или загруженный файл. */
export function IllustrationArt({
    appearance,
    className,
}: {
    appearance: PopupAppearance;
    className?: string;
}) {
    const file = usePopupMedia(appearance.illustration_file);

    if (appearance.illustration_kind !== 'upload') {
        return (
            <Illustration
                kind={appearance.illustration_kind}
                className={className}
            />
        );
    }

    return file ? (
        <MediaView file={file} className={className} fit="contain" />
    ) : (
        <MediaPlaceholder className={className} />
    );
}

function BackdropShape({
    appearance,
    style,
    onSelect,
}: {
    appearance: PopupAppearance;
    style: CSSProperties;
    /** В редакторе: клик по заднему плану открывает его настройки. */
    onSelect?: () => void;
}) {
    const file = usePopupMedia(appearance.backdrop_file);
    // В опубликованных версиях до появления настройки поля нет: тогда без размытия.
    const filter = `blur(${Math.max(0, appearance.backdrop_blur || 0)}px)`;
    const pick = onSelect
        ? {
              onClick: (event: { stopPropagation: () => void }) => {
                  event.stopPropagation();
                  onSelect();
              },
          }
        : {};

    if (appearance.backdrop_shape === 'image') {
        return (
            <span
                aria-hidden="true"
                className={cn(
                    'absolute z-0 overflow-hidden',
                    onSelect && 'cursor-pointer',
                )}
                style={{ ...style, filter }}
                {...pick}
            >
                {file ? (
                    <MediaView file={file} className="size-full" />
                ) : (
                    <MediaPlaceholder className="size-full" />
                )}
            </span>
        );
    }

    return (
        <span
            aria-hidden="true"
            className={cn(
                'absolute z-0 rounded-full',
                onSelect && 'cursor-pointer',
            )}
            {...pick}
            style={{
                ...style,
                filter,
                background: gradientLook(
                    appearance.backdrop_gradient,
                    appearance.backdrop_from,
                    appearance.backdrop_from_opacity,
                    appearance.backdrop_to,
                    appearance.backdrop_to_opacity,
                    appearance.backdrop_angle,
                ),
            }}
        />
    );
}

/** Кнопка закрытия: крестик без фона, крестик с фоном или своя картинка. */
function CloseGlyph({ appearance }: { appearance: PopupAppearance }) {
    const [hover, setHover] = useState(false);
    const file = usePopupMedia(appearance.close_file);
    const size = appearance.close_size;
    const color = hover
        ? withAlpha(
              appearance.close_hover_color,
              appearance.close_hover_opacity,
          )
        : withAlpha(appearance.close_color, appearance.close_color_opacity);

    if (appearance.close_variant === 'image') {
        return (
            <span className="block" style={{ width: size, height: size }}>
                {file ? (
                    <MediaView
                        file={file}
                        className="size-full"
                        fit="contain"
                    />
                ) : (
                    <MediaPlaceholder className="size-full" />
                )}
            </span>
        );
    }

    const filled = appearance.close_variant === 'filled';

    return (
        <span
            className="inline-flex items-center justify-center"
            style={{
                width: size,
                height: size,
                borderRadius: filled ? appearance.close_radius : 0,
                background: filled
                    ? hover
                        ? withAlpha(
                              appearance.close_bg_hover_color,
                              appearance.close_bg_hover_opacity,
                          )
                        : withAlpha(
                              appearance.close_bg_color,
                              appearance.close_bg_opacity,
                          )
                    : undefined,
                color,
            }}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
        >
            <X
                style={{
                    width: filled ? size * 0.65 : size,
                    height: filled ? size * 0.65 : size,
                }}
                aria-label="Закрыть"
            />
        </span>
    );
}

function Selectable({
    id,
    selected,
    onSelect,
    className,
    style,
    children,
    preview,
    onActivate,
}: {
    id: string;
    selected: string | null;
    onSelect: (id: string) => void;
    className?: string;
    style?: CSSProperties;
    children: ReactNode;
    preview: boolean;
    /** В предпросмотре: клик по элементу (например, кнопка закрытия). */
    onActivate?: () => void;
}) {
    return (
        <div
            style={style}
            className={cn(
                'relative z-10',
                !preview && 'cursor-pointer',
                className,
            )}
            onClick={(event) => {
                event.stopPropagation();

                if (!preview) {
                    onSelect(id);
                } else {
                    onActivate?.();
                }
            }}
        >
            {children}
            {!preview && selected === id && (
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-px z-30 border"
                    style={{ borderColor: RED }}
                >
                    {[
                        'left-0 top-0',
                        'left-full top-0',
                        'left-0 top-full',
                        'left-full top-full',
                        'left-0 top-1/2',
                        'left-full top-1/2',
                        'left-1/2 top-0',
                        'left-1/2 top-full',
                    ].map((position) => (
                        <span
                            key={position}
                            className={cn(
                                'absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border bg-white',
                                position,
                            )}
                            style={{ borderColor: RED }}
                        />
                    ))}
                </span>
            )}
        </div>
    );
}

export function FormCard({
    title,
    text,
    canvas,
    appearance,
    blocks,
    selected,
    onSelect,
    preview,
    onResize,
    onHeight,
    mobile = false,
    live,
}: {
    live?: LiveForm;
    onHeight?: (height: number) => void;
    title: string;
    text: string;
    canvas: PopupCanvas;
    appearance: PopupAppearance;
    blocks: Record<CanvasBlock, boolean>;
    selected: string | null;
    onSelect: (key: string | null) => void;
    preview: boolean;
    onResize: (axis: 'x' | 'y', delta: number, side: -1 | 1) => void;
    mobile?: boolean;
}) {
    const dark = appearance.theme === 'dark';
    const ink = dark ? '#FFFFFF' : appearance.title_color;
    const muted = dark ? '#B1B3B5' : '#8F9496';
    const hasArt = blocks.image;
    const radius = canvas.element_radius;
    const background = gradientLook(
        appearance.gradient,
        appearance.color_from,
        appearance.opacity_from,
        appearance.color_to,
        appearance.opacity_to,
        appearance.angle,
    );
    const sel = (key: string) => ({
        id: key,
        selected,
        onSelect: (id: string) => onSelect(id),
        preview,
    });

    const cardRef = useRef<HTMLElement>(null);

    useEffect(() => {
        const card = cardRef.current;

        if (!card || !onHeight) {
            return;
        }

        const report = () => onHeight(Math.round(card.offsetHeight));
        const observer = new ResizeObserver(report);

        report();
        observer.observe(card);

        return () => observer.disconnect();
    }, [onHeight]);

    const mediaFile = usePopupMedia(appearance.media_file);
    const logoFile = usePopupMedia(appearance.logo_media);
    const backgroundFile = usePopupMedia(appearance.background_file);
    const mediaWidth = Math.min(
        appearance.media_width,
        Math.max(MEDIA_MIN, MAX_POPUP_WIDTH - canvas.width),
    );
    const mediaFocus = `${appearance.media_align_x} ${appearance.media_align_y}`;
    // Фото и форма — один попап: скругляем только внешние углы целого.
    const mediaFirst = appearance.media_position === 'left';
    const r = canvas.radius;
    // На телефоне попап прижат к низу экрана: скругляем только верх.
    const [outerFirst, outerLast] = mobile
        ? [`${r}px ${r}px 0 0`, '0']
        : [`${r}px 0 0 ${r}px`, `0 ${r}px ${r}px 0`];
    const mediaRadius = mediaFirst ? outerFirst : outerLast;
    const formRadius = blocks.media
        ? mediaFirst
            ? outerLast
            : outerFirst
        : mobile
          ? outerFirst
          : `${r}px`;
    const mediaBox = blocks.media ? (
        <Selectable
            {...sel('media')}
            className={cn('shrink-0', !mobile && 'self-stretch')}
            style={{ width: mobile ? '100%' : mediaWidth }}
        >
            <div
                className="relative w-full overflow-hidden"
                style={{
                    borderRadius: mediaRadius,
                    height: mobile ? appearance.media_height : '100%',
                    opacity: appearance.media_opacity / 100,
                }}
            >
                {mediaFile ? (
                    <MediaView
                        file={mediaFile}
                        className="absolute inset-0 size-full"
                        fit="cover"
                        position={mediaFocus}
                    />
                ) : (
                    <MediaPlaceholder className="size-full" />
                )}
                {!mobile && blocks.promo_timer && mediaFile && (
                    <Selectable
                        {...sel('promo_timer')}
                        className="absolute z-20 max-w-full"
                        style={cornerStyle(
                            appearance.timer_corner,
                            appearance.timer_x,
                            appearance.timer_y,
                        )}
                    >
                        <TimerBar settings={appearance} className="w-max" />
                    </Selectable>
                )}
            </div>
        </Selectable>
    ) : null;

    const fieldMax = hasArt && !mobile ? '58%' : undefined;
    const renderField = (key: string, design: FieldDesign, select: boolean) => (
        <Selectable
            key={key}
            {...sel(key)}
            style={{ margin: fieldMargin(design), maxWidth: fieldMax }}
        >
            <FieldView
                design={design}
                radius={radius}
                select={select}
                interactive={!preview}
                live={live?.field(key, design, select)}
            />
        </Selectable>
    );
    const renderBlock = (key: string): ReactNode => {
        const custom = appearance.custom.find((block) => block.id === key);

        if (custom) {
            if (!custom.enabled) {
                return null;
            }

            return custom.kind === 'text' ? (
                <Selectable
                    key={key}
                    {...sel(key)}
                    style={{
                        margin: `${custom.text.margin_top}px ${custom.text.margin_right}px ${custom.text.margin_bottom}px ${custom.text.margin_left}px`,
                    }}
                >
                    <TextLine
                        text={custom.text.text}
                        size={custom.text.size}
                        line={custom.text.line}
                        auto={custom.text.line_auto}
                        color={dark ? '#D4D4D4' : custom.text.color}
                        linkColor={custom.text.link_color}
                        align={custom.text.align}
                    />
                </Selectable>
            ) : (
                renderField(key, custom.field, custom.kind === 'select')
            );
        }

        if (!blocks[key as CanvasBlock]) {
            return null;
        }

        switch (key) {
            case 'logo':
                return (
                    <div
                        key={key}
                        className="flex"
                        style={{
                            justifyContent: flexAlign(appearance.logo_align),
                            margin: `${appearance.logo_margin_top}px ${appearance.logo_margin_right}px ${appearance.logo_margin_bottom}px ${appearance.logo_margin_left}px`,
                        }}
                    >
                        <Selectable
                            {...sel('logo')}
                            className="w-fit max-w-full"
                            style={{ opacity: appearance.logo_opacity / 100 }}
                        >
                            {logoFile ? (
                                <MediaView
                                    file={logoFile}
                                    className="block h-auto max-h-20 w-auto max-w-full"
                                    fit="contain"
                                />
                            ) : (
                                <MediaPlaceholder className="h-20 w-40" />
                            )}
                        </Selectable>
                    </div>
                );
            case 'title':
                return (
                    <Selectable
                        key={key}
                        {...sel('title')}
                        className={blocks.close ? 'pr-6' : ''}
                        style={{ margin: marginOf(appearance, 'title') }}
                    >
                        <TextLine
                            text={title || 'Заголовок'}
                            size={appearance.title_size}
                            line={appearance.title_line}
                            auto={appearance.title_line_auto}
                            color={ink}
                            linkColor={appearance.title_link_color}
                            align={appearance.title_align}
                        />
                    </Selectable>
                );
            case 'subtitle':
                return text ? (
                    <Selectable
                        key={key}
                        {...sel('subtitle')}
                        style={{ margin: marginOf(appearance, 'subtitle') }}
                    >
                        <TextLine
                            text={text}
                            size={appearance.subtitle_size}
                            line={appearance.subtitle_line}
                            auto={appearance.subtitle_line_auto}
                            color={dark ? '#D4D4D4' : appearance.subtitle_color}
                            linkColor={appearance.subtitle_link_color}
                            align={appearance.subtitle_align}
                        />
                    </Selectable>
                ) : null;
            case 'name':
            case 'phone':
            case 'email':
            case 'comment':
            case 'department':
                return renderField(
                    key,
                    appearance.fields[key],
                    key === 'department',
                );
            case 'call_time':
                return (
                    <Selectable
                        key={key}
                        {...sel('call_time')}
                        style={{ margin: marginOf(appearance, 'call_time') }}
                    >
                        <CallTimeMock
                            appearance={appearance}
                            dark={dark}
                            live={live?.callTime}
                            design={appearance.fields.phone}
                            radius={radius}
                        />
                    </Selectable>
                );
            case 'button':
                return (
                    <div
                        key={key}
                        className="flex"
                        style={{
                            justifyContent: justifyOf(appearance.button_align),
                            margin: marginOf(appearance, 'button'),
                        }}
                    >
                        <Selectable
                            {...sel('button')}
                            className="w-full max-w-full"
                            style={{
                                width: appearance.button_width_auto
                                    ? '100%'
                                    : appearance.button_width,
                            }}
                        >
                            <ButtonView
                                appearance={appearance}
                                radius={radius}
                                interactive={!preview}
                                live={
                                    live && {
                                        sending: live.sending,
                                        onClick: live.submit,
                                    }
                                }
                            />
                        </Selectable>
                    </div>
                );
            case 'consent':
                return (
                    <Selectable
                        key={key}
                        {...sel('consent')}
                        style={{ margin: marginOf(appearance, 'consent') }}
                    >
                        <ConsentView
                            appearance={appearance}
                            dark={dark}
                            live={live?.consent}
                        />
                    </Selectable>
                );
            case 'copyright':
                return (
                    <Selectable
                        key={key}
                        {...sel('copyright')}
                        style={{ margin: marginOf(appearance, 'copyright') }}
                    >
                        <p
                            style={{
                                fontSize: appearance.consent_size,
                                lineHeight: `${lineHeight(appearance.consent_size, appearance.consent_line, appearance.consent_line_auto)}px`,
                                textAlign: appearance.copyright_align,
                                color: appearance.copyright_inherit
                                    ? toneColor(appearance.consent_link_color)
                                    : appearance.copyright_color,
                            }}
                        >
                            Сделано в Landflow
                        </p>
                    </Selectable>
                );
            default:
                return null;
        }
    };

    return (
        <div
            className={cn('flex items-center', mobile && 'flex-col')}
            style={{ width: mobile ? '100%' : undefined }}
            onClick={() => onSelect(null)}
        >
            {appearance.media_position === 'left' && mediaBox}
            {mobile &&
                blocks.promo_timer &&
                (appearance.timer_place === 'bottom' || preview) && (
                    <Selectable {...sel('promo_timer')} className="w-full">
                        <TimerBar
                            settings={appearance}
                            align={appearance.timer_align}
                        />
                    </Selectable>
                )}
            <div
                className="relative"
                style={{ width: mobile ? '100%' : canvas.width }}
            >
                {blocks.backdrop && (
                    <BackdropShape
                        appearance={appearance}
                        onSelect={
                            preview ? undefined : () => onSelect('backdrop')
                        }
                        style={{
                            width: appearance.backdrop_width,
                            height: appearance.backdrop_height,
                            ...cornerStyle(
                                appearance.backdrop_corner,
                                appearance.backdrop_x,
                                appearance.backdrop_y,
                            ),
                        }}
                    />
                )}
                {blocks.backdrop && !preview && selected === 'backdrop' && (
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute z-40 border"
                        style={{
                            borderColor: RED,
                            width: appearance.backdrop_width,
                            height: appearance.backdrop_height,
                            ...cornerStyle(
                                appearance.backdrop_corner,
                                appearance.backdrop_x,
                                appearance.backdrop_y,
                            ),
                        }}
                    />
                )}
                <article
                    ref={cardRef}
                    className="relative z-10 overflow-hidden font-[Arial,sans-serif]"
                    style={{
                        borderRadius: formRadius,
                        padding: `${appearance.pad_top}px ${appearance.pad_right}px ${appearance.pad_bottom}px ${appearance.pad_left}px`,
                        background:
                            dark && !appearance.gradient
                                ? '#1F282C'
                                : background,
                        minHeight: appearance.height_auto
                            ? undefined
                            : appearance.height,
                        border: `${appearance.border_width}px solid ${appearance.border_color}${Math.round(
                            (appearance.border_opacity / 100) * 255,
                        )
                            .toString(16)
                            .padStart(2, '0')}`,
                        color: ink,
                    }}
                >
                    {backgroundFile && (
                        <MediaView
                            file={backgroundFile}
                            className="pointer-events-none absolute inset-0 z-0 size-full"
                        />
                    )}
                    {blocks.image && (
                        <div
                            className="absolute z-0"
                            style={{
                                width: appearance.illustration_width,
                                height: appearance.illustration_height,
                                opacity: appearance.illustration_opacity / 100,
                                ...cornerStyle(
                                    appearance.illustration_corner,
                                    appearance.illustration_x,
                                    appearance.illustration_y,
                                ),
                            }}
                            onClick={(event) => {
                                event.stopPropagation();

                                if (!preview) {
                                    onSelect('image');
                                }
                            }}
                        >
                            <IllustrationArt
                                appearance={appearance}
                                className="size-full"
                            />
                            {!preview && selected === 'image' && (
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 border"
                                    style={{ borderColor: RED }}
                                />
                            )}
                        </div>
                    )}
                    {blocks.close && (
                        <Selectable
                            {...sel('close')}
                            onActivate={live?.close}
                            className="absolute z-20"
                            style={{
                                top: appearance.close_y,
                                right: appearance.close_x,
                            }}
                        >
                            <CloseGlyph appearance={appearance} />
                        </Selectable>
                    )}
                    {blocks.ad_label && (
                        <Selectable
                            {...sel('ad_label')}
                            className="absolute z-20"
                            style={{
                                top: appearance.close_y,
                                right:
                                    appearance.close_x +
                                    (blocks.close
                                        ? appearance.close_size + 8
                                        : 0),
                            }}
                        >
                            <span
                                title={
                                    appearance.ad_text ||
                                    'Здесь будет отображаться информация о рекламодателе и ИНН'
                                }
                                className="inline-flex"
                                style={{ color: muted }}
                            >
                                <Info
                                    className="size-4"
                                    aria-label="Информация о рекламодателе"
                                />
                            </span>
                        </Selectable>
                    )}
                    {appearance.order.map((key) => renderBlock(key))}
                </article>
                {!preview && selected === null && (
                    <SelectionFrame onResize={onResize} />
                )}
            </div>
            {appearance.media_position === 'right' && mediaBox}
        </div>
    );
}

/** Таймер у верхнего края экрана телефона (мобильный макет, «Расположение таймера» — сверху). */
export function ScreenTimer({
    appearance,
    selected,
    onSelect,
}: {
    appearance: PopupAppearance;
    selected: string | null;
    onSelect: (key: string | null) => void;
}) {
    return (
        <Selectable
            id="promo_timer"
            selected={selected}
            onSelect={(id) => onSelect(id)}
            preview={false}
            className="absolute inset-x-0 top-0 z-20"
        >
            <TimerBar settings={appearance} align={appearance.timer_align} />
        </Selectable>
    );
}

function CallTimeMock({
    appearance,
    dark,
    live,
    design,
    radius,
}: {
    appearance: PopupAppearance;
    dark: boolean;
    live?: LiveCallTime;
    design?: FieldDesign;
    radius?: number;
}) {
    const ink = dark ? '#FFFFFF' : appearance.call_time_color;
    const justify =
        appearance.call_time_align === 'center'
            ? 'center'
            : appearance.call_time_align === 'right'
              ? 'flex-end'
              : 'flex-start';
    const row = appearance.call_time_variant === 'row';
    const base: CSSProperties = {
        color: ink,
        fontSize: appearance.call_time_size,
        lineHeight: `${appearance.call_time_line}px`,
        justifyContent: justify,
        // Высота строки равна высоте селектов времени: попап не «прыгает».
        minHeight: TIME_SELECT_HEIGHT,
    };
    const later = live?.mode === 'later';
    const choose = (mode: 'now' | 'later') => {
        if (!live) {
            return;
        }

        if (mode === 'now') {
            live.onChange({ mode, hour: live.hour, minute: live.minute });

            return;
        }

        const start = live.hour ? live : DEFAULT_CALL_TIME;

        live.onChange({ mode, hour: start.hour, minute: start.minute });
    };
    const pickers =
        live && later && design ? (
            <div className="flex items-center gap-1.5" style={{ color: ink }}>
                {[
                    {
                        key: 'hour',
                        label: 'Час',
                        value: live.hour,
                        options: CALL_HOURS,
                    },
                    {
                        key: 'minute',
                        label: 'Минуты',
                        value: live.minute,
                        options: CALL_MINUTES,
                    },
                ].map((item, index) => (
                    <div key={item.key} className="flex items-center gap-1.5">
                        {index === 1 && (
                            <span aria-hidden="true" className="font-semibold">
                                :
                            </span>
                        )}
                        <TimeSelect
                            label={item.label}
                            value={item.value}
                            options={item.options}
                            radius={radius ?? 0}
                            fontSize={appearance.call_time_size}
                            color={ink}
                            background="transparent"
                            borderColor={fieldPalette(design, 'normal').border}
                            accent={appearance.call_time_link_color}
                            onChange={(value) =>
                                live.onChange({
                                    mode: 'later',
                                    hour:
                                        item.key === 'hour' ? value : live.hour,
                                    minute:
                                        item.key === 'minute'
                                            ? value
                                            : live.minute,
                                })
                            }
                        />
                    </div>
                ))}
            </div>
        ) : null;
    const error = live?.error ? (
        <p
            role="alert"
            className="mt-1 text-[11px] leading-[14px] text-[#CB2424]"
        >
            {live.error}
        </p>
    ) : null;

    if (row) {
        return (
            <div>
                <div
                    className="flex flex-wrap items-center gap-x-2 gap-y-2"
                    style={base}
                >
                    {live ? (
                        <button
                            type="button"
                            className={cn(
                                'cursor-pointer',
                                later && 'underline',
                            )}
                            style={
                                later
                                    ? { color: appearance.call_time_link_color }
                                    : undefined
                            }
                            onClick={() => choose('now')}
                        >
                            Перезвонить сейчас
                        </button>
                    ) : (
                        <span>Перезвонить сейчас</span>
                    )}
                    <span className="text-[#CABCAA]">|</span>
                    {live ? (
                        <button
                            type="button"
                            className={cn(
                                'cursor-pointer',
                                !later && 'underline',
                            )}
                            style={
                                !later
                                    ? { color: appearance.call_time_link_color }
                                    : undefined
                            }
                            onClick={() => choose('later')}
                        >
                            Выбрать удобное время
                        </button>
                    ) : (
                        <span
                            className="underline"
                            style={{ color: appearance.call_time_link_color }}
                        >
                            Выбрать удобное время
                        </span>
                    )}
                    {pickers}
                </div>
                {error}
            </div>
        );
    }

    const bullet = (
        selected: boolean,
        label: string,
        mode: 'now' | 'later',
    ) => {
        const body = (
            <>
                <span
                    className="inline-flex size-3 items-center justify-center rounded-full border"
                    style={{ borderColor: appearance.call_time_bullet_color }}
                >
                    {selected && (
                        <span
                            className="size-1.5 rounded-full"
                            style={{
                                background: appearance.call_time_bullet_color,
                            }}
                        />
                    )}
                </span>
                {label}
            </>
        );

        return live ? (
            <button
                type="button"
                role="radio"
                aria-checked={selected}
                className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5',
                    !selected && 'opacity-70',
                )}
                onClick={() => choose(mode)}
            >
                {body}
            </button>
        ) : (
            <span
                className={cn(
                    'inline-flex items-center gap-1.5',
                    !selected && 'opacity-70',
                )}
            >
                {body}
            </span>
        );
    };

    return (
        <div>
            <div
                className="flex flex-wrap items-center gap-x-4 gap-y-2"
                style={base}
            >
                {bullet(!later, 'Сейчас', 'now')}
                {bullet(later, 'Точное время', 'later')}
                {pickers}
            </div>
            {error}
        </div>
    );
}

export type ConfirmView = 'notice' | 'replace' | 'mobile';

export type LiveConfirm = {
    phone: string;
    seconds: number | null;
    onClose: () => void;
};

/** Подтверждение заявки: уведомление, «На форме» на десктопе или вариант для телефона. */
export function ConfirmCard({
    appearance,
    view,
    selected,
    onSelect,
    preview,
    live,
}: {
    /** Настройки выбранного вида подтверждения. */
    appearance: PopupAppearance;
    view: ConfirmView;
    selected: string | null;
    onSelect: (key: string | null) => void;
    preview: boolean;
    /** Предпросмотр: реальный номер, обратный отсчёт и закрытие. */
    live?: LiveConfirm;
}) {
    const notice = view === 'notice';
    const mobile = view === 'mobile';
    const on = appearance.confirm_on;
    const sel = (key: string) => ({
        id: key,
        selected,
        onSelect: (id: string) => onSelect(id),
        preview,
    });
    const mediaFile = usePopupMedia(appearance.media_file);
    const logoFile = usePopupMedia(appearance.logo_media);
    const iconFile = usePopupMedia(appearance.icon_file);
    const backgroundFile = usePopupMedia(appearance.background_file);
    const r = appearance.confirm_radius;
    const mediaOn = !notice && on.media;
    const mediaFirst = appearance.media_position === 'left';
    const top = appearance.confirm_place === 'top';
    const round = (value: boolean) => (value ? r : 0);
    // Столбец (телефон): скругляется внешний край у прижатого к экрану края.
    const column = (first: boolean, last: boolean) =>
        `${round(first)}px ${round(first)}px ${round(last)}px ${round(last)}px`;
    // Строка (десктоп): скругляются левый и правый края всего попапа.
    const row = (left: boolean, right: boolean) =>
        `${round(left)}px ${round(right)}px ${round(right)}px ${round(left)}px`;
    const mediaRadius = mobile
        ? column(mediaFirst && !top, !mediaFirst && top)
        : row(mediaFirst, !mediaFirst);
    const cardRadius = !mediaOn
        ? mobile
            ? column(!top, top)
            : `${r}px`
        : mobile
          ? column(!mediaFirst && !top, mediaFirst && top)
          : row(!mediaFirst, mediaFirst);
    const mediaWidth = Math.min(
        appearance.media_width,
        Math.max(MEDIA_MIN, MAX_POPUP_WIDTH - appearance.confirm_width),
    );
    const seconds = live?.seconds ?? appearance.ctimer_seconds;
    const subtitle = appearance.confirm_subtitle.replaceAll(
        '{Телефон}',
        live ? live.phone : '+7 (900) ***-00-00',
    );
    const border = `${appearance.border_width}px solid ${appearance.border_color}${Math.round(
        (appearance.border_opacity / 100) * 255,
    )
        .toString(16)
        .padStart(2, '0')}`;
    const iconColor = withAlpha(appearance.icon_color, appearance.icon_opacity);
    const indicatorOn = on.icon || on.timer;
    const indicator = on.timer ? (
        <Selectable {...sel('timer')} className="w-fit shrink-0">
            <ConfirmTimerRing
                seconds={seconds}
                size={appearance.ctimer_size}
                fontSize={appearance.ctimer_font_size}
                color={withAlpha(
                    appearance.ctimer_color,
                    appearance.ctimer_opacity,
                )}
            />
        </Selectable>
    ) : on.icon ? (
        <Selectable
            {...sel('icon')}
            className="w-fit shrink-0"
            style={{
                width: appearance.icon_width,
                height: appearance.icon_height,
            }}
        >
            {appearance.icon_style === 'upload' ? (
                iconFile ? (
                    <MediaView
                        file={iconFile}
                        className="size-full"
                        fit="contain"
                    />
                ) : (
                    <MediaPlaceholder className="size-full" />
                )
            ) : (
                <ConfirmGlyph
                    icon={appearance.icon_style}
                    color={iconColor}
                    className="size-full"
                />
            )}
        </Selectable>
    ) : null;
    const title = on.title ? (
        <Selectable
            {...sel('title')}
            style={{ margin: marginOf(appearance, 'title') }}
        >
            <TextLine
                text={appearance.confirm_title}
                size={appearance.title_size}
                line={appearance.title_line}
                auto={appearance.title_line_auto}
                color={appearance.title_color}
                linkColor={appearance.title_link_color}
                align={mobile ? 'center' : appearance.title_align}
            />
        </Selectable>
    ) : null;
    const subtitleBlock =
        on.subtitle && subtitle ? (
            <Selectable
                {...sel('subtitle')}
                style={{ margin: marginOf(appearance, 'subtitle') }}
            >
                <TextLine
                    text={subtitle}
                    size={appearance.subtitle_size}
                    line={appearance.subtitle_line}
                    auto={appearance.subtitle_line_auto}
                    color={appearance.subtitle_color}
                    linkColor={appearance.subtitle_link_color}
                    align={mobile ? 'center' : appearance.subtitle_align}
                />
            </Selectable>
        ) : null;

    function press() {
        if (live) {
            if (appearance.button_link) {
                window.open(appearance.button_link, '_blank', 'noopener');
            }

            live.onClose();
        }
    }

    const buttonAppearance = mobile
        ? {
              ...appearance,
              button_height: Math.round(
                  appearance.button_font_size * 1.2 +
                      appearance.button_pad_y * 2,
              ),
          }
        : appearance;
    const button = on.button ? (
        <div
            className="flex"
            style={{
                justifyContent: mobile
                    ? 'center'
                    : justifyOf(appearance.button_align),
                margin: marginOf(appearance, 'button'),
            }}
        >
            <Selectable
                {...sel('button')}
                className="max-w-full"
                style={{
                    width: mobile
                        ? appearance.button_stretch
                            ? '100%'
                            : undefined
                        : appearance.button_width_auto
                          ? '100%'
                          : appearance.button_width,
                }}
            >
                <ButtonView
                    appearance={buttonAppearance}
                    radius={appearance.confirm_element_radius}
                    interactive={!preview}
                    padX={
                        mobile && !appearance.button_stretch
                            ? appearance.button_pad_x
                            : undefined
                    }
                    live={live && { sending: false, onClick: press }}
                />
            </Selectable>
        </div>
    ) : null;
    const logo = on.logo ? (
        <div
            className="flex"
            style={{
                justifyContent: flexAlign(appearance.logo_align),
                margin: `${appearance.logo_margin_top}px ${appearance.logo_margin_right}px ${appearance.logo_margin_bottom}px ${appearance.logo_margin_left}px`,
            }}
        >
            <Selectable
                {...sel('logo')}
                className="w-fit max-w-full"
                style={{ opacity: appearance.logo_opacity / 100 }}
            >
                {logoFile ? (
                    <MediaView
                        file={logoFile}
                        className="block h-auto max-h-20 w-auto max-w-full"
                        fit="contain"
                    />
                ) : (
                    <MediaPlaceholder className="h-20 w-40" />
                )}
            </Selectable>
        </div>
    ) : null;
    const copyright = on.copyright ? (
        <Selectable
            {...sel('copyright')}
            style={{ margin: marginOf(appearance, 'copyright') }}
        >
            <p
                className="underline"
                style={{
                    fontSize: appearance.consent_size,
                    lineHeight: `${lineHeight(appearance.consent_size, appearance.consent_line, appearance.consent_line_auto)}px`,
                    textAlign: appearance.copyright_align,
                    color: appearance.copyright_inherit
                        ? toneColor(appearance.consent_link_color)
                        : appearance.copyright_color,
                }}
            >
                Сделано в Landflow
            </p>
        </Selectable>
    ) : null;
    const mediaBox = mediaOn ? (
        <Selectable
            {...sel('media')}
            className={cn('shrink-0', !mobile && 'self-stretch')}
            style={{ width: mobile ? '100%' : mediaWidth }}
        >
            <div
                className="relative w-full overflow-hidden"
                style={{
                    borderRadius: mediaRadius,
                    height: mobile ? appearance.media_height : '100%',
                    opacity: appearance.media_opacity / 100,
                }}
            >
                {mediaFile ? (
                    <MediaView
                        file={mediaFile}
                        className="absolute inset-0 size-full"
                        fit="cover"
                        position={`${appearance.media_align_x} ${appearance.media_align_y}`}
                    />
                ) : (
                    <MediaPlaceholder className="size-full" />
                )}
            </div>
        </Selectable>
    ) : null;
    const shape = {
        width: appearance.backdrop_width,
        height: appearance.backdrop_height,
        ...cornerStyle(
            appearance.backdrop_corner,
            appearance.backdrop_x,
            appearance.backdrop_y,
        ),
    };

    return (
        <div
            className={cn('flex items-center', mobile && 'flex-col')}
            style={{ width: mobile ? '100%' : undefined }}
            onClick={() => onSelect(null)}
        >
            {mediaFirst && mediaBox}
            <div
                className="relative"
                style={{ width: mobile ? '100%' : appearance.confirm_width }}
            >
                {view === 'replace' && on.background && (
                    <>
                        <BackdropShape
                            appearance={appearance}
                            onSelect={
                                preview
                                    ? undefined
                                    : () => onSelect('background')
                            }
                            style={shape}
                        />
                        {!preview && selected === 'background' && (
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute z-40 border"
                                style={{ borderColor: RED, ...shape }}
                            />
                        )}
                    </>
                )}
                <article
                    className="relative z-10 font-[Arial,sans-serif]"
                    style={{
                        borderRadius: cardRadius,
                        padding: `${appearance.pad_top}px ${appearance.pad_right}px ${appearance.pad_bottom}px ${appearance.pad_left}px`,
                        minHeight: appearance.confirm_height_auto
                            ? undefined
                            : appearance.confirm_height,
                        background: gradientLook(
                            appearance.gradient,
                            appearance.color_from,
                            appearance.opacity_from,
                            appearance.color_to,
                            appearance.opacity_to,
                            appearance.angle,
                        ),
                        border,
                    }}
                >
                    {view === 'replace' && backgroundFile && (
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
                            style={{ borderRadius: cardRadius }}
                        >
                            <MediaView
                                file={backgroundFile}
                                className="size-full"
                            />
                        </span>
                    )}
                    {notice ? (
                        <div className="relative flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                                {title}
                                {subtitleBlock}
                            </div>
                            {indicator}
                        </div>
                    ) : (
                        <div className="relative">
                            {indicatorOn && (
                                <div
                                    className="flex justify-center"
                                    style={
                                        on.icon && !on.timer
                                            ? {
                                                  margin: `${appearance.icon_margin_top}px 0 ${appearance.icon_margin_bottom}px`,
                                              }
                                            : { marginBottom: 8 }
                                    }
                                >
                                    {indicator}
                                </div>
                            )}
                            {title}
                            {subtitleBlock}
                            {logo}
                            {button}
                            {copyright}
                        </div>
                    )}
                </article>
                {on.close && (
                    <Selectable
                        {...sel('close')}
                        onActivate={live?.onClose}
                        className="absolute z-20"
                        style={{
                            top: appearance.close_y,
                            right: appearance.close_x,
                        }}
                    >
                        <CloseGlyph appearance={appearance} />
                    </Selectable>
                )}
                {!preview && selected === null && <SelectionFrame />}
            </div>
            {!mediaFirst && mediaBox}
        </div>
    );
}
