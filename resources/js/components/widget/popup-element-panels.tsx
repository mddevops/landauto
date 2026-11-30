import { Plus, Trash2 } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';
import {
    CtButton,
    CtCheckbox,
    CtColor,
    CtField,
    CtIconChoice,
    CtInput,
    CtLabel,
    CtNumber,
    CtSection,
    CtSelect,
    CtSwitch,
    CtTextarea,
    NumberField,
} from '@/components/widget/ct';
import { BUTTON_ICON_COMPONENTS } from '@/components/widget/popup-elements';
import { MediaUpload } from '@/components/widget/popup-media';
import { cn } from '@/lib/utils';
import {
    CONSENT_LIMIT,
    LINK_TEMPLATE,
    defaultConsent,
    lineHeight,
    parseRich,
} from '@/popups/design';
import type {
    Align3,
    ButtonHover,
    ButtonIcon,
    ConsentItem,
    FieldDesign,
    TextDesign,
    Tone,
} from '@/popups/design';
import type { PopupAppearance } from '@/popups/launch';

export const alignChoices = [
    { value: 'left', label: 'Слева' },
    { value: 'center', label: 'По центру' },
    { value: 'right', label: 'Справа' },
] as const;

export function AlignIcon({ side }: { side: 'left' | 'center' | 'right' }) {
    return (
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
            <rect
                x={side === 'left' ? 1 : side === 'center' ? 5.5 : 10}
                y="3"
                width="5"
                height="10"
                fill="currentColor"
            />
        </svg>
    );
}

type Patch<T> = (patch: Partial<T>) => void;

const FONTS = [{ value: 'default', label: 'По умолчанию' }];

function FontField({ label = 'Шрифт' }: { label?: string }) {
    return (
        <CtField label={label}>
            <CtSelect
                value="default"
                options={FONTS}
                ariaLabel={label}
                onChange={() => undefined}
            />
        </CtField>
    );
}

export function ToneField({
    label,
    value,
    onChange,
}: {
    label: string;
    value: Tone;
    onChange: (value: Tone) => void;
}) {
    return (
        <CtField label={label}>
            <CtColor
                label={label}
                color={value.c}
                opacity={value.o}
                compact
                onColor={(c) => onChange({ ...value, c })}
                onOpacity={(o) => onChange({ ...value, o })}
            />
        </CtField>
    );
}

function HexField({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
}) {
    return (
        <CtField label={label}>
            <CtColor
                label={label}
                color={value}
                showOpacity={false}
                onColor={onChange}
            />
        </CtField>
    );
}

function AlignSection({
    value,
    onChange,
    title = 'Выравнивание в блоке',
}: {
    value: Align3;
    onChange: (value: Align3) => void;
    title?: string;
}) {
    return (
        <CtSection title={title}>
            <CtIconChoice
                label={title}
                value={value}
                onChange={onChange}
                items={alignChoices.map((item) => ({
                    value: item.value,
                    label: item.label,
                    icon: <AlignIcon side={item.value} />,
                }))}
            />
        </CtSection>
    );
}

type Margin = {
    margin_left: number;
    margin_right: number;
    margin_top: number;
    margin_bottom: number;
};

function MarginSection({
    value,
    onChange,
    title = 'Внешние отступы',
    vertical = false,
}: {
    value: Margin;
    onChange: Patch<Margin>;
    title?: string;
    /** Только верхний и нижний отступы (мобильное подтверждение). */
    vertical?: boolean;
}) {
    return (
        <CtSection title={title}>
            <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                {(
                    [
                        ['margin_left', 'Левый'],
                        ['margin_right', 'Правый'],
                        ['margin_top', 'Верхний'],
                        ['margin_bottom', 'Нижний'],
                    ] as const
                )
                    .filter(
                        ([key]) =>
                            !vertical ||
                            key === 'margin_top' ||
                            key === 'margin_bottom',
                    )
                    .map(([key, label]) => (
                        <NumberField
                            key={key}
                            label={label}
                            value={value[key]}
                            min={0}
                            max={400}
                            onChange={(next) => onChange({ [key]: next })}
                        />
                    ))}
            </div>
        </CtSection>
    );
}

function AutoBadge({
    active,
    label,
    onChange,
}: {
    active: boolean;
    label: string;
    onChange: (active: boolean) => void;
}) {
    return (
        <button
            type="button"
            aria-pressed={active}
            aria-label={label}
            title={label}
            className={cn(
                'rounded-sm px-1 text-[11px] leading-4 font-semibold',
                active
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            )}
            onClick={() => onChange(!active)}
        >
            {label === 'Авто' ? 'Авто' : 'A'}
        </button>
    );
}

function LineField({
    size,
    line,
    auto,
    onLine,
    onAuto,
}: {
    size: number;
    line: number;
    auto: boolean;
    onLine: (value: number) => void;
    onAuto: (value: boolean) => void;
}) {
    const id = useId();

    return (
        <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
                <CtLabel htmlFor={id}>Строка</CtLabel>
                <AutoBadge
                    active={auto}
                    label="Автоматическая высота строки"
                    onChange={onAuto}
                />
            </div>
            <CtNumber
                id={id}
                value={lineHeight(size, line, auto)}
                min={6}
                max={100}
                onChange={onLine}
            />
        </div>
    );
}

function AddLink({
    value,
    onChange,
}: {
    value: string;
    onChange: (value: string) => void;
}) {
    return (
        <button
            type="button"
            className="w-fit text-sm text-primary hover:text-primary/80"
            onClick={() =>
                onChange(
                    `${value}${value === '' || value.endsWith(' ') ? '' : ' '}${LINK_TEMPLATE}`,
                )
            }
        >
            Добавить ссылку
        </button>
    );
}

type TextView = Omit<TextDesign, 'text'>;

