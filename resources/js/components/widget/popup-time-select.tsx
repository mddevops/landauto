import { ChevronDown } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

const LIST_HEIGHT = 168;

/** Высота поля выбора времени, px. */
export const TIME_SELECT_HEIGHT = 32;

/** Компактный выпадающий список с прокруткой внутри: часы и минуты звонка. */
export function TimeSelect({
    label,
    value,
    options,
    onChange,
    radius,
    fontSize,
    color,
    borderColor,
    background,
    accent,
}: {
    label: string;
    value: string;
    options: string[];
    onChange: (value: string) => void;
    radius: number;
    fontSize: number;
    color: string;
    borderColor: string;
    background: string;
    accent: string;
}) {
    const [open, setOpen] = useState(false);
    const [box, setBox] = useState({ left: 0, top: 0, width: 0, up: false });
    const trigger = useRef<HTMLButtonElement>(null);
    const list = useRef<HTMLUListElement>(null);

    useLayoutEffect(() => {
        if (!open || !trigger.current) {
            return;
        }

        const rect = trigger.current.getBoundingClientRect();
        const up =
            rect.bottom + LIST_HEIGHT + 8 > window.innerHeight &&
            rect.top > LIST_HEIGHT;

        setBox({
            left: rect.left,
            top: up ? rect.top : rect.bottom,
            width: rect.width,
            up,
        });
    }, [open]);

    useLayoutEffect(() => {
        if (!open) {
            return;
        }

        const selected = list.current?.querySelector('[aria-selected="true"]');

        selected?.scrollIntoView({ block: 'center' });
    }, [open, box.width]);

    useEffect(() => {
        if (!open) {
            return;
        }

        function away(event: MouseEvent) {
            const target = event.target as Node;

            if (
                !list.current?.contains(target) &&
                !trigger.current?.contains(target)
            ) {
                setOpen(false);
            }
        }

        const close = () => setOpen(false);
        const closeOnScroll = (event: Event) => {
            if (!list.current?.contains(event.target as Node)) {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', away);
        window.addEventListener('resize', close);
        window.addEventListener('scroll', closeOnScroll, true);

        return () => {
            document.removeEventListener('mousedown', away);
            window.removeEventListener('resize', close);
            window.removeEventListener('scroll', closeOnScroll, true);
        };
    }, [open]);

    return (
        <>
            <button
                ref={trigger}
                type="button"
                aria-label={label}
                aria-haspopup="listbox"
                aria-expanded={open}
                className="flex w-[60px] cursor-pointer items-center justify-between gap-1 border px-2 tabular-nums"
                style={{
                    height: TIME_SELECT_HEIGHT,
                    borderRadius: radius,
                    fontSize,
                    color,
                    background,
                    borderColor: open ? accent : borderColor,
                }}
                onClick={() => setOpen((state) => !state)}
                onKeyDown={(event) => {
                    if (event.key === 'Escape' && open) {
                        event.stopPropagation();
                        setOpen(false);
                    }
                }}
            >
                <span>{value}</span>
                <ChevronDown
                    aria-hidden="true"
                    className={cn(
                        'size-3.5 shrink-0 opacity-60 transition-transform',
                        open && 'rotate-180',
                    )}
                />
            </button>
            {open &&
                createPortal(
                    <ul
                        ref={list}
                        role="listbox"
                        aria-label={label}
                        className="fixed z-[70] [scrollbar-width:thin] overflow-y-auto overscroll-contain border border-black/10 bg-white py-1 text-[#1F282C] shadow-lg"
                        style={{
                            left: box.left,
                            width: Math.max(box.width, 60),
                            maxHeight: LIST_HEIGHT,
                            fontSize,
                            borderRadius: radius,
                            ...(box.up
                                ? { bottom: window.innerHeight - box.top + 4 }
                                : { top: box.top + 4 }),
                        }}
                        onClick={(event) => event.stopPropagation()}
                    >
                        {options.map((option) => {
                            const selected = option === value;

                            return (
                                <li
                                    key={option}
                                    role="option"
                                    aria-selected={selected}
                                    className={cn(
                                        'cursor-pointer px-2 py-1 text-center tabular-nums hover:bg-black/5',
                                        selected && 'font-semibold',
                                    )}
                                    style={{
                                        borderRadius: radius,
                                        ...(selected
                                            ? {
                                                  color: accent,
                                                  background: `${accent}1A`,
                                              }
                                            : {}),
                                    }}
                                    onClick={() => {
                                        onChange(option);
                                        setOpen(false);
                                        trigger.current?.focus();
                                    }}
                                >
                                    {option}
                                </li>
                            );
                        })}
                    </ul>,
                    document.body,
                )}
        </>
    );
}
