import { SlidersHorizontal, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
    CornerIcon,
    CtButton,
    CtCheckbox,
    CtColor,
    CtField,
    CtIconChoice,
    CtNumber,
    CtSection,
    CtSelect,
    CtTextarea,
    LabeledSelect,
    LockToggle,
    NumberField,
    RadiusIcon,
} from '@/components/widget/ct';
import {
    ILLUSTRATIONS,
    ILLUSTRATION_SIZES,
} from '@/components/widget/illustrations';
import {
    AlignIcon,
    ButtonPanel,
    CallTimeExtras,
    ConsentPanel,
    CopyrightPanel,
    FieldPanel,
    TextPanel,
    TimerPanel,
    alignChoices,
    textPatch,
    textView,
} from '@/components/widget/popup-element-panels';
import { MAX_POPUP_WIDTH, MEDIA_MIN } from '@/components/widget/popup-canvas';
import type { ConfirmView } from '@/components/widget/popup-canvas';
import { ElementList } from '@/components/widget/popup-element-list';
import { liveTargets } from '@/components/widget/popup-live';
import { MediaUpload } from '@/components/widget/popup-media';
import { cn } from '@/lib/utils';
import { FIELD_KEYS } from '@/popups/design';
import type { CustomBlock, FieldDesign, FieldKey } from '@/popups/design';
import { unreachableFields } from '@/popups/form-binding';
import type { FormChoice } from '@/popups/form-binding';
import {
    ConfirmIconPanel,
    ConfirmTimerPanel,
} from '@/components/widget/popup-confirm-panels';
import { confirmClose, withBranding } from '@/popups/launch';
import type {
    CanvasBlock,
    ConfirmBlock,
    PopupAppearance,
    PopupCanvas,
    PopupLaunch,
    ShowScenario,
} from '@/popups/launch';

export const adjustable: { key: CanvasBlock; label: string }[] = [
    { key: 'logo', label: 'Логотип' },
    { key: 'title', label: 'Заголовок' },
    { key: 'subtitle', label: 'Подзаголовок' },
    { key: 'name', label: 'Имя' },
    { key: 'phone', label: 'Телефон' },
    { key: 'email', label: 'E-mail' },
    { key: 'comment', label: 'Комментарий' },
    { key: 'call_time', label: 'Выбор времени звонка' },
    { key: 'department', label: 'Выбор отдела' },
    { key: 'button', label: 'Кнопка' },
    { key: 'consent', label: 'Согласие' },
    { key: 'copyright', label: 'Копирайт' },
];

export const staticBlocks: { key: CanvasBlock; label: string }[] = [
    { key: 'media', label: 'Картинка' },
    { key: 'promo_timer', label: 'Таймер акции' },
    { key: 'image', label: 'Иллюстрация на форме' },
    { key: 'backdrop', label: 'Задний план' },
    { key: 'close', label: 'Кнопка закрытия' },
    { key: 'ad_label', label: 'Маркировка рекламы' },
];

export const blockNames: Record<string, string> = Object.fromEntries(
    [...adjustable, ...staticBlocks].map((block) => [block.key, block.label]),
);

export const lockedBlocks = new Set<CanvasBlock>(['phone', 'button']);

const presets = [
    ['', 'Выберите пресет'],
    ['standard', 'Стандартный'],
    ['minimal', 'Минималистичный'],
    ['round', 'Круглый'],
    ['square', 'Квадратный'],
    ['vertical', 'Прямоугольный Вертикальный'],
    ['horizontal', 'Прямоугольный Горизонтальный'],
    ['horizontal_image', 'Горизонтальный с картинкой'],
    ['image_background', 'С картинкой и фоном'],
] as const;

const formPositions = [
    { value: 'left', label: 'Слева по центру', x: 1, y: 6 },
    { value: 'bottom-left', label: 'Снизу слева', x: 1, y: 10 },
    { value: 'center', label: 'По центру', x: 5, y: 6 },
    { value: 'bottom-right', label: 'Снизу справа', x: 10, y: 10 },
    { value: 'bottom-center', label: 'Снизу по центру', x: 5, y: 10 },
] as const;

function PositionIcon({ x, y }: { x: number; y: number }) {
    return (
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
            <rect
                x="1.5"
                y="1.5"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                opacity=".55"
            />
            <rect x={x} y={y} width="5" height="4.5" fill="currentColor" />
        </svg>
    );
}

