import {
    Check,
    ChevronDown,
    Lock,
    LockOpen,
    Pencil,
    Trash2,
    X,
} from 'lucide-react';
import {
    Children,
    isValidElement,
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';
import type {
    ButtonHTMLAttributes,
    InputHTMLAttributes,
    ReactElement,
    ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

/**
 * Измеренные цвета редактора виджета. Подробности в docs/product/WIDGET_EDITOR.md.
 */
export const ct = {
    page: '#E7DFD5',
    line: '#CABCAA',
    segment: '#DCD3C7',
    muted: '#746A5D',
    dark: '#3F3932',
    accent: '#3DAFCC',
    accentOff: '#9ED7E5',
    text: '#1F282C',
    gray: '#8F9496',
    divider: '#EEEEEE',
    group: '#F0F0F0',
    disabled: '#B1B3B5',
    shadow: '#CFC8BF',
    footer: '#444B4C',
    brown: '#746A5D',
    selection: '#FF0000',
} as const;

export const fieldBox =
    'flex h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/30';

export function CtLabel({
    children,
    htmlFor,
    muted = false,
    help,
    className,
}: {
    children: ReactNode;
    htmlFor?: string;
    muted?: boolean;
    help?: boolean;
    className?: string;
}) {
    return (
        <label
            htmlFor={htmlFor}
            className={cn(
                'flex items-center gap-1.5 text-sm leading-none font-medium select-none',
                muted ? 'text-muted-foreground' : 'text-foreground',
                className,
            )}
        >
            {children}
            {help && <CtHelp />}
        </label>
    );
}

export function CtHelp() {
    return (
        <span
            aria-hidden="true"
            className="inline-flex size-3.5 items-center justify-center rounded-full bg-muted text-[10px] leading-none font-bold text-muted-foreground"
        >
            ?
        </span>
    );
}

export function CtField({
    label,
    htmlFor,
    help,
    children,
    className,
}: {
    label?: ReactNode;
    htmlFor?: string;
    help?: boolean;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('grid gap-1.5', className)}>
            {label && (
                <CtLabel htmlFor={htmlFor} help={help}>
                    {label}
                </CtLabel>
            )}
            {children}
        </div>
    );
}

export type CtOption = {
    value: string;
    label: string;
    icon?: ReactNode;
    disabled?: boolean;
};

export function CtSelect({
    id,
    value,
    options,
    onChange,
    placeholder = 'Выберите',
    ariaLabel,
    className,
    disabled = false,
}: {
    id?: string;
    value: string;
    options: CtOption[];
    onChange: (value: string) => void;
    placeholder?: string;
    ariaLabel?: string;
    className?: string;
    disabled?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const generated = useId();
    const listId = `${id ?? generated}-list`;
    const current = options.find((option) => option.value === value);

    useEffect(() => {
        if (!open) {
            return;
        }

        function close(event: MouseEvent) {
            if (!root.current?.contains(event.target as Node)) {
                setOpen(false);
            }
        }

        document.addEventListener('mousedown', close);

        return () => document.removeEventListener('mousedown', close);
    }, [open]);

    return (
        <div ref={root} className={cn('relative', className)}>
            <button
                type="button"
                id={id}
                role="combobox"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={listId}
                aria-label={ariaLabel}
                disabled={disabled}
                className={cn(
                    fieldBox,
                    'flex items-center gap-2 text-left',
                    open && 'border-ring ring-[3px] ring-ring/50',
                )}
                onClick={() => setOpen((state) => !state)}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                        setOpen(false);
                    }
                }}
            >
                {current?.icon}
                <span
                    className={cn(
                        'min-w-0 flex-1 truncate',
                        !current && 'text-muted-foreground',
                    )}
                >
                    {current?.label ?? placeholder}
                </span>
                <ChevronDown
                    aria-hidden="true"
                    className={cn(
                        'size-4 shrink-0 opacity-50 transition-transform',
                        open && 'rotate-180',
                    )}
                />
            </button>
            {open && (
                <ul
                    id={listId}
                    role="listbox"
                    className="absolute top-full right-0 left-0 z-30 mt-1 max-h-60 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
                >
                    {options.map((option) => (
                        <li
                            key={option.value}
                            role="option"
                            aria-selected={option.value === value}
                            aria-disabled={option.disabled}
                            className={cn(
                                'relative flex cursor-pointer items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm hover:bg-accent hover:text-accent-foreground',
                                option.disabled &&
                                    'cursor-not-allowed opacity-50 hover:bg-transparent',
                            )}
                            onClick={() => {
                                if (option.disabled) {
                                    return;
                                }

                                onChange(option.value);
                                setOpen(false);
                            }}
                        >
                            {option.icon}
                            <span className="min-w-0 flex-1 truncate">
                                {option.label}
                            </span>
                            {option.value === value && (
                                <Check
                                    aria-hidden="true"
                                    className="absolute right-2 size-4"
                                />
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/**
 * Список <option> превращается в CtSelect, чтобы старые экраны не менялись по структуре.
 */
export function LabeledSelect({
    label,
    value,
    onChange,
    children,
    id,
    help,
    className,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    children: ReactNode;
    id?: string;
    help?: boolean;
    className?: string;
}) {
    const generated = useId();
    const controlId = id ?? generated;
    const options = Children.toArray(children)
        .filter(
            (
                child,
            ): child is ReactElement<{ value: string; children: ReactNode }> =>
                isValidElement(child),
        )
        .map((child) => ({
            value: String(child.props.value ?? ''),
            label: Children.toArray(child.props.children)
                .filter(
                    (part) =>
                        typeof part === 'string' || typeof part === 'number',
                )
                .join(''),
        }));

    return (
        <CtField
            label={label}
            htmlFor={controlId}
            help={help}
            className={className}
        >
            <CtSelect
                id={controlId}
                value={value}
                options={options}
                onChange={onChange}
                ariaLabel={label}
            />
        </CtField>
    );
}

export function CtNumber({
    id,
    value,
    onChange,
    min = 0,
    max = 100,
    suffix,
    ariaLabel,
    disabled = false,
    slider = true,
    className,
    badge,
    onBadge,
}: {
    id?: string;
    value: number;
    onChange: (value: number) => void;
    min?: number;
    max?: number;
    suffix?: string;
    ariaLabel?: string;
    disabled?: boolean;
    slider?: boolean;
    className?: string;
    badge?: string;
    onBadge?: () => void;
}) {
    const span = Math.max(1, max - min);
    const percent = Math.min(100, Math.max(0, ((value - min) / span) * 100));
    // Пока идёт ввод, держим набранный текст: «24» не превращается в «64» из-за min.
    const [draft, setDraft] = useState<string | null>(null);

    return (
        <div className={cn('relative', className)}>
            <input
                id={id}
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                aria-label={ariaLabel}
                disabled={disabled}
                value={draft ?? (Number.isFinite(value) ? value : 0)}
                onBlur={() => {
                    if (draft === null) {
                        return;
                    }

                    const next = Number(draft);

                    onChange(
                        draft.trim() !== '' && Number.isFinite(next)
                            ? Math.min(max, Math.max(min, next))
                            : min,
                    );
                    setDraft(null);
                }}
                className={cn(
                    fieldBox,
                    suffix || badge ? 'pr-10' : 'pr-3',
                    '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
                )}
                onChange={(event) => {
                    const raw = event.target.value;
                    const next = Number(raw);

                    if (raw.trim() === '' || !Number.isFinite(next)) {
                        setDraft(raw);

                        return;
                    }

                    if (next > max) {
                        setDraft(String(max));
                        onChange(max);

                        return;
                    }

                    setDraft(raw);

                    if (next >= min) {
                        onChange(next);
                    }
                }}
            />
            {suffix && !badge && (
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                    {suffix}
                </span>
            )}
            {badge && (
                <button
                    type="button"
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-sm bg-primary px-1.5 py-0.5 text-xs text-primary-foreground hover:bg-primary/90"
                    onClick={onBadge}
                >
                    {badge}
                </button>
            )}
            {slider && !disabled && (
                <>
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-0 left-2 h-0.5 rounded-full bg-primary"
                        style={{
                            width: `calc((100% - 1rem) * ${percent / 100})`,
                        }}
                    />
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-0 size-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-primary"
                        style={{
                            left: `calc(0.5rem + (100% - 1rem) * ${percent / 100})`,
                        }}
                    />
                    <input
                        type="range"
                        tabIndex={-1}
                        aria-hidden="true"
                        min={min}
                        max={max}
                        value={Math.min(max, Math.max(min, value))}
                        className="absolute -bottom-1.5 left-2 h-3 w-[calc(100%-1rem)] cursor-pointer opacity-0"
                        onChange={(event) =>
                            onChange(Number(event.target.value))
                        }
                    />
                </>
            )}
        </div>
    );
}

export function NumberField({
    label,
    value,
    onChange,
    min = 0,
    max = 100,
    suffix = 'px',
    badge,
    onBadge,
    help,
    disabled = false,
}: {
    label: string;
    value: number;
    onChange: (value: number) => void;
    min?: number;
    max?: number;
    suffix?: string;
    badge?: string;
    onBadge?: () => void;
    help?: boolean;
    disabled?: boolean;
}) {
    const id = useId();

    return (
        <CtField label={label} htmlFor={id} help={help}>
            <CtNumber
                id={id}
                value={value}
                min={min}
                max={max}
                suffix={suffix}
                badge={badge}
                onBadge={onBadge}
                disabled={disabled || badge === 'Авто'}
                onChange={onChange}
            />
        </CtField>
    );
}

export function CtInput(props: InputHTMLAttributes<HTMLInputElement>) {
    return <input {...props} className={cn(fieldBox, props.className)} />;
}

export function CtTextarea({
    className,
    ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
    return (
        <textarea
            {...props}
            className={cn(fieldBox, 'h-auto min-h-16 py-1.5', className)}
        />
    );
}

export function CtCheckbox({
    checked,
    onCheckedChange,
    disabled = false,
    label,
    hint,
    id,
    ariaLabel,
}: {
    checked: boolean;
    onCheckedChange?: (checked: boolean) => void;
    disabled?: boolean;
    label?: ReactNode;
    hint?: string;
    id?: string;
    ariaLabel?: string;
}) {
    const generated = useId();
    const controlId = id ?? generated;

    return (
        <div className="flex items-start gap-2">
            <Checkbox
                id={controlId}
                checked={checked}
                aria-label={ariaLabel}
                disabled={disabled}
                className="mt-px"
                onCheckedChange={() => onCheckedChange?.(!checked)}
            />
            {(label || hint) && (
                <label
                    htmlFor={controlId}
                    className={cn(
                        'text-sm leading-snug text-foreground',
                        !disabled && 'cursor-pointer',
                        disabled && 'opacity-50',
                    )}
                >
                    {label}
                    {hint && (
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                            {hint}
                        </span>
                    )}
                </label>
            )}
        </div>
    );
}

export function BlockToggle({
    label,
    checked,
    disabled,
    onChange,
    hint,
}: {
    label: string;
    checked: boolean;
    disabled?: boolean;
    onChange?: () => void;
    hint?: string;
}) {
    return (
        <CtCheckbox
            label={label}
            hint={hint}
            checked={checked}
            disabled={disabled}
            onCheckedChange={() => onChange?.()}
        />
    );
}

export function CtSwitch({
    checked,
    onChange,
    label,
}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            data-state={checked ? 'checked' : 'unchecked'}
            className="peer inline-flex h-[1.15rem] w-8 shrink-0 items-center rounded-full border border-transparent shadow-xs transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input"
            onClick={() => onChange(!checked)}
        >
            <span
                data-state={checked ? 'checked' : 'unchecked'}
                className="pointer-events-none block size-4 rounded-full bg-background ring-0 transition-transform data-[state=checked]:translate-x-[calc(100%-2px)] data-[state=unchecked]:translate-x-0"
            />
        </button>
    );
}

export function CtButton({
    tone = 'brown',
    icon,
    className,
    children,
    ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
    tone?: 'brown' | 'sand' | 'accent' | 'ghost';
    icon?: ReactNode;
}) {
    return (
        <Button
            type="button"
            size="sm"
            variant={
                tone === 'sand'
                    ? 'secondary'
                    : tone === 'ghost'
                      ? 'ghost'
                      : 'default'
            }
            {...props}
            className={className}
        >
            {icon}
            {children}
        </Button>
    );
}

export function CtColor({
    label,
    color,
    opacity,
    onColor,
    onOpacity,
    showOpacity = true,
    compact = false,
}: {
    label: string;
    color: string;
    opacity?: number;
    onColor: (color: string) => void;
    onOpacity?: (opacity: number) => void;
    showOpacity?: boolean;
    compact?: boolean;
}) {
    const [draft, setDraft] = useState<string | null>(null);
    const hex = color.replace('#', '').toUpperCase();

    return (
        <div className="flex items-center gap-2">
            <label className="relative flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-input bg-transparent pl-1.5 text-sm shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30">
                <span
                    className={cn(
                        'inline-block h-5 rounded-sm border border-black/10',
                        compact ? 'w-5' : 'w-9',
                    )}
                    style={{ background: color }}
                />
                <input
                    type="color"
                    aria-label={label}
                    value={color}
                    className="absolute top-0 left-0 h-full w-12 cursor-pointer opacity-0"
                    onChange={(event) => onColor(event.target.value)}
                />
                {!compact && (
                    <ChevronDown
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-muted-foreground"
                    />
                )}
                <span className="text-muted-foreground">#</span>
                <input
                    aria-label={`${label}: HEX`}
                    value={draft ?? hex}
                    maxLength={6}
                    className="w-full min-w-0 bg-transparent pr-3 text-foreground uppercase outline-none"
                    onChange={(event) => {
                        const value = event.target.value
                            .replace(/[^0-9a-fA-F]/g, '')
                            .toUpperCase();
                        setDraft(value);

                        if (value.length === 6) {
                            onColor(`#${value}`);
                        }
                    }}
                    onBlur={() => setDraft(null)}
                />
            </label>
            {showOpacity && opacity !== undefined && onOpacity && (
                <CtNumber
                    className={cn('shrink-0', compact ? 'w-[60px]' : 'w-24')}
                    value={opacity}
                    min={0}
                    max={100}
                    suffix={compact ? undefined : '%'}
                    ariaLabel={`${label}: непрозрачность`}
                    onChange={onOpacity}
                />
            )}
        </div>
    );
}

export function ColorRow({
    label,
    color,
    opacity,
    onColor,
    onOpacity,
}: {
    label: string;
    color: string;
    opacity: number;
    onColor: (color: string) => void;
    onOpacity: (opacity: number) => void;
}) {
    return (
        <CtField label={label}>
            <CtColor
                label={label}
                color={color}
                opacity={opacity}
                onColor={onColor}
                onOpacity={onOpacity}
            />
        </CtField>
    );
}

export function CtIconChoice<T extends string>({
    value,
    onChange,
    items,
    label,
}: {
    value: T;
    onChange: (value: T) => void;
    items: { value: T; label: string; icon: ReactNode }[];
    label: string;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className="flex h-9 items-center justify-between rounded-lg bg-muted p-[3px]"
        >
            {items.map((item) => (
                <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={value === item.value}
                    aria-label={item.label}
                    title={item.label}
                    className={cn(
                        'inline-flex h-full flex-1 items-center justify-center rounded-md transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                        value === item.value
                            ? 'bg-background text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                    onClick={() => onChange(item.value)}
                >
                    {item.icon}
                </button>
            ))}
        </div>
    );
}

export function CornerIcon({
    corner,
}: {
    corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}) {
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
            <rect
                x={corner.endsWith('left') ? 1.5 : 7.5}
                y={corner.startsWith('top') ? 1.5 : 7.5}
                width="7"
                height="7"
                fill="currentColor"
            />
        </svg>
    );
}

export function RadiusIcon({ kind }: { kind: 'square' | 'soft' | 'round' }) {
    return (
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
            <rect
                x="1.5"
                y="1.5"
                width="13"
                height="13"
                rx={kind === 'square' ? 0 : kind === 'soft' ? 3.5 : 6.5}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
            />
        </svg>
    );
}

export function CtSection({
    title,
    help,
    children,
    first = false,
    className,
}: {
    title?: string;
    help?: boolean;
    children: ReactNode;
    first?: boolean;
    className?: string;
}) {
    return (
        <section
            className={cn('grid gap-4 py-5', !first && 'border-t', className)}
        >
            {title && (
                <h3 className="flex items-center gap-1.5 text-base font-semibold text-foreground">
                    {title}
                    {help && <CtHelp />}
                </h3>
            )}
            {children}
        </section>
    );
}

export function PanelHead({
    caption,
    title,
    switcher,
    onClose,
}: {
    caption: string;
    title: string;
    switcher?: ReactNode;
    onClose?: () => void;
}) {
    return (
        <div className="relative pb-3">
            <p className="text-[13px] leading-4 text-muted-foreground">
                {caption}
            </p>
            <div className="mt-1 flex items-center">
                {switcher ?? (
                    <h2 className="text-base font-semibold text-foreground">
                        {title}
                    </h2>
                )}
                {onClose && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Закрыть настройки элемента"
                        className="ml-auto"
                        onClick={onClose}
                    >
                        <X aria-hidden="true" />
                    </Button>
                )}
            </div>
        </div>
    );
}

export function ElementSwitcher({
    value,
    items,
    onChange,
}: {
    value: string;
    items: { value: string; label: string }[];
    onChange: (value: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const current = items.find((item) => item.value === value);

    useEffect(() => {
        if (!open) {
            return;
        }

        function close(event: MouseEvent) {
            if (!root.current?.contains(event.target as Node)) {
                setOpen(false);
            }
        }

        document.addEventListener('mousedown', close);

        return () => document.removeEventListener('mousedown', close);
    }, [open]);

    return (
        <div ref={root} className="relative">
            <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                className="flex items-center gap-1 rounded-sm text-base font-semibold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                onClick={() => setOpen((state) => !state)}
            >
                {current?.label}
                <ChevronDown className="size-4" aria-hidden="true" />
            </button>
            {open && (
                <ul
                    role="listbox"
                    className="absolute top-full left-[-6px] z-30 mt-1 max-h-[360px] w-[calc(100%+80px)] min-w-64 overflow-y-auto rounded-md border bg-popover p-1 text-sm font-normal text-popover-foreground shadow-md"
                >
                    {items.map((item) => (
                        <li
                            key={item.value}
                            role="option"
                            aria-selected={item.value === value}
                            className={cn(
                                'cursor-pointer rounded-sm px-2 py-1.5 hover:bg-accent hover:text-accent-foreground',
                                item.value === value && 'bg-accent',
                            )}
                            onClick={() => {
                                onChange(item.value);
                                setOpen(false);
                            }}
                        >
                            {item.label}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export function LockToggle({
    locked,
    onChange,
}: {
    locked: boolean;
    onChange: (locked: boolean) => void;
}) {
    const Icon = locked ? Lock : LockOpen;

    return (
        <Button
            type="button"
            variant={locked ? 'secondary' : 'ghost'}
            size="icon"
            aria-pressed={locked}
            aria-label="Сохранять пропорции"
            className="mt-5"
            onClick={() => onChange(!locked)}
        >
            <Icon aria-hidden="true" />
        </Button>
    );
}

export function IconGhost({
    label,
    kind,
    onClick,
}: {
    label: string;
    kind: 'pencil' | 'trash';
    onClick?: () => void;
}) {
    const Icon = kind === 'pencil' ? Pencil : Trash2;

    return (
        <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={label}
            className={cn(
                'text-muted-foreground',
                kind === 'trash' && 'hover:text-destructive',
            )}
            onClick={onClick}
        >
            <Icon aria-hidden="true" />
        </Button>
    );
}
