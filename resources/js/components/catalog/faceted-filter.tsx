import { Check, CirclePlus, XCircle } from 'lucide-react';
import type { MouseEvent, KeyboardEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandSeparator,
} from '@/components/ui/command';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

export type FacetOption = {
    value: string;
    label: string;
    /** How many rows have this value; shown on the right of the option. */
    count?: number;
};

/** Options above this number get a search box. */
const SEARCH_FROM = 6;

/**
 * Table filter in the "dashed button + popover list" style: several values can be ticked, the
 * ticked ones are summarised in the button. Long lists (marks, models) get a search box.
 */
export function FacetedFilter({
    label,
    options,
    selected,
    onChange,
    searchPlaceholder,
    searchable: forceSearch = false,
    className,
}: {
    label: string;
    options: FacetOption[];
    selected: string[];
    onChange: (values: string[]) => void;
    searchPlaceholder?: string;
    /** Always show the search box (default: only for long lists). */
    searchable?: boolean;
    className?: string;
}) {
    const chosen = options.filter((option) => selected.includes(option.value));
    const searchable = forceSearch || options.length > SEARCH_FROM;

    const toggle = (value: string) =>
        onChange(
            selected.includes(value)
                ? selected.filter((item) => item !== value)
                : [...selected, value],
        );

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    size="sm"
                    className={cn('border-dashed', className)}
                >
                    {chosen.length > 0 ? (
                        <span
                            role="button"
                            tabIndex={0}
                            aria-label={`Сбросить фильтр: ${label}`}
                            className="rounded-sm opacity-70 transition-opacity hover:opacity-100"
                            onClick={(event: MouseEvent) => {
                                event.preventDefault();
                                event.stopPropagation();
                                onChange([]);
                            }}
                            onKeyDown={(event: KeyboardEvent) => {
                                if (
                                    event.key === 'Enter' ||
                                    event.key === ' '
                                ) {
                                    event.preventDefault();
                                    event.stopPropagation();
                                    onChange([]);
                                }
                            }}
                            onPointerDown={(event) => event.stopPropagation()}
                        >
                            <XCircle className="size-4" aria-hidden="true" />
                        </span>
                    ) : (
                        <CirclePlus aria-hidden="true" />
                    )}
                    {label}
                    {chosen.length > 0 && (
                        <>
                            <Separator
                                orientation="vertical"
                                className="mx-0.5 data-[orientation=vertical]:h-4"
                            />
                            <Badge
                                variant="secondary"
                                className="rounded-sm px-1 font-normal lg:hidden"
                            >
                                {chosen.length}
                            </Badge>
                            <span className="hidden items-center gap-1 lg:flex">
                                {chosen.length > 2 ? (
                                    <Badge
                                        variant="secondary"
                                        className="rounded-sm px-1 font-normal"
                                    >
                                        Выбрано: {chosen.length}
                                    </Badge>
                                ) : (
                                    chosen.map((option) => (
                                        <Badge
                                            key={option.value}
                                            variant="secondary"
                                            className="rounded-sm px-1 font-normal"
                                        >
                                            {option.label}
                                        </Badge>
                                    ))
                                )}
                            </span>
                        </>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-60 p-0">
                <Command>
                    {searchable && (
                        <CommandInput
                            placeholder={searchPlaceholder ?? `Найти: ${label}`}
                            aria-label={`Поиск: ${label}`}
                        />
                    )}
                    <CommandList>
                        <CommandEmpty>Ничего не найдено.</CommandEmpty>
                        <CommandGroup>
                            {options.map((option) => {
                                const active = selected.includes(option.value);

                                return (
                                    <CommandItem
                                        key={option.value}
                                        value={option.label}
                                        onSelect={() => toggle(option.value)}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                'flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-primary',
                                                active
                                                    ? 'bg-primary'
                                                    : 'opacity-60 [&_svg]:invisible',
                                            )}
                                        >
                                            <Check className="size-3 text-white" />
                                        </span>
                                        <span className="truncate">
                                            {option.label}
                                        </span>
                                        {option.count !== undefined && (
                                            <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
                                                {option.count}
                                            </span>
                                        )}
                                    </CommandItem>
                                );
                            })}
                        </CommandGroup>
                        {selected.length > 0 && (
                            <>
                                <CommandSeparator />
                                <CommandGroup>
                                    <CommandItem
                                        onSelect={() => onChange([])}
                                        className="justify-center text-center"
                                    >
                                        Сбросить фильтр
                                    </CommandItem>
                                </CommandGroup>
                            </>
                        )}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