/** Подсказка под выбором формы: заявка не сохранится или поле формы не показано на попапе. */
function formWarning(
    forms: FormChoice[],
    formId: string,
    canvas: PopupCanvas,
): string | null {
    if (formId === '') {
        return 'Без формы заявки с попапа не сохраняются: выберите форму.';
    }

    const fields = forms.find((choice) => choice.value === formId)?.fields;

    if (!fields) {
        return null;
    }

    const missing = new Set([
        ...unreachableFields(
            fields,
            liveTargets(canvas.appearance, canvas.desktop_blocks),
            canvas.desktop_blocks.consent,
        ),
        ...unreachableFields(
            fields,
            liveTargets(canvas.appearance_mobile, canvas.mobile_blocks),
            canvas.mobile_blocks.consent,
        ),
    ]);

    return missing.size === 0
        ? null
        : `Обязательные поля формы не показаны на попапе: ${[...missing].join(', ')}. Включите их или сделайте необязательными в форме, иначе заявка не отправится.`;
}
export function DataPanel({
    formId,
    forms,
    launch,
    device,
    onForm,
    onLaunch,
    onPreset,
    branding,
    onToggle,
    onSelect,
}: {
    formId: string;
    forms: FormChoice[];
    launch: PopupLaunch;
    device: 'desktop' | 'mobile';
    /** Тариф без права убрать копирайт: он обязателен на форме. */
    branding: boolean;
    onForm: (value: string) => void;
    onLaunch: (launch: PopupLaunch) => void;
    onPreset: (preset: string) => void;
    onToggle: (key: CanvasBlock) => void;
    onSelect: (key: string) => void;
}) {
    const canvas = launch.canvas;
    const appearance =
        device === 'desktop' ? canvas.appearance : canvas.appearance_mobile;
    const blocks = withBranding(
        device === 'desktop' ? canvas.desktop_blocks : canvas.mobile_blocks,
        branding,
    );
    const scenario =
        device === 'desktop' ? canvas.desktop_scenario : canvas.mobile_scenario;

    const formNote = formWarning(forms, formId, canvas);

    function setCanvas(next: PopupCanvas, extra: Partial<PopupLaunch> = {}) {
        onLaunch({ ...launch, ...extra, canvas: next });
    }

    function setAppearance(patch: Partial<PopupAppearance>) {
        setCanvas({
            ...canvas,
            [device === 'desktop' ? 'appearance' : 'appearance_mobile']: {
                ...appearance,
                ...patch,
            },
        });
    }

    function setScenario(value: ShowScenario) {
        const field =
            device === 'desktop' ? 'desktop_scenario' : 'mobile_scenario';
        const extra: Partial<PopupLaunch> =
            device === 'desktop' ? { auto_show: value } : {};

        if (
            device === 'desktop' &&
            (value === 'once_session' || value === 'periodic') &&
            launch.delay_seconds === 8
        ) {
            extra.delay_seconds = 25;
        }

        if (value === 'custom' && launch.shows.length === 0) {
            extra.shows = [{ delay_seconds: 30 }];
        }

        setCanvas({ ...canvas, [field]: value }, extra);
    }

    return (
        <div className="pb-4">
            <div className="grid gap-4 pb-5">
                <LabeledSelect
                    label="Сценарий показа формы"
                    help
                    value={scenario}
                    onChange={(value) => setScenario(value as ShowScenario)}
                >
                    <option value="auto">Расчёт времени автоматически</option>
                    <option value="once_session">
                        Показ формы один раз за сессию
                    </option>
                    <option value="periodic">
                        Периодический показ формы за сессию
                    </option>
                    <option value="custom">
                        Индивидуальный показ формы за сессию
                    </option>
                    <option value="off">
                        Отключение автоматического показа формы
                    </option>
                </LabeledSelect>
                {(scenario === 'once_session' || scenario === 'periodic') && (
                    <CtField
                        label={
                            scenario === 'once_session'
                                ? 'Показать форму через'
                                : 'Показывать форму каждые'
                        }
                        help
                        className="w-52"
                    >
                        <CtNumber
                            value={
                                scenario === 'periodic'
                                    ? launch.period_seconds
                                    : launch.delay_seconds
                            }
                            min={scenario === 'periodic' ? 10 : 0}
                            max={300}
                            suffix="сек"
                            ariaLabel={
                                scenario === 'once_session'
                                    ? 'Показать форму через'
                                    : 'Показывать форму каждые'
                            }
                            onChange={(value) =>
                                onLaunch({
                                    ...launch,
                                    [scenario === 'periodic'
                                        ? 'period_seconds'
                                        : 'delay_seconds']: value,
                                })
                            }
                        />
                    </CtField>
                )}
                {scenario === 'custom' && (
                    <div className="grid gap-2">
                        <p className="text-sm text-muted-foreground">
                            Номер показа / Время ожидания до показа
                        </p>
                        {launch.shows.map((show, index) => (
                            <div
                                key={index}
                                className="flex items-center gap-2"
                            >
                                <span className="w-16 shrink-0 text-sm">
                                    {index + 1}-й показ
                                </span>
                                <CtNumber
                                    className="w-28"
                                    value={show.delay_seconds}
                                    min={0}
                                    max={300}
                                    suffix="сек"
                                    ariaLabel={`${index + 1}-й показ`}
                                    onChange={(value) =>
                                        onLaunch({
                                            ...launch,
                                            shows: launch.shows.map(
                                                (item, itemIndex) =>
                                                    itemIndex === index
                                                        ? {
                                                              delay_seconds:
                                                                  value,
                                                          }
                                                        : item,
                                            ),
                                        })
                                    }
                                />
                                <button
                                    type="button"
                                    aria-label="Удалить показ"
                                    className="text-muted-foreground hover:text-destructive"
                                    onClick={() =>
                                        onLaunch({
                                            ...launch,
                                            shows: launch.shows.filter(
                                                (_, itemIndex) =>
                                                    itemIndex !== index,
                                            ),
                                        })
                                    }
                                >
                                    <Trash2 className="size-4" />
                                </button>
                            </div>
                        ))}
                        <div>
                            <CtButton
                                tone="sand"
                                onClick={() =>
                                    onLaunch({
                                        ...launch,
                                        shows: [
                                            ...launch.shows,
                                            { delay_seconds: 30 },
                                        ],
                                    })
                                }
                            >
                                + Добавить показ
                            </CtButton>
                        </div>
                    </div>
                )}
                <CtField label="Пресет" help>
                    <CtSelect
                        value={canvas.preset}
                        ariaLabel="Пресет"
                        placeholder="Выберите пресет"
                        options={presets
                            .filter(([value]) => value !== '')
                            .map(([value, label]) => ({ value, label }))}
                        onChange={onPreset}
                    />
                </CtField>
                <LabeledSelect
                    id="popup-form"
                    label="Форма заявки"
                    value={formId}
                    onChange={onForm}
                >
                    <option value="">Без формы</option>
                    {forms.map((choice) => (
                        <option key={choice.value} value={choice.value}>
                            {choice.label}
                        </option>
                    ))}
                </LabeledSelect>
                {formNote && (
                    <p
                        role="status"
                        className="text-xs leading-snug text-amber-700"
                    >
                        {formNote}
                    </p>
                )}
            </div>
            <ElementList
                device={device}
                blocks={blocks}
                appearance={appearance}
                lockedBlocks={lockedBlocks}
                branding={branding}
                onToggle={onToggle}
                onAppearance={setAppearance}
                onSelect={onSelect}
            />
            <CtSection title="Внешний вид">
                {device === 'desktop' && (
                    <CtField label="Расположение формы на экране">
                        <CtIconChoice
                            label="Расположение формы на экране"
                            value={canvas.position}
                            onChange={(position) =>
                                setCanvas({ ...canvas, position })
                            }
                            items={formPositions.map((item) => ({
                                value: item.value,
                                label: item.label,
                                icon: <PositionIcon x={item.x} y={item.y} />,
                            }))}
                        />
                    </CtField>
                )}
                <div className="grid grid-cols-2 gap-3">
                    <NumberField
                        label="Ширина формы"
                        value={canvas.width}
                        min={260}
                        max={1200}
                        onChange={(width) => setCanvas({ ...canvas, width })}
                    />
                    <NumberField
                        label="Высота формы"
                        value={appearance.height}
                        min={92}
                        max={600}
                        badge={appearance.height_auto ? 'Авто' : undefined}
                        onBadge={() =>
                            setAppearance({
                                height_auto: !appearance.height_auto,
                            })
                        }
                        onChange={(height) =>
                            setAppearance({ height, height_auto: false })
                        }
                    />
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-2">
                        <NumberField
                            label="Скругление формы"
                            value={canvas.radius}
                            min={0}
                            max={40}
                            onChange={(radius) =>
                                setCanvas({ ...canvas, radius })
                            }
                        />
                        <RadiusPresets
                            label="Форма углов формы"
                            value={canvas.radius}
                            onChange={(radius) =>
                                setCanvas({ ...canvas, radius })
                            }
                        />
                    </div>
                    <div className="grid gap-2">
                        <NumberField
                            label="Скругление элементов"
                            value={canvas.element_radius}
                            min={0}
                            max={40}
                            onChange={(element_radius) =>
                                setCanvas({ ...canvas, element_radius })
                            }
                        />
                        <RadiusPresets
                            label="Форма углов элементов"
                            value={canvas.element_radius}
                            onChange={(element_radius) =>
                                setCanvas({ ...canvas, element_radius })
                            }
                        />
                    </div>
                </div>
            </CtSection>
            <CtSection title="Фон">
                <CtCheckbox
                    label="Использовать градиент фона"
                    checked={appearance.gradient}
                    onCheckedChange={(gradient) => setAppearance({ gradient })}
                />
                <CtField label="Цвет фона">
                    <CtColor
                        label="Цвет фона"
                        color={appearance.color_from}
                        opacity={appearance.opacity_from}
                        onColor={(color_from) => setAppearance({ color_from })}
                        onOpacity={(opacity_from) =>
                            setAppearance({ opacity_from })
                        }
                    />
                </CtField>
                {appearance.gradient && (
                    <>
                        <CtField label="Второй цвет градиента">
                            <CtColor
                                label="Второй цвет градиента"
                                color={appearance.color_to}
                                opacity={appearance.opacity_to}
                                onColor={(color_to) =>
                                    setAppearance({ color_to })
                                }
                                onOpacity={(opacity_to) =>
                                    setAppearance({ opacity_to })
                                }
                            />
                        </CtField>
                        <NumberField
                            label="Угол градиента"
                            value={appearance.angle}
                            min={0}
                            max={360}
                            suffix="°"
                            onChange={(angle) => setAppearance({ angle })}
                        />
                    </>
                )}
                <CtField label="Цвет обводки">
                    <CtColor
                        label="Цвет обводки"
                        color={appearance.border_color}
                        opacity={appearance.border_opacity}
                        onColor={(border_color) =>
                            setAppearance({ border_color })
                        }
                        onOpacity={(border_opacity) =>
                            setAppearance({ border_opacity })
                        }
                    />
                </CtField>
                <NumberField
                    label="Толщина обводки"
                    value={appearance.border_width}
                    min={0}
                    max={20}
                    onChange={(border_width) => setAppearance({ border_width })}
                />
                <MediaUpload
                    label="Фоновое изображение формы"
                    help
                    variant="input"
                    hint={false}
                    value={appearance.background_file}
                    onChange={(background_file) =>
                        setAppearance({ background_file })
                    }
                />
            </CtSection>
            <CtSection>
                <CtField label="Цветовая тема" help>
                    <CtSelect
                        value={appearance.theme}
                        ariaLabel="Цветовая тема"
                        options={[
                            { value: 'light', label: 'Светлая тема' },
                            { value: 'dark', label: 'Тёмная тема' },
                        ]}
                        onChange={(theme) =>
                            setAppearance({
                                theme: theme === 'dark' ? 'dark' : 'light',
                            })
                        }
                    />
                </CtField>
                <p className="flex gap-2 text-sm text-muted-foreground">
                    <span aria-hidden="true" className="text-[#E8A33D]">
                        ▲
                    </span>
                    Некоторые элементы не наследуют цветовую тему, потому что
                    для них заданы индивидуальные настройки цветов
                </p>
            </CtSection>
            <CtSection title="Шрифты" help>
                <p className="flex h-8 items-center bg-muted px-2 text-sm">
                    Arial
                </p>
                <div>
                    <CtButton
                        tone="brown"
                        disabled
                        title="Загрузка своих шрифтов пока недоступна"
                    >
                        + Добавить шрифт
                    </CtButton>
                </div>
                <CtField label="Шрифт по умолчанию">
                    <CtSelect
                        value="arial"
                        options={[{ value: 'arial', label: 'Arial' }]}
                        ariaLabel="Шрифт по умолчанию"
                        onChange={() => undefined}
                    />
                </CtField>
            </CtSection>
            <CtSection title="Отступы внутри формы">
                <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                    {(
                        [
                            ['pad_left', 'Левый'],
                            ['pad_right', 'Правый'],
                            ['pad_top', 'Верхний'],
                            ['pad_bottom', 'Нижний'],
                        ] as const
                    ).map(([key, label]) => (
                        <NumberField
                            key={key}
                            label={label}
                            value={appearance[key]}
                            min={0}
                            max={80}
                            onChange={(value) =>
                                setAppearance({ [key]: value })
                            }
                        />
                    ))}
                </div>
            </CtSection>
        </div>
    );
}