/** Панель текстового элемента: заголовок, подзаголовок, свой текстовый блок. */
export function TextPanel({
    label,
    text,
    maxLength,
    design,
    onText,
    onDesign,
    centered = false,
}: {
    label: string;
    text: string;
    maxLength: number;
    design: TextView;
    onText: (value: string) => void;
    onDesign: Patch<TextView>;
    /** Текст всегда по центру: без выравнивания и боковых отступов (телефон). */
    centered?: boolean;
}) {
    const id = useId();
    const hasLink = parseRich(text).some((part) => part.kind === 'link');

    return (
        <div className="grid gap-4 pb-4">
            <CtField label={label} htmlFor={id}>
                <CtTextarea
                    id={id}
                    rows={3}
                    value={text}
                    maxLength={maxLength}
                    onChange={(event) => onText(event.target.value)}
                />
            </CtField>
            <AddLink value={text} onChange={onText} />
            {hasLink && (
                <HexField
                    label="Цвет ссылок"
                    value={design.link_color}
                    onChange={(link_color) => onDesign({ link_color })}
                />
            )}
            <CtSection title="Настройки шрифта">
                <FontField />
                <div className="grid grid-cols-2 gap-3">
                    <NumberField
                        label="Размер"
                        value={design.size}
                        min={6}
                        max={60}
                        onChange={(size) => onDesign({ size })}
                    />
                    <LineField
                        size={design.size}
                        line={design.line}
                        auto={design.line_auto}
                        onLine={(line) => onDesign({ line, line_auto: false })}
                        onAuto={(line_auto) => onDesign({ line_auto })}
                    />
                </div>
                <HexField
                    label="Цвет шрифта"
                    value={design.color}
                    onChange={(color) => onDesign({ color })}
                />
            </CtSection>
            {!centered && (
                <AlignSection
                    value={design.align}
                    onChange={(align) => onDesign({ align })}
                />
            )}
            <MarginSection
                value={design}
                onChange={onDesign}
                vertical={centered}
            />
        </div>
    );
}

/** Адаптеры: плоские ключи `title_*` / `subtitle_*` ↔ TextView. */
export function textView(
    appearance: PopupAppearance,
    prefix: 'title' | 'subtitle',
): TextView {
    const get = <K extends keyof TextView>(key: K) =>
        appearance[`${prefix}_${key}` as keyof PopupAppearance] as TextView[K];

    return {
        size: get('size'),
        line: get('line'),
        line_auto: get('line_auto'),
        color: get('color'),
        link_color: get('link_color'),
        align: get('align'),
        margin_left: get('margin_left'),
        margin_right: get('margin_right'),
        margin_top: get('margin_top'),
        margin_bottom: get('margin_bottom'),
    };
}

export function textPatch(
    prefix: 'title' | 'subtitle',
    patch: Partial<TextView>,
): Partial<PopupAppearance> {
    return Object.fromEntries(
        Object.entries(patch).map(([key, value]) => [
            `${prefix}_${key}`,
            value,
        ]),
    ) as Partial<PopupAppearance>;
}

function SectionToggle({
    title,
    checked,
    onChange,
}: {
    title: string;
    checked: boolean;
    onChange: (value: boolean) => void;
}) {
    return (
        <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-foreground">{title}</h3>
            <CtSwitch checked={checked} onChange={onChange} label={title} />
        </div>
    );
}

const STATE_COLUMNS = [
    ['normal', 'Обычное состояние'],
    ['hover', 'Наведение'],
    ['focus', 'Фокус'],
    ['error', 'Ошибка'],
] as const;

