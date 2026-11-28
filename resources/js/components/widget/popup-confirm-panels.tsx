import { useState } from 'react';
import {
    CtColor,
    CtField,
    CtNumber,
    CtSelect,
    LockToggle,
    NumberField,
} from '@/components/widget/ct';
import {
    CONFIRM_ICON_LABELS,
    ConfirmGlyph,
} from '@/components/widget/popup-confirm-parts';
import { MediaUpload } from '@/components/widget/popup-media';
import { CONFIRM_ICONS } from '@/popups/launch';
import type { ConfirmIcon, PopupAppearance } from '@/popups/launch';

type Patch = (patch: Partial<PopupAppearance>) => void;

/** Панель иконки подтверждения: стиль, цвет, размер. */
export function ConfirmIconPanel({
    appearance,
    onPatch,
    margins,
}: {
    appearance: PopupAppearance;
    onPatch: Patch;
    /** Вертикальные внешние отступы (нет у уведомления на десктопе). */
    margins: boolean;
}) {
    const [locked, setLocked] = useState(true);
    const upload = appearance.icon_style === 'upload';
    const options = [
        {
            value: 'upload',
            label: CONFIRM_ICON_LABELS.upload,
        },
        ...CONFIRM_ICONS.map((icon) => ({
            value: icon,
            label: CONFIRM_ICON_LABELS[icon],
            icon: (
                <span className="inline-flex size-4 shrink-0 text-[#746A5D]">
                    <ConfirmGlyph icon={icon} color="currentColor" />
                </span>
            ),
        })),
    ];
    const size = (key: 'icon_width' | 'icon_height', value: number) =>
        onPatch(
            locked
                ? { icon_width: value, icon_height: value }
                : { [key]: value },
        );

    return (
        <div className="grid gap-4 pb-4">
            <CtField label="Стиль иконки" htmlFor="el-confirm-icon">
                <CtSelect
                    id="el-confirm-icon"
                    value={appearance.icon_style}
                    ariaLabel="Стиль иконки"
                    options={options}
                    onChange={(icon_style) =>
                        onPatch({ icon_style: icon_style as ConfirmIcon })
                    }
                />
            </CtField>
            {upload && (
                <MediaUpload
                    buttonLabel="Загрузить иконку"
                    value={appearance.icon_file}
                    onChange={(icon_file) => onPatch({ icon_file })}
                />
            )}
            {!upload && (
                <CtField label="Цвет иконки">
                    <CtColor
                        label="Цвет иконки"
                        color={appearance.icon_color}
                        opacity={appearance.icon_opacity}
                        onColor={(icon_color) => onPatch({ icon_color })}
                        onOpacity={(icon_opacity) => onPatch({ icon_opacity })}
                    />
                </CtField>
            )}
            <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
                <NumberField
                    label="Ширина"
                    value={appearance.icon_width}
                    min={8}
                    max={300}
                    onChange={(value) => size('icon_width', value)}
                />
                <LockToggle locked={locked} onChange={setLocked} />
                <NumberField
                    label="Высота"
                    value={appearance.icon_height}
                    min={8}
                    max={300}
                    onChange={(value) => size('icon_height', value)}
                />
            </div>
            {margins && (
                <section className="grid gap-4 border-t border-[#EEEEEE] pt-5">
                    <h3 className="text-base font-semibold text-[#1F282C]">
                        Внешние отступы
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                        <NumberField
                            label="Верхний"
                            value={appearance.icon_margin_top}
                            min={0}
                            max={100}
                            onChange={(icon_margin_top) =>
                                onPatch({ icon_margin_top })
                            }
                        />
                        <NumberField
                            label="Нижний"
                            value={appearance.icon_margin_bottom}
                            min={0}
                            max={100}
                            onChange={(icon_margin_bottom) =>
                                onPatch({ icon_margin_bottom })
                            }
                        />
                    </div>
                </section>
            )}
        </div>
    );
}

/** Панель таймера подтверждения: время закрытия, цвет, размеры. */
export function ConfirmTimerPanel({
    appearance,
    onPatch,
}: {
    appearance: PopupAppearance;
    onPatch: Patch;
}) {
    return (
        <div className="grid gap-4 pb-4">
            <CtField label="Время таймера" className="w-52">
                <CtNumber
                    value={appearance.ctimer_seconds}
                    min={1}
                    max={60}
                    suffix="сек"
                    ariaLabel="Время таймера"
                    onChange={(ctimer_seconds) => onPatch({ ctimer_seconds })}
                />
            </CtField>
            <div className="grid grid-cols-2 gap-3">
                <CtField label="Цвет таймера">
                    <CtColor
                        label="Цвет таймера"
                        color={appearance.ctimer_color}
                        opacity={appearance.ctimer_opacity}
                        compact
                        onColor={(ctimer_color) => onPatch({ ctimer_color })}
                        onOpacity={(ctimer_opacity) =>
                            onPatch({ ctimer_opacity })
                        }
                    />
                </CtField>
                <NumberField
                    label="Размер"
                    value={appearance.ctimer_size}
                    min={20}
                    max={160}
                    onChange={(ctimer_size) => onPatch({ ctimer_size })}
                />
            </div>
            <div className="grid grid-cols-2 gap-3">
                <CtField label="Шрифт">
                    <CtSelect
                        value="default"
                        ariaLabel="Шрифт"
                        options={[{ value: 'default', label: 'По умолчанию' }]}
                        onChange={() => undefined}
                    />
                </CtField>
                <NumberField
                    label="Размер цифр"
                    value={appearance.ctimer_font_size}
                    min={8}
                    max={80}
                    suffix=""
                    onChange={(ctimer_font_size) =>
                        onPatch({ ctimer_font_size })
                    }
                />
            </div>
        </div>
    );
}
