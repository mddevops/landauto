import { Check, ChevronsUpDown } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import { Label } from '@/components/ui/label';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

export type StockOption = {
    value: string;
    label: string;
    /** Heading in the dropdown, e.g. «Популярные». */
    group?: string;
    /** Extra text shown on the right and searchable. */
    hint?: string;
    leading?: ReactNode;
};

type FieldProps = {
    id: string;
    label: string;
    required?: boolean;
    error?: string;
    hint?: string;
    className?: string;
    children: ReactNode;
};

/** Label + control + error, the shape every stock form row uses. */
export function StockField({
    id,
    label,
    required,
    error,
    hint,
    className,
    children,
}: FieldProps) {
    return (
        <div className={cn('grid content-start gap-1.5', className)}>
            <Label htmlFor={id}>
                {label}
                {required && (
                    <span className="text-destructive" aria-hidden>
                        {' '}
                        *
                    </span>
                )}
            </Label>
            {children}
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            <InputError id={`${id}-error`} message={error} />
        </div>
    );
}

type ComboboxProps = {
    id: string;
    label: string;
    required?: boolean;
    value: string;
    options: StockOption[];
    onChange: (value: string) => void;
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    disabled?: boolean;
    loading?: boolean;
    error?: string;
    hint?: string;
    searchable?: boolean;
    className?: string;
};

function matches(_value: string, search: string, keywords?: string[]): number {
    return (keywords ?? [])
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase())
        ? 1
        : 0;
}

/** Searchable select (shadcn Popover + Command) with optional groups. */
export function StockCombobox({
    id,
    label,
    required,
    value,
    options,
    onChange,
    placeholder = 'Выберите',
    searchPlaceholder = 'Поиск…',
    emptyText = 'Ничего не найдено',
    disabled,
    loading,
    error,
    hint,
    searchable = true,
    className,
}: ComboboxProps) {
    const [open, setOpen] = useState(false);
    const selected = options.find((option) => option.value === value);
    const groups = [...new Set(options.map((option) => option.group ?? ''))];

    return (
        <StockField
            id={id}
            label={label}
            required={required}
            error={error}
            hint={hint}
            className={className}
        >
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={open}
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? `${id}-error` : undefined}
                        disabled={disabled}
                        className="w-full justify-between px-3 font-normal"
                    >
                        <span
                            className={cn(
                                'flex min-w-0 items-center gap-2 truncate',
                                !selected && 'text-muted-foreground',
                            )}
                        >
                            {selected?.leading}
                            <span className="truncate">
                                {selected?.label ?? placeholder}
                            </span>
                        </span>
                        {loading ? (
                            <Spinner className="size-4 shrink-0 opacity-60" />
                        ) : (
                            <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
                        )}
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    align="start"
                    className="w-(--radix-popover-trigger-width) min-w-64 p-0"
                >
                    <Command filter={matches}>
                        {searchable && (
                            <CommandInput placeholder={searchPlaceholder} />
                        )}
                        <CommandList>
                            <CommandEmpty>{emptyText}</CommandEmpty>
                            {groups.map((group) => (
                                <CommandGroup
                                    key={group || 'all'}
                                    heading={group || undefined}
                                >
                                    {options
                                        .filter(
                                            (option) =>
                                                (option.group ?? '') === group,
                                        )
                                        .map((option) => (
                                            <CommandItem
                                                key={`${group}|${option.value}`}
                                                value={`${group}|${option.value}`}
                                                keywords={[
                                                    option.label,
                                                    option.hint ?? '',
                                                ]}
                                                onSelect={() => {
                                                    onChange(option.value);
                                                    setOpen(false);
                                                }}
                                            >
                                                {option.leading}
                                                <span className="min-w-0 flex-1 truncate">
                                                    {option.label}
                                                </span>
                                                {option.hint && (
                                                    <span className="shrink-0 text-xs text-muted-foreground">
                                                        {option.hint}
                                                    </span>
                                                )}
                                                <Check
                                                    className={cn(
                                                        'size-4',
                                                        option.value === value
                                                            ? 'opacity-100'
                                                            : 'opacity-0',
                                                    )}
                                                />
                                            </CommandItem>
                                        ))}
                                </CommandGroup>
                            ))}
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
        </StockField>
    );
}

type SelectProps = {
    id: string;
    label: string;
    required?: boolean;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
    placeholder?: string;
    disabled?: boolean;
    error?: string;
    className?: string;
};

/** Short fixed list on the shadcn Select. */
export function StockSelect({
    id,
    label,
    required,
    value,
    options,
    onChange,
    placeholder = 'Выберите',
    disabled,
    error,
    className,
}: SelectProps) {
    return (
        <StockField
            id={id}
            label={label}
            required={required}
            error={error}
            className={className}
        >
            <Select
                value={value === '' ? undefined : value}
                onValueChange={onChange}
                disabled={disabled}
            >
                <SelectTrigger
                    id={id}
                    className="w-full"
                    aria-invalid={Boolean(error)}
                >
                    <SelectValue placeholder={placeholder} />
                </SelectTrigger>
                <SelectContent>
                    {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </StockField>
    );
}