function RadiusPresets({
    label,
    value,
    onChange,
}: {
    label: string;
    value: number;
    onChange: (value: number) => void;
}) {
    return (
        <CtIconChoice
            label={label}
            value={value <= 0 ? 'square' : value >= 30 ? 'round' : 'soft'}
            onChange={(kind) =>
                onChange(kind === 'square' ? 0 : kind === 'soft' ? 12 : 40)
            }
            items={[
                {
                    value: 'square',
                    label: 'Без скругления',
                    icon: <RadiusIcon kind="square" />,
                },
                {
                    value: 'soft',
                    label: 'Мягкие углы',
                    icon: <RadiusIcon kind="soft" />,
                },
                {
                    value: 'round',
                    label: 'Сильное скругление',
                    icon: <RadiusIcon kind="round" />,
                },
            ]}
        />
    );
}

const CONFIRM_ADJUSTABLE: Record<ConfirmView, ConfirmBlock[]> = {
    notice: ['icon', 'timer', 'title', 'subtitle'],
    replace: [
        'icon',
        'timer',
        'title',
        'subtitle',
        'logo',
        'button',
        'copyright',
    ],
    mobile: ['icon', 'title', 'subtitle', 'button', 'copyright'],
};

const CONFIRM_STATIC: Record<ConfirmView, ConfirmBlock[]> = {
    notice: ['close'],
    replace: ['media', 'background', 'close'],
    mobile: ['media', 'close'],
};

export const CONFIRM_LABELS: Record<ConfirmBlock, string> = {
    icon: 'Иконка',
    timer: 'Таймер',
    title: 'Заголовок',
    subtitle: 'Подзаголовок',
    logo: 'Логотип',
    button: 'Кнопка',
    copyright: 'Копирайт',
    media: 'Картинка',
    background: 'Задний план',
    close: 'Кнопка закрытия',
};

const mobilePlaces = [
    { value: 'top', label: 'Сверху', y: 1 },
    { value: 'bottom', label: 'Снизу', y: 10 },
] as const;