/** Панель поля ввода или выпадающего списка. */
export function FieldPanel({
    design,
    kind,
    onDesign,
    onApplyAll,
    onRemove,
    locked = false,
}: {
    design: FieldDesign;
    kind: 'field' | 'department' | 'select' | 'input';
    onDesign: Patch<FieldDesign>;
    onApplyAll?: () => void;
    onRemove?: () => void;
    locked?: boolean;
}) {
    const select = kind === 'department' || kind === 'select';
    const combined = design.variant === 'combined';
    const colors = design.custom_colors;
    const bgKeys = {
        normal: 'bg_normal',
        hover: 'bg_hover',
        focus: 'bg_focus',
        error: 'bg_error',
    } as const;
    const borderKeys = {
        normal: 'border_normal',
        hover: 'border_hover',
        focus: 'border_focus',
        error: 'border_error',
    } as const;

    return (
        <div className="grid gap-4 pb-4">
            {onApplyAll && (
                <CtButton tone="brown" className="w-fit" onClick={onApplyAll}>
                    Применить настройки ко всем полям
                </CtButton>
            )}
            <CtField label="Вариант блока">
                <CtSelect
                    value={design.variant}
                    ariaLabel="Вариант блока"
                    options={[
                        { value: 'standard', label: 'Стандартный' },
                        { value: 'combined', label: 'Комбинированный' },
                    ]}
                    onChange={(variant) =>
                        onDesign({
                            variant:
                                variant === 'combined'
                                    ? 'combined'
                                    : 'standard',
                        })
                    }
                />
            </CtField>
            {kind === 'department' || kind === 'select' ? (
                <CtField label="Ориентация выпадающего списка">
                    <CtSelect
                        value={design.orient}
                        ariaLabel="Ориентация выпадающего списка"
                        options={[
                            { value: 'down', label: 'Вниз' },
                            { value: 'up', label: 'Вверх' },
                        ]}
                        onChange={(orient) =>
                            onDesign({
                                orient: orient === 'up' ? 'up' : 'down',
                            })
                        }
                    />
                </CtField>
            ) : null}
            {kind === 'select' && (
                <CtField label="Варианты списка (по одному в строке)">
                    <CtTextarea
                        rows={4}
                        value={design.options}
                        onChange={(event) =>
                            onDesign({ options: event.target.value })
                        }
                    />
                </CtField>
            )}
            {kind === 'department' ? (
                <CtCheckbox
                    label="Выбор отдела пользователем"
                    checked={design.required}
                    onCheckedChange={(required) => onDesign({ required })}
                />
            ) : (
                <CtCheckbox
                    label="Обязательное поле"
                    checked={design.required || locked}
                    disabled={locked}
                    onCheckedChange={(required) => onDesign({ required })}
                />
            )}
            <CtCheckbox
                label="Индивидуальные настройки цветов"
                checked={colors}
                onCheckedChange={(custom_colors) => onDesign({ custom_colors })}
            />
            {!colors && (
                <CtCheckbox
                    label="Светлая тема"
                    checked={design.light_theme}
                    onCheckedChange={(light_theme) => onDesign({ light_theme })}
                />
            )}
            {colors && (
                <CtSection title="Фон">
                    <div className="grid grid-cols-2 gap-3">
                        {STATE_COLUMNS.map(([state, label]) => (
                            <ToneField
                                key={state}
                                label={label}
                                value={design[bgKeys[state]]}
                                onChange={(value) =>
                                    onDesign({ [bgKeys[state]]: value })
                                }
                            />
                        ))}
                    </div>
                </CtSection>
            )}
            <CtSection title="Обводка">
                <NumberField
                    label="Толщина"
                    value={design.border_width}
                    min={0}
                    max={10}
                    onChange={(border_width) => onDesign({ border_width })}
                />
                {colors && (
                    <div className="grid grid-cols-2 gap-3">
                        {STATE_COLUMNS.map(([state, label]) => (
                            <ToneField
                                key={state}
                                label={label}
                                value={design[borderKeys[state]]}
                                onChange={(value) =>
                                    onDesign({ [borderKeys[state]]: value })
                                }
                            />
                        ))}
                    </div>
                )}
                <CtCheckbox
                    label="Двойная обводка в фокусе"
                    checked={design.border_double}
                    onCheckedChange={(border_double) =>
                        onDesign({ border_double })
                    }
                />
            </CtSection>
            <CtSection>
                <SectionToggle
                    title="Заголовок"
                    checked={design.label_on}
                    onChange={(label_on) => onDesign({ label_on })}
                />
                {design.label_on && (
                    <>
                        <CtField label="Текст заголовка">
                            <CtInput
                                value={design.label_text}
                                maxLength={80}
                                onChange={(event) =>
                                    onDesign({ label_text: event.target.value })
                                }
                            />
                        </CtField>
                        <FontField />
                        <div className="grid grid-cols-2 gap-3">
                            <NumberField
                                label="Размер"
                                value={design.label_size}
                                min={6}
                                max={40}
                                onChange={(label_size) =>
                                    onDesign({ label_size })
                                }
                            />
                            <NumberField
                                label="Строка"
                                value={design.label_line}
                                min={6}
                                max={60}
                                onChange={(label_line) =>
                                    onDesign({ label_line })
                                }
                            />
                        </div>
                        {!combined && (
                            <>
                                <NumberField
                                    label="Отступ до поля ввода"
                                    value={design.label_gap}
                                    min={0}
                                    max={40}
                                    onChange={(label_gap) =>
                                        onDesign({ label_gap })
                                    }
                                />
                                <CtCheckbox
                                    label="Выравнивать заголовок по значению поля"
                                    checked={design.label_align_value}
                                    onCheckedChange={(label_align_value) =>
                                        onDesign({ label_align_value })
                                    }
                                />
                            </>
                        )}
                        {colors && (
                            <div className="grid grid-cols-2 gap-3">
                                <ToneField
                                    label="Обычное состояние"
                                    value={design.label_color}
                                    onChange={(label_color) =>
                                        onDesign({ label_color })
                                    }
                                />
                                <ToneField
                                    label="Ошибка"
                                    value={design.label_error}
                                    onChange={(label_error) =>
                                        onDesign({ label_error })
                                    }
                                />
                            </div>
                        )}
                    </>
                )}
            </CtSection>
            <CtSection title="Значение поля">
                {!select && (
                    <CtField label="Плейсхолдер">
                        <CtInput
                            value={design.placeholder}
                            maxLength={80}
                            placeholder="Введите значение"
                            onChange={(event) =>
                                onDesign({ placeholder: event.target.value })
                            }
                        />
                    </CtField>
                )}
                <div className="grid grid-cols-2 gap-3">
                    <FontField />
                    <NumberField
                        label="Размер"
                        value={design.value_size}
                        min={8}
                        max={40}
                        onChange={(value_size) => onDesign({ value_size })}
                    />
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <NumberField
                        label="Отступы слева и справа"
                        value={design.value_pad_x}
                        min={0}
                        max={60}
                        onChange={(value_pad_x) => onDesign({ value_pad_x })}
                    />
                    {combined ? (
                        <NumberField
                            label="Отступы сверху и снизу"
                            value={design.value_pad_y}
                            min={0}
                            max={60}
                            onChange={(value_pad_y) =>
                                onDesign({ value_pad_y })
                            }
                        />
                    ) : (
                        <NumberField
                            label="Высота поля"
                            value={design.value_height}
                            min={20}
                            max={120}
                            onChange={(value_height) =>
                                onDesign({ value_height })
                            }
                        />
                    )}
                </div>
                {combined && (
                    <NumberField
                        label="Отступ до значения поля"
                        value={design.value_gap}
                        min={0}
                        max={40}
                        onChange={(value_gap) => onDesign({ value_gap })}
                    />
                )}
                {colors && (
                    <>
                        {!select && (
                            <ToneField
                                label="Цвет плейсхолдера"
                                value={design.placeholder_color}
                                onChange={(placeholder_color) =>
                                    onDesign({ placeholder_color })
                                }
                            />
                        )}
                        <div className="grid grid-cols-2 gap-3">
                            <ToneField
                                label="Цвет значения"
                                value={design.value_color}
                                onChange={(value_color) =>
                                    onDesign({ value_color })
                                }
                            />
                            <ToneField
                                label="Ошибка"
                                value={design.value_error}
                                onChange={(value_error) =>
                                    onDesign({ value_error })
                                }
                            />
                        </div>
                    </>
                )}
            </CtSection>
            <MarginSection value={design} onChange={onDesign} />
            {onRemove && (
                <button
                    type="button"
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-destructive"
                    onClick={onRemove}
                >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Удалить блок
                </button>
            )}
        </div>
    );
}

const HOVER_OPTIONS: { value: ButtonHover; label: string }[] = [
    { value: 'grow', label: 'Увеличение' },
    { value: 'fade', label: 'Выцветание' },
    { value: 'shadow', label: 'Тень' },
    { value: 'custom', label: 'Индивидуальные настройки' },
    { value: 'none', label: 'Без эффекта' },
];

