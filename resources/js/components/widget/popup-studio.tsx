import { router, useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import type { ManagedPopup } from '@/components/popups/popup-settings-dialog';
import { ElementSwitcher, PanelHead } from '@/components/widget/ct';
import { CtButton } from '@/components/widget/ct';
import {
    ConfirmCard,
    FormCard,
    ScreenTimer,
} from '@/components/widget/popup-canvas';
import type { ConfirmView } from '@/components/widget/popup-canvas';
import { StatesCard } from '@/components/widget/popup-elements';
import { PopupPreview } from '@/components/widget/popup-preview';
import {
    PopupMediaProvider,
    type PopupMediaFile,
} from '@/components/widget/popup-media';
import {
    ConditionsAddButton,
    ConditionsScreen,
} from '@/components/widget/popup-conditions';
import {
    CONFIRM_LABELS,
    ConfirmationPanel,
    DataPanel,
    ElementPanel,
    blockNames,
    lockedBlocks,
    staticBlocks,
} from '@/components/widget/popup-panels';
import {
    DeviceToggle,
    PhoneMock,
    SiteMock,
    usePhoneView,
    StudioFrame,
} from '@/components/widget/widget-frame';
import { cn } from '@/lib/utils';
import {
    CUSTOM_LABELS,
    FIELD_KEYS,
    completeElementDesign,
} from '@/popups/design';
import type { FieldKey } from '@/popups/design';
import type { FormChoice } from '@/popups/form-binding';
import {
    defaultAppearance,
    CONFIRM_BLOCKS,
    defaultConfirmDesign,
    defaultLaunch,
    defaultRule,
    screenshotCanvas,
    withBranding,
} from '@/popups/launch';
import type {
    CanvasBlock,
    PopupAppearance,
    PopupCanvas,
    PopupLaunch,
} from '@/popups/launch';
import { destroy, store, update } from '@/routes/sites/popups';

function completeAppearance(
    raw?: Partial<PopupAppearance>,
    base: PopupAppearance = defaultAppearance(),
): PopupAppearance {
    const merged = {
        ...base,
        ...raw,
        confirm_on: { ...base.confirm_on, ...raw?.confirm_on },
    };

    return { ...merged, ...completeElementDesign(merged) };
}

function completeLaunch(launch?: PopupLaunch, fresh = false): PopupLaunch {
    const base = defaultLaunch();
    const source = fresh ? screenshotCanvas() : launch?.canvas;

    return {
        ...base,
        ...launch,
        conditions: { ...base.conditions, ...launch?.conditions },
        canvas: {
            ...base.canvas,
            ...source,
            desktop_blocks: {
                ...base.canvas.desktop_blocks,
                ...source?.desktop_blocks,
            },
            mobile_blocks: {
                ...base.canvas.mobile_blocks,
                ...source?.mobile_blocks,
            },
            confirm: {
                notice: completeAppearance(
                    source?.confirm?.notice,
                    defaultConfirmDesign('notice'),
                ),
                replace: completeAppearance(
                    source?.confirm?.replace,
                    defaultConfirmDesign('replace'),
                ),
                mobile: completeAppearance(
                    source?.confirm?.mobile,
                    defaultConfirmDesign('mobile'),
                ),
            },
            appearance: completeAppearance(source?.appearance),
            appearance_mobile: completeAppearance(source?.appearance_mobile),
        },
    };
}

type Pane = 'data' | 'confirmation';

/** Подтверждение в окне сайта уменьшено, поэтому прижимается к своему краю. */
const MOCK_ORIGINS: Record<string, string> = {
    center: 'center',
    left: 'left center',
    'bottom-right': 'bottom right',
    'bottom-left': 'bottom left',
    'bottom-center': 'bottom center',
};

/** Предельные размеры формы, измеренные в редакторе Calltouch. */
const MIN_WIDTH = 260;
const MAX_WIDTH = 1200;
const MIN_HEIGHT = 92;
const MAX_HEIGHT = 600;

export function PopupStudio({
    sitePublicId,
    popup,
    media,
    forms,
    branding,
    onBack,
}: {
    sitePublicId: string;
    popup?: ManagedPopup;
    media: Record<string, PopupMediaFile>;
    forms: FormChoice[];
    /** Копирайт Landflow обязателен на форме (тариф без права его убрать). */
    branding: boolean;
    onBack: () => void;
}) {
    const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
    const [tab, setTab] = useState<'form' | 'conditions'>('form');
    const [pane, setPane] = useState<Pane>('data');
    const [selected, setSelected] = useState<string | null>(null);
    const [preview, setPreview] = useState(false);
    const [cardHeight, setCardHeight] = useState(0);
    const phoneView = usePhoneView();
    const [confirmDelete, setConfirmDelete] = useState(false);
    const form = useForm({
        name: popup?.name ?? 'Обратный звонок',
        title: popup?.title ?? 'Давайте мы вам позвоним',
        text: popup?.text ?? 'Оставьте свой номер, и мы перезвоним вам',
        status: popup && !popup.status ? '0' : '1',
        size: popup?.size ?? 'medium',
        animation: popup?.animation ?? 'fade',
        close_on_overlay: popup?.close_on_overlay ?? true,
        close_on_escape: popup?.close_on_escape ?? true,
        show_close_button: popup?.show_close_button ?? true,
        // Мобильный попап всегда прижат к низу экрана.
        mobile_fullscreen: false,
        form: popup?.form_public_id ?? '',
        launch: completeLaunch(popup?.launch, popup === undefined),
    });

    const launch = form.data.launch;
    const canvas = launch.canvas;
    const appearance =
        device === 'desktop' ? canvas.appearance : canvas.appearance_mobile;
    const blocks = withBranding(
        device === 'desktop' ? canvas.desktop_blocks : canvas.mobile_blocks,
        branding,
    );

    function setLaunch(next: PopupLaunch) {
        form.setData('launch', next);
    }

    function setCanvas(next: PopupCanvas) {
        setLaunch({
            ...launch,
            auto_show:
                next.desktop_scenario === 'off' ||
                next.desktop_scenario === 'once_session' ||
                next.desktop_scenario === 'periodic' ||
                next.desktop_scenario === 'custom'
                    ? next.desktop_scenario
                    : 'auto',
            canvas: next,
        });
    }

    function setAppearance(next: PopupAppearance) {
        setCanvas({
            ...canvas,
            [device === 'desktop' ? 'appearance' : 'appearance_mobile']: next,
        });
    }

    // Подтверждение заявки: у десктопа два вида, у телефона один; у каждого своё оформление.
    const confirmView: ConfirmView =
        device === 'mobile'
            ? 'mobile'
            : canvas.confirmation_kind === 'replace'
              ? 'replace'
              : 'notice';
    const confirmDesign = canvas.confirm[confirmView];

    function setConfirmDesign(next: PopupAppearance) {
        setCanvas({
            ...canvas,
            confirm: { ...canvas.confirm, [confirmView]: next },
        });
    }

    function toggleBlock(key: CanvasBlock) {
        if (lockedBlocks.has(key) || key === 'copyright') {
            return;
        }

        const field = device === 'desktop' ? 'desktop_blocks' : 'mobile_blocks';
        setCanvas({
            ...canvas,
            [field]: { ...blocks, [key]: !blocks[key] },
        });
    }

    function resize(axis: 'x' | 'y', delta: number, side: -1 | 1) {
        const growth = delta * side;

        if (axis === 'x') {
            const centered =
                canvas.position === 'center' ||
                canvas.position === 'bottom-center';
            const width = Math.round(
                Math.min(
                    MAX_WIDTH,
                    Math.max(
                        MIN_WIDTH,
                        canvas.width + growth * (centered ? 2 : 1),
                    ),
                ),
            );
            setCanvas({ ...canvas, width });

            return;
        }

        const height = Math.round(
            Math.min(
                MAX_HEIGHT,
                Math.max(MIN_HEIGHT, appearance.height + growth),
            ),
        );
        setAppearance({ ...appearance, height, height_auto: false });
    }

    function applyPreset(preset: string) {
        const standard = screenshotCanvas();
        let next: PopupCanvas = { ...canvas, preset };
        let title = form.data.title;
        let text = form.data.text;

        if (preset === 'standard') {
            next = {
                ...next,
                ...standard,
                preset,
                appearance: defaultAppearance(),
                appearance_mobile: defaultAppearance(),
            };
            title = 'Давайте мы вам позвоним';
            text = 'Оставьте свой номер, и мы перезвоним вам';
        }

        if (preset === 'minimal') {
            title = 'Хотите квартиру?';
            text = '';
            next = {
                ...next,
                radius: 16,
                element_radius: 16,
                desktop_blocks: {
                    ...next.desktop_blocks,
                    subtitle: false,
                    call_time: false,
                },
            };
        }

        if (preset === 'round') {
            next = { ...next, radius: 28, element_radius: 24 };
        }

        if (preset === 'square') {
            next = { ...next, radius: 0, element_radius: 0 };
        }

        if (preset === 'vertical') {
            next = { ...next, width: 320 };
        }

        if (preset === 'horizontal') {
            next = { ...next, width: 560 };
        }

        if (preset === 'horizontal_image' || preset === 'image_background') {
            next = {
                ...next,
                width: preset === 'horizontal_image' ? 560 : 395,
                desktop_blocks: { ...next.desktop_blocks, image: true },
                appearance: {
                    ...next.appearance,
                    gradient: preset === 'image_background',
                },
            };
        }

        form.setData({
            ...form.data,
            title,
            text,
            launch: { ...launch, canvas: next },
        });
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform((data) => ({ ...data, status: data.status === '1' }));
        form.submit(
            popup
                ? update({ site: sitePublicId, popup: popup.public_id })
                : store(sitePublicId),
            { preserveScroll: true, onSuccess: onBack },
        );
    }

    function remove() {
        if (!popup) {
            return;
        }

        router.delete(
            destroy.url({ site: sitePublicId, popup: popup.public_id }),
            { preserveScroll: true, onSuccess: onBack },
        );
    }

    const isConfirm = pane === 'confirmation';
    const generalLabel =
        device === 'desktop' ? 'Попап для десктопа' : 'Попап для мобильных';
    const items = [
        { value: 'general', label: generalLabel },
        ...(isConfirm
            ? CONFIRM_BLOCKS.filter((key) => confirmDesign.confirm_on[key]).map(
                  (key) => ({ value: key, label: CONFIRM_LABELS[key] }),
              )
            : [
                  ...appearance.order,
                  ...staticBlocks.map((block) => block.key as string),
              ]
                  .map((key) => {
                      const custom = appearance.custom.find(
                          (block) => block.id === key,
                      );

                      return {
                          value: key,
                          label: custom
                              ? CUSTOM_LABELS[custom.kind]
                              : (blockNames[key] ?? key),
                          enabled: custom
                              ? custom.enabled
                              : blocks[key as CanvasBlock],
                      };
                  })
                  .filter((item) => item.enabled || item.value === selected)
                  .map(({ value, label }) => ({ value, label }))),
    ];
    const customSelected = appearance.custom.find(
        (block) => block.id === selected,
    );
    const statesField = isConfirm
        ? undefined
        : (FIELD_KEYS as readonly string[]).includes(selected ?? '')
          ? {
                design: appearance.fields[selected as FieldKey],
                select: selected === 'department',
            }
          : customSelected && customSelected.kind !== 'text'
            ? {
                  design: customSelected.field,
                  select: customSelected.kind === 'select',
              }
            : undefined;
    const showStates =
        !isConfirm &&
        !preview &&
        (statesField !== undefined || selected === 'button');
    const current = selected ?? 'general';

    const formCard = (
        <FormCard
            title={form.data.title}
            text={form.data.text}
            canvas={canvas}
            appearance={appearance}
            blocks={blocks}
            selected={selected}
            onSelect={setSelected}
            preview={preview}
            onResize={resize}
            onHeight={setCardHeight}
            mobile={device === 'mobile'}
        />
    );
    const card = isConfirm ? (
        <ConfirmCard
            appearance={confirmDesign}
            view={confirmView}
            selected={selected}
            onSelect={setSelected}
            preview={preview}
        />
    ) : (
        formCard
    );
    // Уведомление всегда справа внизу, «На форме» — по своему положению.
    const place = isConfirm
        ? confirmView === 'replace'
            ? confirmDesign.confirm_place
            : 'bottom-right'
        : canvas.position;
    const placement = cn(
        'flex min-h-[520px] min-w-max px-24 py-24',
        place === 'center' && 'items-center justify-center',
        place === 'left' && 'items-center justify-start',
        place === 'bottom-right' && 'items-end justify-end',
        place === 'bottom-left' && 'items-end justify-start',
        place === 'bottom-center' && 'items-end justify-center',
    );

    return (
        <PopupMediaProvider siteId={sitePublicId} initial={media}>
            <form onSubmit={submit} className="contents">
                <StudioFrame
                    title={form.data.name}
                    onTitle={(name) => form.setData('name', name)}
                    onBack={onBack}
                    tabs={[
                        { id: 'form', label: 'Форма' },
                        { id: 'conditions', label: 'Условия' },
                    ]}
                    tab={tab}
                    onTab={(id) => {
                        setTab(id as 'form' | 'conditions');
                        setSelected(null);
                    }}
                    enabled={form.data.status === '1'}
                    onEnabled={(enabled) =>
                        form.setData('status', enabled ? '1' : '0')
                    }
                    dirty={form.isDirty}
                    saving={form.processing}
                    wide={tab === 'conditions'}
                    panelKey={`${selected ?? ''}:${pane}:${device}`}
                    toolbar={
                        tab === 'conditions' &&
                        launch.conditions.groups.length > 0 ? (
                            <ConditionsAddButton
                                onClick={() =>
                                    setLaunch({
                                        ...launch,
                                        conditions: {
                                            ...launch.conditions,
                                            groups: [
                                                ...launch.conditions.groups,
                                                {
                                                    join: 'or',
                                                    rules: [defaultRule()],
                                                },
                                            ],
                                        },
                                    })
                                }
                            />
                        ) : undefined
                    }
                    onDiscard={() => {
                        form.reset();
                        form.clearErrors();
                        setSelected(null);
                    }}
                    panel={
                        <>
                            <PanelHead
                                caption={
                                    current === 'general'
                                        ? 'Общие настройки'
                                        : 'Настройки элемента'
                                }
                                title=""
                                switcher={
                                    <ElementSwitcher
                                        value={current}
                                        items={items}
                                        onChange={(value) =>
                                            setSelected(
                                                value === 'general'
                                                    ? null
                                                    : value,
                                            )
                                        }
                                    />
                                }
                                onClose={
                                    selected
                                        ? () => setSelected(null)
                                        : undefined
                                }
                            />
                            {selected ? (
                                <ElementPanel
                                    selected={selected}
                                    confirm={
                                        isConfirm ? confirmView : undefined
                                    }
                                    title={
                                        isConfirm
                                            ? confirmDesign.confirm_title
                                            : form.data.title
                                    }
                                    text={
                                        isConfirm
                                            ? confirmDesign.confirm_subtitle
                                            : form.data.text
                                    }
                                    appearance={
                                        isConfirm ? confirmDesign : appearance
                                    }
                                    onTitle={(title) =>
                                        isConfirm
                                            ? setConfirmDesign({
                                                  ...confirmDesign,
                                                  confirm_title: title,
                                              })
                                            : form.setData('title', title)
                                    }
                                    onText={(text) =>
                                        isConfirm
                                            ? setConfirmDesign({
                                                  ...confirmDesign,
                                                  confirm_subtitle: text,
                                              })
                                            : form.setData('text', text)
                                    }
                                    onAppearance={
                                        isConfirm
                                            ? setConfirmDesign
                                            : setAppearance
                                    }
                                    onClose={() => setSelected(null)}
                                    device={device}
                                    formWidth={
                                        isConfirm
                                            ? confirmDesign.confirm_width
                                            : canvas.width
                                    }
                                    formHeight={
                                        isConfirm
                                            ? confirmDesign.confirm_height
                                            : appearance.height_auto &&
                                                cardHeight > 0
                                              ? cardHeight
                                              : appearance.height
                                    }
                                />
                            ) : (
                                <div className="grid gap-4 pb-4">
                                    {device === 'mobile' && !isConfirm && (
                                        <CtButton
                                            tone="brown"
                                            className="w-full justify-center"
                                            onClick={() =>
                                                setCanvas({
                                                    ...canvas,
                                                    mobile_scenario:
                                                        canvas.desktop_scenario,
                                                    mobile_blocks: {
                                                        ...canvas.desktop_blocks,
                                                    },
                                                    appearance_mobile: {
                                                        ...canvas.appearance,
                                                    },
                                                })
                                            }
                                        >
                                            Скопировать настройки с десктопа
                                        </CtButton>
                                    )}
                                    {isConfirm ? (
                                        <ConfirmationPanel
                                            canvas={canvas}
                                            design={confirmDesign}
                                            view={confirmView}
                                            onCanvas={setCanvas}
                                            onDesign={(next) =>
                                                setConfirmDesign({
                                                    ...confirmDesign,
                                                    ...next,
                                                })
                                            }
                                            onSelect={setSelected}
                                        />
                                    ) : (
                                        <DataPanel
                                            formId={form.data.form}
                                            forms={forms}
                                            launch={launch}
                                            device={device}
                                            branding={branding}
                                            onForm={(value) =>
                                                form.setData('form', value)
                                            }
                                            onLaunch={setLaunch}
                                            onPreset={applyPreset}
                                            onToggle={toggleBlock}
                                            onSelect={setSelected}
                                        />
                                    )}
                                    {popup && (
                                        <div className="border-t pt-3">
                                            {confirmDelete ? (
                                                <CtButton
                                                    tone="brown"
                                                    className="bg-red-600 hover:bg-red-700"
                                                    onClick={remove}
                                                >
                                                    Да, удалить попап
                                                </CtButton>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-destructive"
                                                    onClick={() =>
                                                        setConfirmDelete(true)
                                                    }
                                                >
                                                    <Trash2
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                    Удалить попап
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                            {Object.keys(form.errors).length > 0 && (
                                <p
                                    role="alert"
                                    className="py-3 text-sm text-red-600"
                                >
                                    {form.errors.launch ??
                                        'Проверьте настройки попапа.'}
                                </p>
                            )}
                        </>
                    }
                >
                    {tab === 'conditions' ? (
                        <ConditionsScreen
                            launch={launch}
                            onChange={setLaunch}
                            saving={form.processing}
                            dirty={form.isDirty}
                            onDiscard={() => {
                                form.reset();
                                form.clearErrors();
                            }}
                        />
                    ) : (
                        <>
                            <div className="flex justify-center">
                                <div className="inline-flex rounded-lg bg-muted p-[3px] text-sm">
                                    {(
                                        [
                                            ['data', 'Ввод данных'],
                                            [
                                                'confirmation',
                                                'Подтверждение заявки',
                                            ],
                                        ] as const
                                    ).map(([id, label]) => (
                                        <button
                                            key={id}
                                            type="button"
                                            aria-pressed={pane === id}
                                            className={cn(
                                                'h-7 rounded-md px-3 font-medium transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                                pane === id
                                                    ? 'bg-background text-foreground shadow-sm'
                                                    : 'text-muted-foreground hover:text-foreground',
                                            )}
                                            onClick={() => {
                                                setPane(id);
                                                setSelected(null);
                                            }}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="mt-3">
                                <DeviceToggle
                                    device={device}
                                    onDevice={(value) => {
                                        setDevice(value);
                                        setSelected(null);
                                    }}
                                    onPreview={
                                        device === 'desktop'
                                            ? () => setPreview(true)
                                            : undefined
                                    }
                                    phone={phoneView}
                                />
                            </div>
                            <div
                                className="relative mt-5 flex justify-center"
                                onClick={() => setSelected(null)}
                            >
                                <div
                                    className={cn(
                                        'relative w-full',
                                        device === 'mobile' && 'max-w-[802px]',
                                    )}
                                >
                                    {device === 'desktop' && isConfirm ? (
                                        <div className="overflow-x-auto">
                                            <SiteMock className="w-[802px] max-w-none">
                                                <div
                                                    className={cn(
                                                        'absolute inset-x-0 top-[34px] bottom-0 flex p-4',
                                                        place === 'center' &&
                                                            'items-center justify-center',
                                                        place === 'left' &&
                                                            'items-center justify-start',
                                                        place ===
                                                            'bottom-right' &&
                                                            'items-end justify-end',
                                                        place ===
                                                            'bottom-left' &&
                                                            'items-end justify-start',
                                                        place ===
                                                            'bottom-center' &&
                                                            'items-end justify-center',
                                                    )}
                                                >
                                                    <div
                                                        style={{
                                                            transform:
                                                                'scale(0.8)',
                                                            transformOrigin:
                                                                MOCK_ORIGINS[
                                                                    place
                                                                ] ?? 'center',
                                                        }}
                                                    >
                                                        {card}
                                                    </div>
                                                </div>
                                            </SiteMock>
                                        </div>
                                    ) : device === 'desktop' ? (
                                        <div className="overflow-x-auto">
                                            <div className={placement}>
                                                {card}
                                            </div>
                                        </div>
                                    ) : (
                                        <PhoneMock view={phoneView}>
                                            {!isConfirm &&
                                                blocks.promo_timer &&
                                                appearance.timer_place ===
                                                    'top' && (
                                                    <ScreenTimer
                                                        appearance={appearance}
                                                        selected={selected}
                                                        onSelect={setSelected}
                                                    />
                                                )}
                                            <div
                                                className={cn(
                                                    'absolute inset-x-0 flex justify-center',
                                                    isConfirm &&
                                                        confirmDesign.confirm_place ===
                                                            'top'
                                                        ? 'top-0'
                                                        : 'bottom-0',
                                                )}
                                            >
                                                {card}
                                            </div>
                                        </PhoneMock>
                                    )}
                                </div>
                            </div>
                            {showStates && (
                                <div className="pointer-events-none sticky bottom-4 z-20 flex h-0 justify-end">
                                    <div className="absolute right-0 bottom-0">
                                        <StatesCard
                                            key={selected ?? 'states'}
                                            field={statesField?.design}
                                            select={statesField?.select}
                                            appearance={appearance}
                                            radius={canvas.element_radius}
                                        />
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </StudioFrame>
                {preview && (
                    <PopupPreview
                        title={form.data.title}
                        text={form.data.text}
                        canvas={canvas}
                        branding={branding}
                        closeOnOverlay={form.data.close_on_overlay}
                        closeOnEscape={form.data.close_on_escape}
                        onExit={() => setPreview(false)}
                    />
                )}
            </form>
        </PopupMediaProvider>
    );
}