/** Общие настройки подтверждения заявки для выбранного вида и устройства. */
export function ConfirmationPanel({
    canvas,
    design,
    view,
    onCanvas,
    onDesign,
    onSelect,
}: {
    canvas: PopupCanvas;
    design: PopupAppearance;
    view: ConfirmView;
    onCanvas: (canvas: PopupCanvas) => void;
    onDesign: (patch: Partial<PopupAppearance>) => void;
    onSelect: (key: string) => void;
}) {
    const on = design.confirm_on;
    const mobile = view === 'mobile';
    const replace = view === 'replace';
    const close = confirmClose(design);
    const toggle = (key: ConfirmBlock) =>
        onDesign({ confirm_on: { ...on, [key]: !on[key] } });
    const row = (key: ConfirmBlock) => {
        // Иконка и таймер занимают одно место: включить второй можно, выключив первый.
        const other =
            key === 'icon' ? 'timer' : key === 'timer' ? 'icon' : null;
        const blocked = other !== null && on[other] && !on[key];

        return (
            <li
                key={key}
                className="group flex min-h-7 items-center gap-1 pr-1 pl-5 hover:bg-accent"
            >
                <CtCheckbox
                    label={CONFIRM_LABELS[key]}
                    hint={
                        blocked && other
                            ? `Включен элемент «${CONFIRM_LABELS[other]}»`
                            : undefined
                    }
                    checked={on[key]}
                    disabled={blocked || key === 'close'}
                    onCheckedChange={() => toggle(key)}
                />
                <button
                    type="button"
                    aria-label={`Настроить: ${CONFIRM_LABELS[key]}`}
                    className="ml-auto flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100"
                    onClick={() => onSelect(key)}
                >
                    Настроить
                    <SlidersHorizontal
                        className="size-3.5"
                        aria-hidden="true"
                    />
                </button>
            </li>
        );
    };

    return (
        <div className="pb-4">
            <div className="grid gap-4 pb-5">
                {!mobile && (
                    <LabeledSelect
                        label="Вид подтверждения"
                        value={canvas.confirmation_kind}
                        onChange={(confirmation_kind) =>
                            onCanvas({
                                ...canvas,
                                confirmation_kind:
                                    confirmation_kind === 'replace'
                                        ? 'replace'
                                        : 'notice',
                            })
                        }
                    >
                        <option value="notice">Уведомление</option>
                        <option value="replace">На форме</option>
                    </LabeledSelect>
                )}
                <LabeledSelect
                    label="Сценарий закрытия формы"
                    value={design.confirm_close_scenario}
                    onChange={(confirm_close_scenario) =>
                        onDesign({
                            confirm_close_scenario:
                                confirm_close_scenario === 'manual'
                                    ? 'manual'
                                    : 'auto',
                        })
                    }
                >
                    <option value="auto">Автоматически</option>
                    <option value="manual">Вручную</option>
                </LabeledSelect>
                {close.auto && (
                    <CtField label="Закрывать форму через" className="w-52">
                        <CtNumber
                            value={close.seconds}
                            min={1}
                            max={60}
                            suffix="сек"
                            ariaLabel="Закрывать форму через"
                            disabled={on.timer}
                            onChange={(confirm_close_after) =>
                                onDesign({ confirm_close_after })
                            }
                        />
                    </CtField>
                )}
            </div>
            <CtSection title="Элементы на форме" help>
                <p className="-mb-2 pl-5 text-sm text-muted-foreground">
                    Регулируемые блоки
                </p>
                <ul className="grid gap-1" aria-label="Регулируемые блоки">
                    {CONFIRM_ADJUSTABLE[view].map(row)}
                </ul>
                <p className="-mb-2 pl-5 text-sm text-muted-foreground">
                    Статичные блоки
                </p>
                <ul className="grid gap-1" aria-label="Статичные блоки">
                    {CONFIRM_STATIC[view].map(row)}
                </ul>
            </CtSection>
            <CtSection title="Внешний вид">
                {mobile && (
                    <CtField label="Расположение формы на экране">
                        <CtIconChoice
                            label="Расположение формы на экране"
                            value={
                                design.confirm_place === 'top'
                                    ? 'top'
                                    : 'bottom'
                            }
                            onChange={(confirm_place) =>
                                onDesign({ confirm_place })
                            }
                            items={mobilePlaces.map((item) => ({
                                value: item.value,
                                label: item.label,
                                icon: <PositionIcon x={5} y={item.y} />,
                            }))}
                        />
                    </CtField>
                )}
                {replace && (
                    <CtField label="Расположение формы на экране">
                        <CtIconChoice
                            label="Расположение формы на экране"
                            value={
                                design.confirm_place === 'top' ||
                                design.confirm_place === 'bottom'
                                    ? 'bottom-right'
                                    : design.confirm_place
                            }
                            onChange={(confirm_place) =>
                                onDesign({ confirm_place })
                            }
                            items={formPositions.map((item) => ({
                                value: item.value,
                                label: item.label,
                                icon: <PositionIcon x={item.x} y={item.y} />,
                            }))}
                        />
                    </CtField>
                )}
                {!mobile && (
                    <div className="grid grid-cols-2 gap-3">
                        <NumberField
                            label="Ширина"
                            value={design.confirm_width}
                            min={180}
                            max={640}
                            onChange={(confirm_width) =>
                                onDesign({ confirm_width })
                            }
                        />
                        <NumberField
                            label="Высота"
                            value={design.confirm_height}
                            min={80}
                            max={800}
                            badge={
                                design.confirm_height_auto ? 'Авто' : undefined
                            }
                            onBadge={() =>
                                onDesign({
                                    confirm_height_auto:
                                        !design.confirm_height_auto,
                                })
                            }
                            onChange={(confirm_height) =>
                                onDesign({
                                    confirm_height,
                                    confirm_height_auto: false,
                                })
                            }
                        />
                    </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-2">
                        <NumberField
                            label="Скругление формы"
                            value={design.confirm_radius}
                            min={0}
                            max={40}
                            onChange={(confirm_radius) =>
                                onDesign({ confirm_radius })
                            }
                        />
                        <RadiusPresets
                            label="Форма углов формы"
                            value={design.confirm_radius}
                            onChange={(confirm_radius) =>
                                onDesign({ confirm_radius })
                            }
                        />
                    </div>
                    {view !== 'notice' && (
                        <div className="grid gap-2">
                            <NumberField
                                label="Скругление элементов"
                                value={design.confirm_element_radius}
                                min={0}
                                max={40}
                                onChange={(confirm_element_radius) =>
                                    onDesign({ confirm_element_radius })
                                }
                            />
                            <RadiusPresets
                                label="Форма углов элементов"
                                value={design.confirm_element_radius}
                                onChange={(confirm_element_radius) =>
                                    onDesign({ confirm_element_radius })
                                }
                            />
                        </div>
                    )}
                </div>
            </CtSection>
            <CtSection title="Фон">
                <CtCheckbox
                    label="Использовать градиент фона"
                    checked={design.gradient}
                    onCheckedChange={(gradient) => onDesign({ gradient })}
                />
                <CtField
                    label={design.gradient ? 'Цвет градиента' : 'Цвет фона'}
                >
                    <div className="grid grid-cols-2 gap-3">
                        <CtColor
                            label="Цвет фона"
                            color={design.color_from}
                            opacity={design.opacity_from}
                            compact
                            onColor={(color_from) => onDesign({ color_from })}
                            onOpacity={(opacity_from) =>
                                onDesign({ opacity_from })
                            }
                        />
                        {design.gradient && (
                            <CtColor
                                label="Второй цвет градиента"
                                color={design.color_to}
                                opacity={design.opacity_to}
                                compact
                                onColor={(color_to) => onDesign({ color_to })}
                                onOpacity={(opacity_to) =>
                                    onDesign({ opacity_to })
                                }
                            />
                        )}
                    </div>
                </CtField>
                {design.gradient && (
                    <NumberField
                        label="Угол градиента"
                        value={design.angle}
                        min={0}
                        max={360}
                        suffix="°"
                        onChange={(angle) => onDesign({ angle })}
                    />
                )}
                <CtField label="Цвет обводки">
                    <CtColor
                        label="Цвет обводки"
                        color={design.border_color}
                        opacity={design.border_opacity}
                        onColor={(border_color) => onDesign({ border_color })}
                        onOpacity={(border_opacity) =>
                            onDesign({ border_opacity })
                        }
                    />
                </CtField>
                <NumberField
                    label="Толщина обводки"
                    value={design.border_width}
                    min={0}
                    max={20}
                    onChange={(border_width) => onDesign({ border_width })}
                />
                {replace && (
                    <MediaUpload
                        label="Фоновое изображение формы"
                        help
                        variant="input"
                        hint={false}
                        value={design.background_file}
                        onChange={(background_file) =>
                            onDesign({ background_file })
                        }
                    />
                )}
            </CtSection>
            <CtSection title="Шрифты" help>
                <p className="flex h-8 items-center bg-muted px-2 text-sm">
                    Arial
                </p>
                <CtField label="Шрифт по умолчанию">
                    <CtSelect
                        value="arial"
                        options={[{ value: 'arial', label: 'Arial' }]}
                        ariaLabel="Шрифт по умолчанию"
                        onChange={() => undefined}
                    />
                </CtField>
            </CtSection>
            <CtSection title="Отступы внутри формы">
                <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                    {(
                        [
                            ['pad_left', 'Левый'],
                            ['pad_right', 'Правый'],
                            ['pad_top', 'Верхний'],
                            ['pad_bottom', 'Нижний'],
                        ] as const
                    ).map(([key, label]) => (
                        <NumberField
                            key={key}
                            label={label}
                            value={design[key]}
                            min={0}
                            max={80}
                            onChange={(value) => onDesign({ [key]: value })}
                        />
                    ))}
                </div>
            </CtSection>
        </div>
    );
}

function VerticalIcon({ side }: { side: 'top' | 'center' | 'bottom' }) {
    return (
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
            <rect
                x="3"
                y={side === 'top' ? 1 : side === 'center' ? 5.5 : 10}
                width="10"
                height="5"
                fill="currentColor"
            />
        </svg>
    );
}

function CornerChoice({
    label,
    value,
    onChange,
}: {
    label: string;
    value: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    onChange: (
        value: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right',
    ) => void;
}) {
    return (
        <CtIconChoice
            label={label}
            value={value}
            onChange={onChange}
            items={(
                [
                    ['top-left', 'Сверху слева'],
                    ['top-right', 'Сверху справа'],
                    ['bottom-left', 'Снизу слева'],
                    ['bottom-right', 'Снизу справа'],
                ] as const
            ).map(([corner, text]) => ({
                value: corner,
                label: text,
                icon: <CornerIcon corner={corner} />,
            }))}
        />
    );
}

export function ElementPanel({
    selected: pickedKey,
    confirm,
    title,
    text,
    appearance,
    onTitle,
    onText,
    onAppearance,
    onClose,
    device,
    formWidth,
    formHeight,
}: {
    device: 'desktop' | 'mobile';
    formWidth: number;
    formHeight: number;
    selected: string;
    /** Подтверждение заявки: панели работают с его собственным оформлением. */
    confirm?: ConfirmView;
    title: string;
    text: string;
    appearance: PopupAppearance;
    onTitle: (value: string) => void;
    onText: (value: string) => void;
    onAppearance: (appearance: PopupAppearance) => void;
    onClose: () => void;
}) {
    const selected =
        confirm && pickedKey === 'background' ? 'backdrop' : pickedKey;
    const [locked, setLocked] = useState({ image: true, backdrop: true });
    const patch = (next: Partial<PopupAppearance>) =>
        onAppearance({ ...appearance, ...next });

    const setField = (key: FieldKey, next: Partial<FieldDesign>) =>
        patch({
            fields: {
                ...appearance.fields,
                [key]: { ...appearance.fields[key], ...next },
            },
        });
    const applyToAll = (source: FieldKey) => {
        const origin = appearance.fields[source];
        const own = [
            'label_text',
            'placeholder',
            'required',
            'options',
            'orient',
            'margin_left',
            'margin_right',
            'margin_top',
            'margin_bottom',
        ] as const;
        const fields = { ...appearance.fields };

        for (const key of FIELD_KEYS) {
            if (key === source) {
                continue;
            }

            const target = { ...origin, ...fields[key] };

            fields[key] = {
                ...origin,
                ...Object.fromEntries(own.map((name) => [name, target[name]])),
            } as FieldDesign;
        }

        patch({ fields });
    };

    if (selected === 'title' || selected === 'subtitle') {
        return (
            <TextPanel
                label={
                    selected === 'title'
                        ? 'Текст заголовка'
                        : 'Текст подзаголовка'
                }
                text={selected === 'title' ? title : text}
                maxLength={selected === 'title' ? 160 : 2000}
                design={textView(appearance, selected)}
                onText={selected === 'title' ? onTitle : onText}
                onDesign={(next) => patch(textPatch(selected, next))}
                centered={confirm === 'mobile'}
            />
        );
    }

    if ((FIELD_KEYS as readonly string[]).includes(selected)) {
        const key = selected as FieldKey;

        return (
            <FieldPanel
                design={appearance.fields[key]}
                kind={key === 'department' ? 'department' : 'field'}
                locked={key === 'phone'}
                onDesign={(next) => setField(key, next)}
                onApplyAll={() => applyToAll(key)}
            />
        );
    }

    const custom = appearance.custom.find((block) => block.id === selected);

    if (custom) {
        const setCustom = (next: Partial<CustomBlock>) =>
            patch({
                custom: appearance.custom.map((block) =>
                    block.id === custom.id ? { ...block, ...next } : block,
                ),
            });
        const remove = () => {
            patch({
                custom: appearance.custom.filter(
                    (block) => block.id !== custom.id,
                ),
                order: appearance.order.filter((key) => key !== custom.id),
            });
            onClose();
        };

        return custom.kind === 'text' ? (
            <div className="grid gap-4">
                <TextPanel
                    label="Текст блока"
                    text={custom.text.text}
                    maxLength={500}
                    design={custom.text}
                    onText={(value) =>
                        setCustom({ text: { ...custom.text, text: value } })
                    }
                    onDesign={(next) =>
                        setCustom({ text: { ...custom.text, ...next } })
                    }
                />
                <button
                    type="button"
                    className="inline-flex w-fit items-center gap-1.5 pb-4 text-sm text-muted-foreground hover:text-destructive"
                    onClick={remove}
                >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Удалить блок
                </button>
            </div>
        ) : (
            <FieldPanel
                design={custom.field}
                kind={custom.kind === 'select' ? 'select' : 'input'}
                onDesign={(next) =>
                    setCustom({ field: { ...custom.field, ...next } })
                }
                onRemove={remove}
            />
        );
    }

    if (selected === 'button') {
        return (
            <ButtonPanel
                appearance={appearance}
                onPatch={patch}
                confirm={
                    confirm
                        ? confirm === 'mobile'
                            ? 'mobile'
                            : 'desktop'
                        : undefined
                }
            />
        );
    }

    if (selected === 'icon' && confirm) {
        return (
            <ConfirmIconPanel
                appearance={appearance}
                onPatch={patch}
                margins={confirm !== 'notice'}
            />
        );
    }

    if (selected === 'timer' && confirm) {
        return <ConfirmTimerPanel appearance={appearance} onPatch={patch} />;
    }

    if (selected === 'consent') {
        return <ConsentPanel appearance={appearance} onPatch={patch} />;
    }

    if (selected === 'copyright') {
        return <CopyrightPanel appearance={appearance} onPatch={patch} />;
    }

    if (selected === 'promo_timer') {
        return (
            <TimerPanel
                appearance={appearance}
                onPatch={patch}
                device={device}
            />
        );
    }

    if (selected === 'call_time') {
        const row = appearance.call_time_variant === 'row';

        return (
            <div className="grid gap-4 pb-4">
                <CtField label="Вариант блока" htmlFor="el-call-variant">
                    <CtSelect
                        id="el-call-variant"
                        value={appearance.call_time_variant}
                        ariaLabel="Вариант блока"
                        options={[
                            { value: 'bullets', label: 'Буллеты' },
                            { value: 'row', label: 'Строка' },
                        ]}
                        onChange={(call_time_variant) =>
                            patch({
                                call_time_variant:
                                    call_time_variant === 'row'
                                        ? 'row'
                                        : 'bullets',
                            })
                        }
                    />
                </CtField>
                <CallTimeExtras
                    appearance={appearance}
                    onPatch={patch}
                    part="orient"
                />
                <CtSection title="Настройки">
                    <CtField label="Шрифт">
                        <CtSelect
                            value="default"
                            ariaLabel="Шрифт"
                            options={[
                                { value: 'default', label: 'По умолчанию' },
                            ]}
                            onChange={() => undefined}
                        />
                    </CtField>
                    <div className="grid grid-cols-2 gap-3">
                        <NumberField
                            label="Размер"
                            value={appearance.call_time_size}
                            min={8}
                            max={32}
                            onChange={(call_time_size) =>
                                patch({ call_time_size })
                            }
                        />
                        <NumberField
                            label="Строка"
                            value={appearance.call_time_line}
                            min={8}
                            max={48}
                            onChange={(call_time_line) =>
                                patch({ call_time_line })
                            }
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <CtField label="Цвет шрифта">
                            <CtColor
                                label="Цвет шрифта"
                                color={appearance.call_time_color}
                                showOpacity={false}
                                onColor={(call_time_color) =>
                                    patch({ call_time_color })
                                }
                            />
                        </CtField>
                        <CtField label={row ? 'Цвет ссылки' : 'Цвет буллетов'}>
                            <CtColor
                                label={row ? 'Цвет ссылки' : 'Цвет буллетов'}
                                color={
                                    row
                                        ? appearance.call_time_link_color
                                        : appearance.call_time_bullet_color
                                }
                                showOpacity={false}
                                onColor={(color) =>
                                    patch(
                                        row
                                            ? { call_time_link_color: color }
                                            : { call_time_bullet_color: color },
                                    )
                                }
                            />
                        </CtField>
                    </div>
                </CtSection>
                <CtSection title="Выравнивание в блоке">
                    <CtIconChoice
                        label="Выравнивание в блоке"
                        value={appearance.call_time_align}
                        onChange={(call_time_align) =>
                            patch({ call_time_align })
                        }
                        items={alignChoices.map((item) => ({
                            value: item.value,
                            label: item.label,
                            icon: <AlignIcon side={item.value} />,
                        }))}
                    />
                </CtSection>
                <CallTimeExtras
                    appearance={appearance}
                    onPatch={patch}
                    part="margins"
                />
            </div>
        );
    }

    if (selected === 'image') {
        const ratio =
            appearance.illustration_height > 0
                ? appearance.illustration_width / appearance.illustration_height
                : 1;

        return (
            <div className="grid gap-4 pb-4">
                <CtField label="Иллюстрация" htmlFor="el-illustration">
                    <CtSelect
                        id="el-illustration"
                        value={appearance.illustration_kind}
                        ariaLabel="Иллюстрация"
                        options={[...ILLUSTRATIONS].map((item) => ({
                            value: item.value,
                            label: item.label,
                        }))}
                        onChange={(value) => {
                            const illustration_kind =
                                value as PopupAppearance['illustration_kind'];

                            patch({
                                illustration_kind,
                                ...(illustration_kind === 'upload'
                                    ? {}
                                    : {
                                          illustration_width:
                                              ILLUSTRATION_SIZES[
                                                  illustration_kind
                                              ].width,
                                          illustration_height:
                                              ILLUSTRATION_SIZES[
                                                  illustration_kind
                                              ].height,
                                      }),
                            });
                        }}
                    />
                </CtField>
                {appearance.illustration_kind === 'upload' && (
                    <MediaUpload
                        value={appearance.illustration_file}
                        onChange={(illustration_file) =>
                            patch({ illustration_file })
                        }
                    />
                )}
                <div className="flex items-start gap-2">
                    <NumberField
                        label="Ширина"
                        value={appearance.illustration_width}
                        min={10}
                        max={600}
                        onChange={(illustration_width) =>
                            patch({
                                illustration_width,
                                ...(locked.image
                                    ? {
                                          illustration_height: Math.max(
                                              10,
                                              Math.round(
                                                  illustration_width / ratio,
                                              ),
                                          ),
                                      }
                                    : {}),
                            })
                        }
                    />
                    <LockToggle
                        locked={locked.image}
                        onChange={(value) =>
                            setLocked({ ...locked, image: value })
                        }
                    />
                    <NumberField
                        label="Высота"
                        value={appearance.illustration_height}
                        min={10}
                        max={600}
                        onChange={(illustration_height) =>
                            patch({
                                illustration_height,
                                ...(locked.image
                                    ? {
                                          illustration_width: Math.max(
                                              10,
                                              Math.round(
                                                  illustration_height * ratio,
                                              ),
                                          ),
                                      }
                                    : {}),
                            })
                        }
                    />
                </div>
                <NumberField
                    label="Непрозрачность"
                    value={appearance.illustration_opacity}
                    min={0}
                    max={100}
                    suffix="%"
                    onChange={(illustration_opacity) =>
                        patch({ illustration_opacity })
                    }
                />
                <CtSection title="Расположение иллюстрации">
                    <CornerChoice
                        label="Расположение иллюстрации"
                        value={appearance.illustration_corner}
                        onChange={(illustration_corner) =>
                            patch({ illustration_corner })
                        }
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <NumberField
                            label="Горизонтальный сдвиг"
                            value={appearance.illustration_x}
                            min={-400}
                            max={400}
                            onChange={(illustration_x) =>
                                patch({ illustration_x })
                            }
                        />
                        <NumberField
                            label="Вертикальный сдвиг"
                            value={appearance.illustration_y}
                            min={-400}
                            max={400}
                            onChange={(illustration_y) =>
                                patch({ illustration_y })
                            }
                        />
                    </div>
                </CtSection>
            </div>
        );
    }

    if (selected === 'logo') {
        return (
            <div className="grid gap-4 pb-4">
                <MediaUpload
                    label="Загрузить логотип"
                    help
                    value={appearance.logo_media}
                    onChange={(logo_media) => patch({ logo_media })}
                />
                <NumberField
                    label="Непрозрачность"
                    value={appearance.logo_opacity}
                    min={0}
                    max={100}
                    suffix="%"
                    onChange={(logo_opacity) => patch({ logo_opacity })}
                />
                <CtSection title="Выравнивание в блоке">
                    <CtIconChoice
                        label="Выравнивание в блоке"
                        value={appearance.logo_align}
                        onChange={(logo_align) => patch({ logo_align })}
                        items={alignChoices.map((item) => ({
                            value: item.value,
                            label: item.label,
                            icon: <AlignIcon side={item.value} />,
                        }))}
                    />
                </CtSection>
                <CtSection title="Внешние отступы">
                    <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                        {(
                            [
                                ['logo_margin_left', 'Левый'],
                                ['logo_margin_right', 'Правый'],
                                ['logo_margin_top', 'Верхний'],
                                ['logo_margin_bottom', 'Нижний'],
                            ] as const
                        ).map(([key, label]) => (
                            <NumberField
                                key={key}
                                label={label}
                                value={appearance[key]}
                                min={0}
                                max={100}
                                onChange={(value) => patch({ [key]: value })}
                            />
                        ))}
                    </div>
                </CtSection>
            </div>
        );
    }

    if (selected === 'media') {
        const mediaMax = Math.max(MEDIA_MIN, MAX_POPUP_WIDTH - formWidth);

        return (
            <div className="grid gap-4 pb-4">
                <MediaUpload
                    buttonLabel="Добавить картинку"
                    value={appearance.media_file}
                    onChange={(media_file) => patch({ media_file })}
                />
                <div className="grid grid-cols-2 gap-3">
                    <CtField label="Расположение" htmlFor="el-media-position">
                        <CtSelect
                            id="el-media-position"
                            value={appearance.media_position}
                            ariaLabel="Расположение"
                            options={
                                device === 'mobile'
                                    ? [
                                          { value: 'left', label: 'Сверху' },
                                          { value: 'right', label: 'Снизу' },
                                      ]
                                    : [
                                          {
                                              value: 'left',
                                              label: 'Слева от формы',
                                          },
                                          {
                                              value: 'right',
                                              label: 'Справа от формы',
                                          },
                                      ]
                            }
                            onChange={(media_position) =>
                                patch({
                                    media_position:
                                        media_position === 'right'
                                            ? 'right'
                                            : 'left',
                                })
                            }
                        />
                    </CtField>
                    <NumberField
                        label="Непрозрачность"
                        value={appearance.media_opacity}
                        min={0}
                        max={100}
                        suffix=""
                        onChange={(media_opacity) => patch({ media_opacity })}
                    />
                </div>
                <CtSection title="Размеры">
                    <div className="grid grid-cols-2 gap-3">
                        {device === 'desktop' ? (
                            <>
                                <NumberField
                                    label="Ширина"
                                    value={Math.min(
                                        appearance.media_width,
                                        mediaMax,
                                    )}
                                    min={MEDIA_MIN}
                                    max={mediaMax}
                                    suffix=""
                                    onChange={(media_width) =>
                                        patch({ media_width })
                                    }
                                />
                                <NumberField
                                    label="Высота"
                                    value={formHeight}
                                    min={MEDIA_MIN}
                                    max={600}
                                    suffix=""
                                    badge="Авто"
                                    onChange={() => undefined}
                                />
                            </>
                        ) : (
                            <NumberField
                                label="Высота"
                                value={appearance.media_height}
                                min={MEDIA_MIN}
                                max={600}
                                suffix=""
                                onChange={(media_height) =>
                                    patch({ media_height })
                                }
                            />
                        )}
                    </div>
                </CtSection>
                <CtSection title="Выравнивание в блоке">
                    <div className="grid grid-cols-2 gap-3">
                        <CtIconChoice
                            label="Выравнивание по горизонтали"
                            value={appearance.media_align_x}
                            onChange={(media_align_x) =>
                                patch({ media_align_x })
                            }
                            items={alignChoices.map((item) => ({
                                value: item.value,
                                label: item.label,
                                icon: <AlignIcon side={item.value} />,
                            }))}
                        />
                        <CtIconChoice
                            label="Выравнивание по вертикали"
                            value={appearance.media_align_y}
                            onChange={(media_align_y) =>
                                patch({ media_align_y })
                            }
                            items={(
                                [
                                    ['top', 'Сверху'],
                                    ['center', 'По центру'],
                                    ['bottom', 'Снизу'],
                                ] as const
                            ).map(([value, label]) => ({
                                value,
                                label,
                                icon: <VerticalIcon side={value} />,
                            }))}
                        />
                    </div>
                </CtSection>
            </div>
        );
    }

    if (selected === 'close') {
        const filled = appearance.close_variant === 'filled';
        const image = appearance.close_variant === 'image';

        return (
            <div className="grid gap-4 pb-4">
                <CtField label="Вариант кнопки" htmlFor="el-close-variant">
                    <CtSelect
                        id="el-close-variant"
                        value={appearance.close_variant}
                        ariaLabel="Вариант кнопки"
                        options={[
                            { value: 'filled', label: 'Крестик с фоном' },
                            { value: 'plain', label: 'Крестик без фона' },
                            { value: 'image', label: 'Загрузить картинку' },
                        ]}
                        onChange={(close_variant) =>
                            patch({
                                close_variant:
                                    close_variant === 'filled' ||
                                    close_variant === 'image'
                                        ? close_variant
                                        : 'plain',
                            })
                        }
                    />
                </CtField>
                {image && (
                    <MediaUpload
                        buttonLabel="Загрузить картинку"
                        value={appearance.close_file}
                        onChange={(close_file) => patch({ close_file })}
                    />
                )}
                <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1">
                        <NumberField
                            label="Размер кнопки"
                            value={appearance.close_size}
                            min={8}
                            max={48}
                            onChange={(close_size) => patch({ close_size })}
                        />
                        <p
                            aria-hidden="true"
                            className="flex justify-between text-[10px] text-muted-foreground"
                        >
                            <span>S</span>
                            <span>M</span>
                            <span>L</span>
                        </p>
                    </div>
                    {filled && (
                        <div className="grid gap-2">
                            <NumberField
                                label="Радиус скругления"
                                value={appearance.close_radius}
                                min={0}
                                max={24}
                                onChange={(close_radius) =>
                                    patch({ close_radius })
                                }
                            />
                            <RadiusPresets
                                label="Форма углов кнопки"
                                value={appearance.close_radius}
                                onChange={(close_radius) =>
                                    patch({ close_radius })
                                }
                            />
                        </div>
                    )}
                </div>
                {!image && (
                    <div className="grid grid-cols-2 gap-3">
                        <CtField label="Крестик">
                            <CtColor
                                label="Крестик"
                                color={appearance.close_color}
                                opacity={appearance.close_color_opacity}
                                onColor={(close_color) =>
                                    patch({ close_color })
                                }
                                onOpacity={(close_color_opacity) =>
                                    patch({ close_color_opacity })
                                }
                            />
                        </CtField>
                        <CtField label="Крестик при наведении">
                            <CtColor
                                label="Крестик при наведении"
                                color={appearance.close_hover_color}
                                opacity={appearance.close_hover_opacity}
                                onColor={(close_hover_color) =>
                                    patch({ close_hover_color })
                                }
                                onOpacity={(close_hover_opacity) =>
                                    patch({ close_hover_opacity })
                                }
                            />
                        </CtField>
                        {filled && (
                            <>
                                <CtField label="Фон">
                                    <CtColor
                                        label="Фон"
                                        color={appearance.close_bg_color}
                                        opacity={appearance.close_bg_opacity}
                                        onColor={(close_bg_color) =>
                                            patch({ close_bg_color })
                                        }
                                        onOpacity={(close_bg_opacity) =>
                                            patch({ close_bg_opacity })
                                        }
                                    />
                                </CtField>
                                <CtField label="Фон при наведении">
                                    <CtColor
                                        label="Фон при наведении"
                                        color={appearance.close_bg_hover_color}
                                        opacity={
                                            appearance.close_bg_hover_opacity
                                        }
                                        onColor={(close_bg_hover_color) =>
                                            patch({ close_bg_hover_color })
                                        }
                                        onOpacity={(close_bg_hover_opacity) =>
                                            patch({ close_bg_hover_opacity })
                                        }
                                    />
                                </CtField>
                            </>
                        )}
                    </div>
                )}
                <CtSection title="Расположение кнопки">
                    <div className="grid grid-cols-2 gap-3">
                        <NumberField
                            label="Горизонтальный сдвиг"
                            value={appearance.close_x}
                            min={-100}
                            max={200}
                            onChange={(close_x) => patch({ close_x })}
                        />
                        <NumberField
                            label="Вертикальный сдвиг"
                            value={appearance.close_y}
                            min={-100}
                            max={200}
                            onChange={(close_y) => patch({ close_y })}
                        />
                    </div>
                </CtSection>
            </div>
        );
    }

    if (selected === 'ad_label') {
        return (
            <div className="grid gap-4 pb-4">
                <CtField label="Текст маркировки" htmlFor="el-ad-text">
                    <CtTextarea
                        id="el-ad-text"
                        value={appearance.ad_text}
                        maxLength={500}
                        rows={3}
                        placeholder="Здесь будет отображаться информация о рекламодателе и ИНН"
                        onChange={(event) =>
                            patch({ ad_text: event.target.value })
                        }
                    />
                </CtField>
            </div>
        );
    }

    if (selected === 'backdrop') {
        return (
            <div className="grid gap-4 pb-4">
                <CtField label="Картинка" htmlFor="el-backdrop">
                    <CtSelect
                        id="el-backdrop"
                        value={
                            appearance.backdrop_shape === 'image'
                                ? 'upload'
                                : 'circle'
                        }
                        ariaLabel="Картинка"
                        options={[
                            { value: 'circle', label: 'Круг' },
                            { value: 'upload', label: 'Загрузить файл' },
                        ]}
                        onChange={(value) =>
                            patch({
                                backdrop_shape:
                                    value === 'upload' ? 'image' : 'circle',
                            })
                        }
                    />
                </CtField>
                {appearance.backdrop_shape === 'image' && (
                    <MediaUpload
                        value={appearance.backdrop_file}
                        onChange={(backdrop_file) => patch({ backdrop_file })}
                    />
                )}
                <div className="flex items-start gap-2">
                    <NumberField
                        label="Ширина"
                        value={appearance.backdrop_width}
                        min={50}
                        max={900}
                        onChange={(backdrop_width) =>
                            patch({
                                backdrop_width,
                                ...(locked.backdrop
                                    ? { backdrop_height: backdrop_width }
                                    : {}),
                            })
                        }
                    />
                    <LockToggle
                        locked={locked.backdrop}
                        onChange={(value) =>
                            setLocked({ ...locked, backdrop: value })
                        }
                    />
                    <NumberField
                        label="Высота"
                        value={appearance.backdrop_height}
                        min={50}
                        max={900}
                        onChange={(backdrop_height) =>
                            patch({
                                backdrop_height,
                                ...(locked.backdrop
                                    ? { backdrop_width: backdrop_height }
                                    : {}),
                            })
                        }
                    />
                </div>
                {appearance.backdrop_shape !== 'image' && (
                    <>
                        <CtCheckbox
                            label="Использовать градиент фона"
                            checked={appearance.backdrop_gradient}
                            onCheckedChange={(backdrop_gradient) =>
                                patch({ backdrop_gradient })
                            }
                        />
                        <div className="grid gap-1.5">
                            <p className="text-sm">Цвет градиента</p>
                            <div className="grid grid-cols-2 gap-3">
                                <CtColor
                                    label="Первый цвет"
                                    color={appearance.backdrop_from}
                                    opacity={appearance.backdrop_from_opacity}
                                    onColor={(backdrop_from) =>
                                        patch({ backdrop_from })
                                    }
                                    onOpacity={(backdrop_from_opacity) =>
                                        patch({ backdrop_from_opacity })
                                    }
                                />
                                <CtColor
                                    label="Второй цвет"
                                    color={appearance.backdrop_to}
                                    opacity={appearance.backdrop_to_opacity}
                                    onColor={(backdrop_to) =>
                                        patch({ backdrop_to })
                                    }
                                    onOpacity={(backdrop_to_opacity) =>
                                        patch({ backdrop_to_opacity })
                                    }
                                />
                            </div>
                        </div>
                        <div className="flex items-end gap-3">
                            <span
                                className="block h-8 flex-1"
                                style={{
                                    background: `linear-gradient(90deg, ${appearance.backdrop_to}, ${appearance.backdrop_from})`,
                                }}
                            />
                            <CtNumber
                                className="w-24"
                                value={appearance.backdrop_angle}
                                min={0}
                                max={360}
                                suffix="°"
                                ariaLabel="Угол градиента заднего плана"
                                onChange={(backdrop_angle) =>
                                    patch({ backdrop_angle })
                                }
                            />
                        </div>
                    </>
                )}
                <CtSection title="Расположение заднего плана">
                    <CornerChoice
                        label="Расположение заднего плана"
                        value={appearance.backdrop_corner}
                        onChange={(backdrop_corner) =>
                            patch({ backdrop_corner })
                        }
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <NumberField
                            label="Горизонтальный сдвиг"
                            value={appearance.backdrop_x}
                            min={-600}
                            max={600}
                            onChange={(backdrop_x) => patch({ backdrop_x })}
                        />
                        <NumberField
                            label="Вертикальный сдвиг"
                            value={appearance.backdrop_y}
                            min={-600}
                            max={600}
                            onChange={(backdrop_y) => patch({ backdrop_y })}
                        />
                    </div>
                </CtSection>
                <CtSection title="Размытие">
                    <NumberField
                        label="Размытие заднего плана"
                        value={appearance.backdrop_blur}
                        min={0}
                        max={50}
                        onChange={(backdrop_blur) => patch({ backdrop_blur })}
                    />
                </CtSection>
            </div>
        );
    }

    return (
        <p
            className={cn(
                'pb-4 text-sm text-muted-foreground',
                selected === 'phone' && 'max-w-xs',
            )}
        >
            {selected === 'phone'
                ? 'Поле телефона обязательно и берётся из формы заявки.'
                : 'Блок показан на форме. Текст согласия хранится вместе с формой заявки.'}
        </p>
    );
}