/** Панель кнопки формы. */
export function ButtonPanel({
    appearance,
    onPatch,
    confirm,
}: {
    appearance: PopupAppearance;
    onPatch: Patch<PopupAppearance>;
    /** Кнопка подтверждения заявки: своя ссылка; на телефоне без ширины, наведения и выравнивания. */
    confirm?: 'desktop' | 'mobile';
}) {
    const mobile = confirm === 'mobile';
    const custom = appearance.button_hover === 'custom';
    const gradient = appearance.button_gradient;
    const widthId = useId();
    const colorRow = (
        label: string,
        colorKey: 'button_color' | 'button_hover_color',
        opacityKey: 'button_color_opacity' | 'button_hover_opacity',
        secondKey: 'button_color_2' | 'button_hover_color_2',
        secondOpacityKey:
            | 'button_color_2_opacity'
            | 'button_hover_color_2_opacity',
        angleKey: 'button_angle' | 'button_hover_angle',
    ) => (
        <div className="grid gap-3">
            <CtField label={label}>
                <CtColor
                    label={label}
                    color={appearance[colorKey]}
                    opacity={appearance[opacityKey]}
                    compact={custom}
                    onColor={(color) => onPatch({ [colorKey]: color })}
                    onOpacity={(value) => onPatch({ [opacityKey]: value })}
                />
            </CtField>
            {gradient && (
                <>
                    <CtColor
                        label={`${label}: второй цвет`}
                        color={appearance[secondKey]}
                        opacity={appearance[secondOpacityKey]}
                        compact={custom}
                        onColor={(color) => onPatch({ [secondKey]: color })}
                        onOpacity={(value) =>
                            onPatch({ [secondOpacityKey]: value })
                        }
                    />
                    <NumberField
                        label="Угол градиента"
                        value={appearance[angleKey]}
                        min={0}
                        max={360}
                        suffix="°"
                        onChange={(value) => onPatch({ [angleKey]: value })}
                    />
                </>
            )}
        </div>
    );

    return (
        <div className="grid gap-4 pb-4">
            {confirm && (
                <CtField label="Ссылка для перехода" htmlFor="el-confirm-link">
                    <CtInput
                        id="el-confirm-link"
                        value={appearance.button_link}
                        maxLength={300}
                        placeholder="https://site.ru"
                        onChange={(event) =>
                            onPatch({ button_link: event.target.value })
                        }
                    />
                </CtField>
            )}
            {!mobile && (
                <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                        <div className="flex items-center justify-between">
                            <CtLabel htmlFor={widthId} help>
                                Ширина кнопки
                            </CtLabel>
                            <AutoBadge
                                active={appearance.button_width_auto}
                                label="Авто"
                                onChange={(button_width_auto) =>
                                    onPatch({ button_width_auto })
                                }
                            />
                        </div>
                        <CtNumber
                            id={widthId}
                            value={appearance.button_width}
                            min={40}
                            max={1200}
                            suffix="px"
                            disabled={appearance.button_width_auto}
                            onChange={(button_width) =>
                                onPatch({ button_width })
                            }
                        />
                    </div>
                    <NumberField
                        label="Высота кнопки"
                        value={appearance.button_height}
                        min={24}
                        max={80}
                        onChange={(button_height) => onPatch({ button_height })}
                    />
                </div>
            )}
            {!mobile && (
                <CtField label="Состояние кнопки по наведению" help>
                    <CtSelect
                        value={appearance.button_hover}
                        ariaLabel="Состояние кнопки по наведению"
                        options={HOVER_OPTIONS}
                        onChange={(value) =>
                            onPatch({ button_hover: value as ButtonHover })
                        }
                    />
                </CtField>
            )}
            <CtSection title="Фон">
                <CtCheckbox
                    label="Использовать градиент фона"
                    checked={gradient}
                    onCheckedChange={(button_gradient) =>
                        onPatch({ button_gradient })
                    }
                />
                {custom ? (
                    <div className="grid grid-cols-2 gap-3">
                        {colorRow(
                            'Обычное состояние',
                            'button_color',
                            'button_color_opacity',
                            'button_color_2',
                            'button_color_2_opacity',
                            'button_angle',
                        )}
                        {colorRow(
                            'Наведение',
                            'button_hover_color',
                            'button_hover_opacity',
                            'button_hover_color_2',
                            'button_hover_color_2_opacity',
                            'button_hover_angle',
                        )}
                    </div>
                ) : (
                    colorRow(
                        'Цвет фона',
                        'button_color',
                        'button_color_opacity',
                        'button_color_2',
                        'button_color_2_opacity',
                        'button_angle',
                    )
                )}
            </CtSection>
            <CtSection title="Обводка">
                {custom ? (
                    <>
                        <div className="grid grid-cols-2 gap-3">
                            <CtField label="Обычное состояние">
                                <CtColor
                                    label="Цвет обводки"
                                    color={appearance.button_border_color}
                                    opacity={appearance.button_border_opacity}
                                    compact
                                    onColor={(button_border_color) =>
                                        onPatch({ button_border_color })
                                    }
                                    onOpacity={(button_border_opacity) =>
                                        onPatch({ button_border_opacity })
                                    }
                                />
                            </CtField>
                            <CtField label="Наведение">
                                <CtColor
                                    compact
                                    label="Цвет обводки при наведении"
                                    color={appearance.button_border_hover_color}
                                    opacity={
                                        appearance.button_border_hover_opacity
                                    }
                                    onColor={(button_border_hover_color) =>
                                        onPatch({ button_border_hover_color })
                                    }
                                    onOpacity={(button_border_hover_opacity) =>
                                        onPatch({ button_border_hover_opacity })
                                    }
                                />
                            </CtField>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <NumberField
                                label="Обычное состояние"
                                value={appearance.button_border_width}
                                min={0}
                                max={10}
                                onChange={(button_border_width) =>
                                    onPatch({ button_border_width })
                                }
                            />
                            <NumberField
                                label="Наведение"
                                value={appearance.button_border_hover_width}
                                min={0}
                                max={10}
                                onChange={(button_border_hover_width) =>
                                    onPatch({ button_border_hover_width })
                                }
                            />
                        </div>
                    </>
                ) : (
                    <>
                        <CtField label="Цвет обводки">
                            <CtColor
                                label="Цвет обводки"
                                color={appearance.button_border_color}
                                opacity={appearance.button_border_opacity}
                                onColor={(button_border_color) =>
                                    onPatch({ button_border_color })
                                }
                                onOpacity={(button_border_opacity) =>
                                    onPatch({ button_border_opacity })
                                }
                            />
                        </CtField>
                        <NumberField
                            label="Толщина"
                            value={appearance.button_border_width}
                            min={0}
                            max={10}
                            onChange={(button_border_width) =>
                                onPatch({ button_border_width })
                            }
                        />
                    </>
                )}
            </CtSection>
            <CtSection title="Иконка">
                <CtField label="Стиль иконки">
                    <div
                        role="radiogroup"
                        aria-label="Стиль иконки"
                        className="grid grid-cols-5 gap-1"
                    >
                        {(
                            [
                                ['none', 'Без иконки'],
                                ['upload', 'Загрузить иконку'],
                                ...Object.keys(BUTTON_ICON_COMPONENTS).map(
                                    (key) => [key, 'Иконка'] as const,
                                ),
                            ] as [ButtonIcon, string][]
                        ).map(([key, label]) => {
                            const Icon = BUTTON_ICON_COMPONENTS[key];

                            return (
                                <button
                                    key={key}
                                    type="button"
                                    role="radio"
                                    aria-checked={
                                        appearance.button_icon === key
                                    }
                                    aria-label={
                                        Icon
                                            ? `${label} ${key.slice(-1)}`
                                            : label
                                    }
                                    title={label}
                                    className={cn(
                                        'inline-flex h-9 items-center justify-center rounded-md border px-1 text-center text-[10px] leading-3 shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                        appearance.button_icon === key
                                            ? 'border-primary bg-accent text-accent-foreground'
                                            : 'border-input bg-transparent text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                                    )}
                                    onClick={() =>
                                        onPatch({ button_icon: key })
                                    }
                                >
                                    {Icon ? (
                                        <Icon
                                            aria-hidden="true"
                                            className="size-4"
                                            fill="currentColor"
                                        />
                                    ) : key === 'none' ? (
                                        'Без иконки'
                                    ) : (
                                        'Загрузить'
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </CtField>
                {appearance.button_icon === 'upload' && (
                    <MediaUpload
                        label="Загрузить иконку"
                        value={appearance.button_icon_file}
                        onChange={(button_icon_file) =>
                            onPatch({ button_icon_file })
                        }
                    />
                )}
                {appearance.button_icon !== 'none' && (
                    <>
                        <div className="grid grid-cols-2 gap-3">
                            <NumberField
                                label="Размер иконки"
                                value={appearance.button_icon_size}
                                min={8}
                                max={64}
                                onChange={(button_icon_size) =>
                                    onPatch({ button_icon_size })
                                }
                            />
                            <NumberField
                                label="Отступ от текста"
                                value={appearance.button_icon_gap}
                                min={0}
                                max={40}
                                onChange={(button_icon_gap) =>
                                    onPatch({ button_icon_gap })
                                }
                            />
                        </div>
                        <HexField
                            label="Цвет иконки"
                            value={appearance.button_icon_color}
                            onChange={(button_icon_color) =>
                                onPatch({ button_icon_color })
                            }
                        />
                    </>
                )}
            </CtSection>
            <CtSection title="Текст">
                <CtField label="Текст на кнопке">
                    <CtInput
                        value={appearance.button_label}
                        maxLength={40}
                        onChange={(event) =>
                            onPatch({ button_label: event.target.value })
                        }
                    />
                </CtField>
                <div className="grid grid-cols-2 gap-3">
                    <FontField />
                    <NumberField
                        label="Размер"
                        value={appearance.button_font_size}
                        min={8}
                        max={40}
                        onChange={(button_font_size) =>
                            onPatch({ button_font_size })
                        }
                    />
                </div>
                <HexField
                    label="Цвет текста"
                    value={appearance.button_text_color}
                    onChange={(button_text_color) =>
                        onPatch({ button_text_color })
                    }
                />
            </CtSection>
            {mobile && (
                <CtSection title="Отступы внутри блока">
                    <CtCheckbox
                        label="Растянуть блок по ширине формы"
                        checked={appearance.button_stretch}
                        onCheckedChange={(button_stretch) =>
                            onPatch({ button_stretch })
                        }
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <NumberField
                            label="Слева и справа"
                            value={appearance.button_pad_x}
                            min={0}
                            max={100}
                            disabled={appearance.button_stretch}
                            onChange={(button_pad_x) =>
                                onPatch({ button_pad_x })
                            }
                        />
                        <NumberField
                            label="Сверху и снизу"
                            value={appearance.button_pad_y}
                            min={0}
                            max={100}
                            onChange={(button_pad_y) =>
                                onPatch({ button_pad_y })
                            }
                        />
                    </div>
                </CtSection>
            )}
            {!mobile && (
                <AlignSection
                    value={appearance.button_align}
                    onChange={(button_align) => onPatch({ button_align })}
                />
            )}
            <MarginSection
                vertical={mobile}
                value={{
                    margin_left: appearance.button_margin_left,
                    margin_right: appearance.button_margin_right,
                    margin_top: appearance.button_margin_top,
                    margin_bottom: appearance.button_margin_bottom,
                }}
                onChange={(patch) =>
                    onPatch(
                        Object.fromEntries(
                            Object.entries(patch).map(([key, value]) => [
                                `button_${key}`,
                                value,
                            ]),
                        ) as Partial<PopupAppearance>,
                    )
                }
            />
        </div>
    );
}

/** Панель согласия на обработку данных. */
export function ConsentPanel({
    appearance,
    onPatch,
}: {
    appearance: PopupAppearance;
    onPatch: Patch<PopupAppearance>;
}) {
    const items = appearance.consent_items;
    const colors = appearance.consent_custom_colors;
    const setItem = (index: number, patch: Partial<ConsentItem>) =>
        onPatch({
            consent_items: items.map((item, at) =>
                at === index ? { ...item, ...patch } : item,
            ),
        });

    return (
        <div className="grid gap-4 pb-4">
            {items.map((item, index) => (
                <div key={index} className="grid gap-3 bg-muted/50 p-3">
                    <div className="flex items-center justify-between">
                        <CtLabel>
                            {items.length > 1
                                ? `Текст согласия ${index + 1}`
                                : 'Текст согласия'}
                        </CtLabel>
                        {items.length > 1 && (
                            <button
                                type="button"
                                aria-label="Удалить блок согласия"
                                className="text-muted-foreground hover:text-destructive"
                                onClick={() =>
                                    onPatch({
                                        consent_items: items.filter(
                                            (_, at) => at !== index,
                                        ),
                                    })
                                }
                            >
                                <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                        )}
                    </div>
                    <CtTextarea
                        rows={4}
                        value={item.text}
                        maxLength={500}
                        aria-label={`Текст согласия ${index + 1}`}
                        onChange={(event) =>
                            setItem(index, { text: event.target.value })
                        }
                    />
                    <AddLink
                        value={item.text}
                        onChange={(text) => setItem(index, { text })}
                    />
                    <CtCheckbox
                        label="Подтверждение согласия чекбоксом"
                        checked={item.checkbox}
                        onCheckedChange={(checkbox) =>
                            setItem(index, { checkbox })
                        }
                    />
                </div>
            ))}
            {items.length < CONSENT_LIMIT && (
                <button
                    type="button"
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                    onClick={() =>
                        onPatch({
                            consent_items: [...items, defaultConsent()],
                        })
                    }
                >
                    <Plus className="size-4" aria-hidden="true" />
                    Добавить блок согласия
                </button>
            )}
            <CtCheckbox
                label="Индивидуальные настройки цветов"
                checked={colors}
                onCheckedChange={(consent_custom_colors) =>
                    onPatch({ consent_custom_colors })
                }
            />
            <CtSection title="Текст">
                <FontField />
                <div className="grid grid-cols-2 gap-3">
                    <NumberField
                        label="Размер"
                        value={appearance.consent_size}
                        min={6}
                        max={24}
                        onChange={(consent_size) => onPatch({ consent_size })}
                    />
                    <LineField
                        size={appearance.consent_size}
                        line={appearance.consent_line}
                        auto={appearance.consent_line_auto}
                        onLine={(consent_line) =>
                            onPatch({ consent_line, consent_line_auto: false })
                        }
                        onAuto={(consent_line_auto) =>
                            onPatch({ consent_line_auto })
                        }
                    />
                </div>
                {colors && (
                    <>
                        <div className="grid grid-cols-2 gap-3">
                            <ToneField
                                label="Обычный текст"
                                value={appearance.consent_text_color}
                                onChange={(consent_text_color) =>
                                    onPatch({ consent_text_color })
                                }
                            />
                            <ToneField
                                label="Ошибка"
                                value={appearance.consent_error_color}
                                onChange={(consent_error_color) =>
                                    onPatch({ consent_error_color })
                                }
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <ToneField
                                label="Обычная ссылка"
                                value={appearance.consent_link_color}
                                onChange={(consent_link_color) =>
                                    onPatch({ consent_link_color })
                                }
                            />
                            <ToneField
                                label="Наведение"
                                value={appearance.consent_link_hover_color}
                                onChange={(consent_link_hover_color) =>
                                    onPatch({ consent_link_hover_color })
                                }
                            />
                        </div>
                    </>
                )}
            </CtSection>
            <CtSection title="Чекбокс">
                <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                        <div className="flex items-center justify-between">
                            <CtLabel>Размер чекбокса</CtLabel>
                            <AutoBadge
                                active={appearance.consent_box_auto}
                                label="Автоматический размер чекбокса"
                                onChange={(consent_box_auto) =>
                                    onPatch({ consent_box_auto })
                                }
                            />
                        </div>
                        <CtNumber
                            value={appearance.consent_box_size}
                            min={8}
                            max={32}
                            suffix="px"
                            ariaLabel="Размер чекбокса"
                            onChange={(consent_box_size) =>
                                onPatch({
                                    consent_box_size,
                                    consent_box_auto: false,
                                })
                            }
                        />
                    </div>
                    <ToneField
                        label="Цвет чекбокса"
                        value={appearance.consent_box_color}
                        onChange={(consent_box_color) =>
                            onPatch({ consent_box_color })
                        }
                    />
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <ToneField
                        label="Обычное состояние"
                        value={appearance.consent_box_border}
                        onChange={(consent_box_border) =>
                            onPatch({ consent_box_border })
                        }
                    />
                    <ToneField
                        label="Ошибка"
                        value={appearance.consent_box_error}
                        onChange={(consent_box_error) =>
                            onPatch({ consent_box_error })
                        }
                    />
                </div>
            </CtSection>
            <AlignSection
                value={appearance.consent_align}
                onChange={(consent_align) => onPatch({ consent_align })}
            />
            <MarginSection
                value={{
                    margin_left: appearance.consent_margin_left,
                    margin_right: appearance.consent_margin_right,
                    margin_top: appearance.consent_margin_top,
                    margin_bottom: appearance.consent_margin_bottom,
                }}
                onChange={(patch) =>
                    onPatch(
                        Object.fromEntries(
                            Object.entries(patch).map(([key, value]) => [
                                `consent_${key}`,
                                value,
                            ]),
                        ) as Partial<PopupAppearance>,
                    )
                }
            />
        </div>
    );
}

/** Панель копирайта: шрифт наследуется от согласия или задаётся цветом. */
export function CopyrightPanel({
    appearance,
    onPatch,
}: {
    appearance: PopupAppearance;
    onPatch: Patch<PopupAppearance>;
}) {
    return (
        <div className="grid gap-4 pb-4">
            <CtSection title="Настройки шрифта" first>
                <div
                    role="radiogroup"
                    aria-label="Настройки шрифта"
                    className="grid gap-2"
                >
                    {(
                        [
                            [true, 'Наследовать из согласия'],
                            [false, 'Задать вручную'],
                        ] as const
                    ).map(([value, label]) => (
                        <label
                            key={label}
                            className="flex cursor-pointer items-center gap-2 text-sm text-foreground"
                        >
                            <input
                                type="radio"
                                name="copyright-font"
                                className="size-3.5 accent-primary"
                                checked={appearance.copyright_inherit === value}
                                onChange={() =>
                                    onPatch({ copyright_inherit: value })
                                }
                            />
                            {label}
                        </label>
                    ))}
                </div>
                {!appearance.copyright_inherit && (
                    <HexField
                        label="Цвет"
                        value={appearance.copyright_color}
                        onChange={(copyright_color) =>
                            onPatch({ copyright_color })
                        }
                    />
                )}
            </CtSection>
            <AlignSection
                value={appearance.copyright_align}
                onChange={(copyright_align) => onPatch({ copyright_align })}
            />
            <MarginSection
                title="Отступы"
                value={{
                    margin_left: appearance.copyright_margin_left,
                    margin_right: appearance.copyright_margin_right,
                    margin_top: appearance.copyright_margin_top,
                    margin_bottom: appearance.copyright_margin_bottom,
                }}
                onChange={(patch) =>
                    onPatch(
                        Object.fromEntries(
                            Object.entries(patch).map(([key, value]) => [
                                `copyright_${key}`,
                                value,
                            ]),
                        ) as Partial<PopupAppearance>,
                    )
                }
            />
        </div>
    );
}

/** Общие дополнения панели «Выбор времени звонка»: ориентация списка и внешние отступы. */
export function CallTimeExtras({
    appearance,
    onPatch,
    part,
}: {
    appearance: PopupAppearance;
    onPatch: Patch<PopupAppearance>;
    part: 'orient' | 'margins';
}): ReactNode {
    if (part === 'orient') {
        return (
            <CtField label="Ориентация выпадающего списка">
                <CtSelect
                    value={appearance.call_time_orient}
                    ariaLabel="Ориентация выпадающего списка"
                    options={[
                        { value: 'down', label: 'Вниз' },
                        { value: 'up', label: 'Вверх' },
                    ]}
                    onChange={(value) =>
                        onPatch({
                            call_time_orient: value === 'up' ? 'up' : 'down',
                        })
                    }
                />
            </CtField>
        );
    }

    return (
        <MarginSection
            value={{
                margin_left: appearance.call_time_margin_left,
                margin_right: appearance.call_time_margin_right,
                margin_top: appearance.call_time_margin_top,
                margin_bottom: appearance.call_time_margin_bottom,
            }}
            onChange={(patch) =>
                onPatch(
                    Object.fromEntries(
                        Object.entries(patch).map(([key, value]) => [
                            `call_time_${key}`,
                            value,
                        ]),
                    ) as Partial<PopupAppearance>,
                )
            }
        />
    );
}

/** Даты акции по умолчанию: начало сейчас, конец через сутки (как в Calltouch). */
function timerDefaults() {
    const pad = (value: number) => String(value).padStart(2, '0');
    const date = (moment: Date) =>
        `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
    const time = (moment: Date) =>
        `${pad(moment.getHours())}:${pad(moment.getMinutes())}`;
    const start = new Date();
    const end = new Date(start.getTime() + 86_400_000);

    return {
        timer_start_date: date(start),
        timer_start_time: time(start),
        timer_end_date: date(end),
        timer_end_time: time(end),
    };
}

/** Панель «Таймер акции»: состав и порядок настроек как в Calltouch. */
export function TimerPanel({
    appearance,
    onPatch,
    device,
}: {
    appearance: PopupAppearance;
    onPatch: Patch<PopupAppearance>;
    device: 'desktop' | 'mobile';
}) {
    const simple =
        appearance.timer_variant === 'text' ||
        appearance.timer_variant === 'plate';
    const gradient = appearance.timer_gradient;
    const startId = useId();
    const endId = useId();
    const textId = useId();
    const unit = (
        label: string,
        key: 'timer_hours' | 'timer_minutes' | 'timer_seconds',
        locked: boolean,
    ) => (
        <CtCheckbox
            label={label}
            checked={locked ? true : appearance[key]}
            disabled={locked}
            onCheckedChange={(value) => onPatch({ [key]: value })}
        />
    );
    const fallback = timerDefaults();
    const shown = (key: keyof typeof fallback): string =>
        appearance[key] || fallback[key];
    const change = (key: keyof typeof fallback, value: string) =>
        onPatch({
            timer_start_date: shown('timer_start_date'),
            timer_start_time: shown('timer_start_time'),
            timer_end_date: shown('timer_end_date'),
            timer_end_time: shown('timer_end_time'),
            [key]: value,
        });
    const moment = (
        label: string,
        id: string,
        dateKey: 'timer_start_date' | 'timer_end_date',
        timeKey: 'timer_start_time' | 'timer_end_time',
    ) => (
        <>
            <CtField label={`Дата ${label}`} htmlFor={`${id}-date`}>
                <CtInput
                    id={`${id}-date`}
                    type="date"
                    value={shown(dateKey)}
                    onChange={(event) => change(dateKey, event.target.value)}
                />
            </CtField>
            <CtField label={`Время ${label}`} htmlFor={`${id}-time`}>
                <CtInput
                    id={`${id}-time`}
                    type="time"
                    value={shown(timeKey)}
                    onChange={(event) => change(timeKey, event.target.value)}
                />
            </CtField>
        </>
    );

    return (
        <div className="grid pb-4">
            {device === 'desktop' && !appearance.media_file && (
                <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
                    Таймер отображается поверх картинки: включите блок
                    «Картинка» и загрузите изображение.
                </p>
            )}
            <CtSection first>
                <CtField label="Вариант блока" htmlFor="el-timer-variant">
                    <CtSelect
                        id="el-timer-variant"
                        value={appearance.timer_variant}
                        ariaLabel="Вариант блока"
                        options={[
                            { value: 'text', label: 'Простой текстовый' },
                            { value: 'plate', label: 'Таймер на плашке' },
                            { value: 'classic', label: 'Классический' },
                            { value: 'modern', label: 'Современный' },
                        ]}
                        onChange={(value) =>
                            onPatch({
                                timer_variant: [
                                    'text',
                                    'plate',
                                    'classic',
                                    'modern',
                                ].includes(value)
                                    ? (value as PopupAppearance['timer_variant'])
                                    : 'classic',
                            })
                        }
                    />
                </CtField>
            </CtSection>
            <CtSection title="Показывать">
                <div className="grid gap-2">
                    <CtCheckbox label="Дни" checked disabled />
                    {unit('Часы', 'timer_hours', !simple)}
                    {unit('Минуты', 'timer_minutes', !simple)}
                    {unit('Секунды', 'timer_seconds', false)}
                </div>
            </CtSection>
            <CtSection title="Настройка акции" help>
                <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                    {moment(
                        'начала',
                        startId,
                        'timer_start_date',
                        'timer_start_time',
                    )}
                    {moment(
                        'окончания',
                        endId,
                        'timer_end_date',
                        'timer_end_time',
                    )}
                </div>
                <CtCheckbox
                    label="Продлевать акцию автоматически"
                    checked={appearance.timer_extend}
                    onCheckedChange={(timer_extend) =>
                        onPatch({ timer_extend })
                    }
                />
                {simple && (
                    <CtCheckbox
                        label="Показывать нулевые значения"
                        checked={appearance.timer_zero}
                        onCheckedChange={(timer_zero) =>
                            onPatch({ timer_zero })
                        }
                    />
                )}
            </CtSection>
            <CtSection title="Фон таймера">
                <CtCheckbox
                    label="Использовать градиент фона"
                    checked={gradient}
                    onCheckedChange={(timer_gradient) =>
                        onPatch({ timer_gradient })
                    }
                />
                {gradient ? (
                    <>
                        <CtField label="Цвет градиента">
                            <div className="grid grid-cols-2 gap-3">
                                <CtColor
                                    label="Цвет градиента: начало"
                                    color={appearance.timer_color_from.c}
                                    opacity={appearance.timer_color_from.o}
                                    compact
                                    onColor={(c) =>
                                        onPatch({
                                            timer_color_from: {
                                                ...appearance.timer_color_from,
                                                c,
                                            },
                                        })
                                    }
                                    onOpacity={(o) =>
                                        onPatch({
                                            timer_color_from: {
                                                ...appearance.timer_color_from,
                                                o,
                                            },
                                        })
                                    }
                                />
                                <CtColor
                                    label="Цвет градиента: конец"
                                    color={appearance.timer_color_to.c}
                                    opacity={appearance.timer_color_to.o}
                                    compact
                                    onColor={(c) =>
                                        onPatch({
                                            timer_color_to: {
                                                ...appearance.timer_color_to,
                                                c,
                                            },
                                        })
                                    }
                                    onOpacity={(o) =>
                                        onPatch({
                                            timer_color_to: {
                                                ...appearance.timer_color_to,
                                                o,
                                            },
                                        })
                                    }
                                />
                            </div>
                        </CtField>
                        <NumberField
                            label="Угол градиента"
                            value={appearance.timer_angle}
                            min={0}
                            max={360}
                            suffix="°"
                            onChange={(timer_angle) => onPatch({ timer_angle })}
                        />
                    </>
                ) : (
                    <ToneField
                        label="Цвет"
                        value={appearance.timer_color_from}
                        onChange={(timer_color_from) =>
                            onPatch({ timer_color_from })
                        }
                    />
                )}
            </CtSection>
            <CtSection title="Текст таймера">
                <CtField label="Время окончания" htmlFor={textId}>
                    <CtInput
                        id={textId}
                        maxLength={40}
                        value={appearance.timer_text}
                        onChange={(event) =>
                            onPatch({ timer_text: event.target.value })
                        }
                    />
                </CtField>
                <ToneField
                    label="Цвет шрифта"
                    value={appearance.timer_text_color}
                    onChange={(timer_text_color) =>
                        onPatch({ timer_text_color })
                    }
                />
            </CtSection>
            <CtSection title="Расположение таймера">
                {device === 'desktop' ? (
                    <>
                        <CtIconChoice
                            label="Расположение таймера"
                            value={appearance.timer_corner}
                            onChange={(timer_corner) =>
                                onPatch({ timer_corner })
                            }
                            items={[
                                {
                                    value: 'top_left',
                                    label: 'Сверху слева',
                                    icon: <CornerIcon corner="top_left" />,
                                },
                                {
                                    value: 'top_right',
                                    label: 'Сверху справа',
                                    icon: <CornerIcon corner="top_right" />,
                                },
                                {
                                    value: 'bottom_right',
                                    label: 'Снизу справа',
                                    icon: <CornerIcon corner="bottom_right" />,
                                },
                                {
                                    value: 'bottom_left',
                                    label: 'Снизу слева',
                                    icon: <CornerIcon corner="bottom_left" />,
                                },
                            ]}
                        />
                        <div className="grid grid-cols-2 gap-3">
                            <NumberField
                                label="Горизонтальный сдвиг"
                                value={appearance.timer_x}
                                min={0}
                                max={400}
                                onChange={(timer_x) => onPatch({ timer_x })}
                            />
                            <NumberField
                                label="Вертикальный сдвиг"
                                value={appearance.timer_y}
                                min={0}
                                max={400}
                                onChange={(timer_y) => onPatch({ timer_y })}
                            />
                        </div>
                    </>
                ) : (
                    <CtIconChoice
                        label="Расположение таймера"
                        value={appearance.timer_place}
                        onChange={(timer_place) => onPatch({ timer_place })}
                        items={[
                            {
                                value: 'top',
                                label: 'Сверху экрана',
                                icon: <CornerIcon corner="top" />,
                            },
                            {
                                value: 'bottom',
                                label: 'Над формой',
                                icon: <CornerIcon corner="bottom" />,
                            },
                        ]}
                    />
                )}
            </CtSection>
            {device === 'mobile' && (
                <AlignSection
                    title="Выравнивание контента"
                    value={appearance.timer_align}
                    onChange={(timer_align) => onPatch({ timer_align })}
                />
            )}
        </div>
    );
}

function CornerIcon({
    corner,
}: {
    corner:
        | 'top_left'
        | 'top_right'
        | 'bottom_right'
        | 'bottom_left'
        | 'top'
        | 'bottom';
}) {
    const wide = corner === 'top' || corner === 'bottom';
    const top = corner.startsWith('top');
    const left = corner.endsWith('left');
    const width = wide ? 12 : 6;
    const height = wide ? 4 : 6;

    return (
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
            <rect
                x="1.5"
                y="1.5"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.5"
            />
            <rect
                x={wide ? 2 : left ? 2 : 8}
                y={top ? 2 : 14 - height}
                width={width}
                height={height}
                fill="currentColor"
            />
        </svg>
    );
}
