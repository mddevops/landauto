import { GripVertical, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { CtButton, CtCheckbox, CtSection } from '@/components/widget/ct';
import { cn } from '@/lib/utils';
import {
    CUSTOM_LABELS,
    CUSTOM_LIMIT,
    defaultField,
    defaultTextDesign,
} from '@/popups/design';
import type { CustomBlock, CustomKind } from '@/popups/design';
import type { CanvasBlock, PopupAppearance } from '@/popups/launch';

type Row = {
    key: string;
    label: string;
    checked: boolean;
    disabled: boolean;
    hint?: string;
    onToggle: () => void;
};

export const ADJUSTABLE_LABELS: Record<string, string> = {
    logo: 'Логотип',
    title: 'Заголовок',
    subtitle: 'Подзаголовок',
    name: 'Имя',
    phone: 'Телефон',
    email: 'E-mail',
    comment: 'Комментарий',
    call_time: 'Выбор времени звонка',
    department: 'Выбор отдела',
    button: 'Кнопка',
    consent: 'Согласие',
    copyright: 'Копирайт',
};

export const STATIC_LABELS: { key: CanvasBlock; label: string }[] = [
    { key: 'media', label: 'Картинка' },
    { key: 'promo_timer', label: 'Таймер акции' },
    { key: 'image', label: 'Иллюстрация на форме' },
    { key: 'backdrop', label: 'Задний план' },
    { key: 'close', label: 'Кнопка закрытия' },
    { key: 'ad_label', label: 'Маркировка рекламы' },
];

/** Переносит `key` на место `target` в порядке блоков. */
export function moveBlock(order: string[], key: string, target: string) {
    const from = order.indexOf(key);
    const to = order.indexOf(target);

    if (from < 0 || to < 0 || from === to) {
        return order;
    }

    const next = order.filter((item) => item !== key);
    const at = next.indexOf(target);
    next.splice(from < to ? at + 1 : at, 0, key);

    return next;
}

function ConfigureButton({
    label,
    onClick,
}: {
    label: string;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            aria-label={`Настроить: ${label}`}
            className="ml-auto flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100"
            onClick={onClick}
        >
            Настроить
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
        </button>
    );
}

/**
 * Список «Элементы на форме»: регулируемые блоки можно переставлять,
 * у каждого блока при наведении справа появляется «Настроить».
 */
export function ElementList({
    device,
    blocks,
    appearance,
    lockedBlocks,
    branding,
    onToggle,
    onAppearance,
    onSelect,
}: {
    device: 'desktop' | 'mobile';
    blocks: Record<CanvasBlock, boolean>;
    appearance: PopupAppearance;
    lockedBlocks: ReadonlySet<CanvasBlock>;
    /** Тариф без права убрать копирайт: строка на месте, но выключить её нельзя. Иначе строки нет. */
    branding: boolean;
    onToggle: (key: CanvasBlock) => void;
    onAppearance: (patch: Partial<PopupAppearance>) => void;
    onSelect: (key: string) => void;
}) {
    const [dragging, setDragging] = useState<string | null>(null);
    const [over, setOver] = useState<string | null>(null);
    const [menu, setMenu] = useState(false);
    const customs = new Map(
        appearance.custom.map((block) => [block.id, block]),
    );
    const rows: Row[] = appearance.order.flatMap((key): Row[] => {
        const custom = customs.get(key);

        if (custom) {
            return [
                {
                    key,
                    label: CUSTOM_LABELS[custom.kind],
                    checked: custom.enabled,
                    disabled: false,
                    onToggle: () =>
                        onAppearance({
                            custom: appearance.custom.map((block) =>
                                block.id === key
                                    ? { ...block, enabled: !block.enabled }
                                    : block,
                            ),
                        }),
                },
            ];
        }

        const label = ADJUSTABLE_LABELS[key];

        if (key === 'copyright' && !branding) {
            return [];
        }

        return label
            ? [
                  {
                      key,
                      label,
                      checked: blocks[key as CanvasBlock],
                      disabled:
                          lockedBlocks.has(key as CanvasBlock) ||
                          key === 'copyright',
                      onToggle: () => onToggle(key as CanvasBlock),
                  },
              ]
            : [];
    });

    function reorder(key: string, target: string) {
        onAppearance({ order: moveBlock(appearance.order, key, target) });
    }

    function step(key: string, direction: -1 | 1) {
        const keys = rows.map((row) => row.key);
        const target = keys[keys.indexOf(key) + direction];

        if (target) {
            reorder(key, target);
        }
    }

    function addBlock(kind: CustomKind) {
        const id = `custom_${Math.random().toString(36).slice(2, 8)}`;
        const block: CustomBlock = {
            id,
            kind,
            enabled: true,
            field: defaultField(kind === 'select' ? 'select' : 'input'),
            text: defaultTextDesign(),
        };

        setMenu(false);
        onAppearance({
            custom: [...appearance.custom, block],
            order: [...appearance.order, id],
        });
        onSelect(id);
    }

    return (
        <CtSection title="Элементы на форме" help>
            <p className="-mb-2 pl-5 text-sm text-muted-foreground">
                Регулируемые блоки
            </p>
            <ul className="grid gap-1" aria-label="Регулируемые блоки">
                {rows.map((row) => (
                    <li
                        key={row.key}
                        draggable
                        onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = 'move';
                            setDragging(row.key);
                        }}
                        onDragOver={(event) => {
                            if (dragging && dragging !== row.key) {
                                event.preventDefault();
                                setOver(row.key);
                            }
                        }}
                        onDrop={(event) => {
                            event.preventDefault();

                            if (dragging) {
                                reorder(dragging, row.key);
                            }

                            setDragging(null);
                            setOver(null);
                        }}
                        onDragEnd={() => {
                            setDragging(null);
                            setOver(null);
                        }}
                        className={cn(
                            'group flex min-h-7 items-center gap-1 pr-1 hover:bg-accent',
                            over === row.key &&
                                'shadow-[0_-2px_0_0_var(--primary)]',
                            dragging === row.key && 'opacity-40',
                        )}
                    >
                        <button
                            type="button"
                            aria-label={`Переместить: ${row.label}. Стрелки вверх и вниз меняют порядок`}
                            className="inline-flex w-4 shrink-0 cursor-grab items-center justify-center text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing"
                            onKeyDown={(event) => {
                                if (event.key === 'ArrowUp') {
                                    event.preventDefault();
                                    step(row.key, -1);
                                }

                                if (event.key === 'ArrowDown') {
                                    event.preventDefault();
                                    step(row.key, 1);
                                }
                            }}
                        >
                            <GripVertical
                                className="size-4"
                                aria-hidden="true"
                            />
                        </button>
                        <CtCheckbox
                            label={row.label}
                            checked={row.checked}
                            disabled={row.disabled}
                            onCheckedChange={() => row.onToggle()}
                        />
                        <ConfigureButton
                            label={row.label}
                            onClick={() => onSelect(row.key)}
                        />
                    </li>
                ))}
            </ul>
            <p className="-mb-2 pl-5 text-sm text-muted-foreground">
                Статичные блоки
            </p>
            <ul className="grid gap-1" aria-label="Статичные блоки">
                {STATIC_LABELS.map((block) => {
                    const timerLocked =
                        block.key === 'promo_timer' &&
                        device === 'desktop' &&
                        !blocks.promo_timer &&
                        !blocks.media;

                    return (
                        <li
                            key={block.key}
                            title={
                                timerLocked
                                    ? 'Чтобы активировать таймер, включите блок «Картинка»'
                                    : undefined
                            }
                            className="group flex min-h-7 items-center gap-1 pr-1 pl-5 hover:bg-accent"
                        >
                            <CtCheckbox
                                label={block.label}
                                checked={blocks[block.key]}
                                disabled={timerLocked}
                                onCheckedChange={() => onToggle(block.key)}
                            />
                            <ConfigureButton
                                label={block.label}
                                onClick={() => onSelect(block.key)}
                            />
                        </li>
                    );
                })}
            </ul>
            <div className="relative w-fit">
                <CtButton
                    tone="brown"
                    aria-haspopup="menu"
                    aria-expanded={menu}
                    disabled={appearance.custom.length >= CUSTOM_LIMIT}
                    onClick={() => setMenu((open) => !open)}
                >
                    + Добавить блок
                </CtButton>
                {menu && (
                    <ul
                        role="menu"
                        className="absolute bottom-full left-0 z-30 mb-1 w-52 rounded-md border bg-popover p-1 text-sm text-popover-foreground shadow-md"
                    >
                        {(Object.keys(CUSTOM_LABELS) as CustomKind[]).map(
                            (kind) => (
                                <li key={kind} role="none">
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className="block w-full rounded-sm px-2 py-1.5 text-left hover:bg-accent hover:text-accent-foreground"
                                        onClick={() => addBlock(kind)}
                                    >
                                        {CUSTOM_LABELS[kind]}
                                    </button>
                                </li>
                            ),
                        )}
                    </ul>
                )}
            </div>
        </CtSection>
    );
}
