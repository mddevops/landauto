import { ChevronDown, Search } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { OptionSection } from '@/types/catalog';

/** Platform option list (server-side `StockOptionDictionary`). */
export type OptionGroup = {
    key: string;
    title: string;
    items: string[];
    selects: { key: string; label: string; choices: string[] }[];
};

type Availability = 'standard' | 'optional';
type MergedItem = { name: string; availability?: Availability };
type MergedGroup = {
    key: string;
    title: string;
    items: MergedItem[];
    selects: { key: string; label: string; choices: MergedItem[] }[];
};

const normalize = (name: string) =>
    name
        .toLowerCase()
        .replaceAll('ё', 'е')
        .replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * Platform list with the catalog Equipment merged in: a catalog option with the same
 * (normalized) name takes the platform name and carries its availability; catalog-only
 * options are appended to the group of the same title, or to a new group.
 */
function mergeGroups(
    groups: OptionGroup[],
    sections: OptionSection[],
): MergedGroup[] {
    const merged: MergedGroup[] = groups.map((group) => ({
        key: group.key,
        title: group.title,
        items: group.items.map((name) => ({ name })),
        selects: group.selects.map((select) => ({
            ...select,
            choices: select.choices.map((name) => ({ name })),
        })),
    }));

    const index = new Map<string, MergedItem>();

    for (const group of merged) {
        for (const item of group.items) {
            index.set(normalize(item.name), item);
        }

        for (const select of group.selects) {
            for (const choice of select.choices) {
                index.set(normalize(choice.name), choice);
            }
        }
    }

    for (const section of sections) {
        let target = merged.find(
            (group) => normalize(group.title) === normalize(section.group),
        );

        for (const item of section.items) {
            const availability = item.availability as Availability;
            const known = index.get(normalize(item.name));

            if (known) {
                known.availability = availability;

                continue;
            }

            if (!target) {
                target = {
                    key: `catalog-${normalize(section.group)}`,
                    title: section.group,
                    items: [],
                    selects: [],
                };
                merged.push(target);
            }

            const created = { name: item.name, availability };

            target.items.push(created);
            index.set(normalize(item.name), created);
        }
    }

    return merged;
}

/** Standard catalog options mapped to platform names; one choice per single-choice list. */
export function standardOptions(
    groups: OptionGroup[],
    sections: OptionSection[],
): string[] {
    const names: string[] = [];

    for (const group of mergeGroups(groups, sections)) {
        for (const item of group.items) {
            if (item.availability === 'standard') {
                names.push(item.name);
            }
        }

        for (const select of group.selects) {
            const choice = select.choices.find(
                (item) => item.availability === 'standard',
            );

            if (choice) {
                names.push(choice.name);
            }
        }
    }

    return names;
}

const NONE = '__none';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    groups: OptionGroup[];
    sections: OptionSection[];
    selected: string[];
    onChange: (selected: string[]) => void;
    loading?: boolean;
};

/**
 * «Опции» side panel: the full platform list (always available for hand picking), with
 * the options of the chosen catalog Equipment ticked.
 */
export function StockOptionsSheet({
    open,
    onOpenChange,
    groups,
    sections,
    selected,
    onChange,
    loading,
}: Props) {
    const id = useId();
    const [mode, setMode] = useState<'all' | 'selected'>('all');
    const [query, setQuery] = useState('');
    const [opened, setOpened] = useState<Set<string>>(
        () => new Set(groups.slice(0, 1).map((group) => group.key)),
    );
    const chosen = useMemo(() => new Set(selected), [selected]);
    const merged = useMemo(
        () => mergeGroups(groups, sections),
        [groups, sections],
    );
    const standard = useMemo(
        () => standardOptions(groups, sections),
        [groups, sections],
    );

    const needle = query.trim().toLowerCase();
    const filtering = needle !== '' || mode === 'selected';

    const visible = useMemo(
        () =>
            merged
                .map((group) => {
                    const matches = (name: string) =>
                        (mode === 'all' || chosen.has(name)) &&
                        (needle === '' || name.toLowerCase().includes(needle));

                    return {
                        group,
                        items: group.items.filter((item) => matches(item.name)),
                        selects: group.selects.filter(
                            (select) =>
                                select.choices.some((choice) =>
                                    chosen.has(choice.name),
                                ) ||
                                (mode === 'all' &&
                                    (needle === '' ||
                                        select.label
                                            .toLowerCase()
                                            .includes(needle))),
                        ),
                        count:
                            group.items.filter((item) => chosen.has(item.name))
                                .length +
                            group.selects.filter((select) =>
                                select.choices.some((choice) =>
                                    chosen.has(choice.name),
                                ),
                            ).length,
                    };
                })
                .filter(
                    (entry) =>
                        entry.items.length > 0 || entry.selects.length > 0,
                ),
        [merged, mode, needle, chosen],
    );

    const toggle = (name: string, checked: boolean) => {
        const next = new Set(chosen);

        if (checked) {
            next.add(name);
        } else {
            next.delete(name);
        }

        onChange([...next]);
    };

    const choose = (choices: MergedItem[], name: string) => {
        const next = new Set(chosen);

        for (const choice of choices) {
            next.delete(choice.name);
        }

        if (name !== NONE) {
            next.add(name);
        }

        onChange([...next]);
    };

    const setGroupOpen = (key: string, value: boolean) =>
        setOpened((current) => {
            const next = new Set(current);

            if (value) {
                next.add(key);
            } else {
                next.delete(key);
            }

            return next;
        });

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="w-full gap-0 sm:max-w-4xl">
                <SheetHeader className="border-b pr-12">
                    <SheetTitle>Опции</SheetTitle>
                    <SheetDescription>
                        Выбрано: {selected.length}.{' '}
                        {sections.length > 0
                            ? 'Опции комплектации из справочника отмечены, остальные можно добавить вручную.'
                            : 'Отметьте опции вручную. Если выбрать комплектацию, её опции отметятся сами.'}
                    </SheetDescription>
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                        <ToggleGroup
                            type="single"
                            variant="outline"
                            value={mode}
                            onValueChange={(value) =>
                                value && setMode(value as 'all' | 'selected')
                            }
                        >
                            <ToggleGroupItem value="all">Все</ToggleGroupItem>
                            <ToggleGroupItem value="selected">
                                Выбранные
                            </ToggleGroupItem>
                        </ToggleGroup>
                        <div className="relative min-w-40 flex-1">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                                placeholder="Найти опцию"
                                className="pl-9"
                                aria-label="Найти опцию"
                            />
                        </div>
                        {loading && <Spinner className="size-4" />}
                    </div>
                </SheetHeader>

                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4">
                    {visible.length === 0 ? (
                        <p className="py-10 text-center text-sm text-muted-foreground">
                            {mode === 'selected' && needle === ''
                                ? 'Опции пока не выбраны.'
                                : 'Ничего не найдено.'}
                        </p>
                    ) : (
                        visible.map(({ group, items, selects, count }) => (
                            <Collapsible
                                key={group.key}
                                open={filtering || opened.has(group.key)}
                                onOpenChange={(value) =>
                                    setGroupOpen(group.key, value)
                                }
                                className="rounded-lg border"
                            >
                                <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold">
                                    <span>{group.title}</span>
                                    <span className="flex items-center gap-2 text-xs font-normal text-muted-foreground">
                                        {count} выбрано
                                        <ChevronDown className="size-4" />
                                    </span>
                                </CollapsibleTrigger>
                                <CollapsibleContent className="space-y-4 border-t px-4 py-4">
                                    {selects.length > 0 && (
                                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                            {selects.map((select) => {
                                                const current =
                                                    select.choices.find(
                                                        (choice) =>
                                                            chosen.has(
                                                                choice.name,
                                                            ),
                                                    );
                                                const selectId = `${id}-${select.key}`;

                                                return (
                                                    <div
                                                        key={select.key}
                                                        className="space-y-1.5"
                                                    >
                                                        <label
                                                            htmlFor={selectId}
                                                            className="text-xs text-muted-foreground"
                                                        >
                                                            {select.label}
                                                        </label>
                                                        <Select
                                                            value={
                                                                current?.name ??
                                                                NONE
                                                            }
                                                            onValueChange={(
                                                                value,
                                                            ) =>
                                                                choose(
                                                                    select.choices,
                                                                    value,
                                                                )
                                                            }
                                                        >
                                                            <SelectTrigger
                                                                id={selectId}
                                                                className="w-full"
                                                            >
                                                                <SelectValue />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem
                                                                    value={NONE}
                                                                >
                                                                    Не выбрано
                                                                </SelectItem>
                                                                {select.choices.map(
                                                                    (
                                                                        choice,
                                                                    ) => (
                                                                        <SelectItem
                                                                            key={
                                                                                choice.name
                                                                            }
                                                                            value={
                                                                                choice.name
                                                                            }
                                                                        >
                                                                            {
                                                                                choice.name
                                                                            }
                                                                            {choice.availability ===
                                                                                'optional' &&
                                                                                ' · за доплату'}
                                                                        </SelectItem>
                                                                    ),
                                                                )}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                    {items.length > 0 && (
                                        <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                            {items.map((item, index) => {
                                                const itemId = `${id}-${group.key}-${index}`;

                                                return (
                                                    <li
                                                        key={item.name}
                                                        className="flex items-start gap-2"
                                                    >
                                                        <Checkbox
                                                            id={itemId}
                                                            className="mt-0.5"
                                                            checked={chosen.has(
                                                                item.name,
                                                            )}
                                                            onCheckedChange={(
                                                                checked,
                                                            ) =>
                                                                toggle(
                                                                    item.name,
                                                                    checked ===
                                                                        true,
                                                                )
                                                            }
                                                        />
                                                        <label
                                                            htmlFor={itemId}
                                                            className="text-sm leading-snug"
                                                        >
                                                            {item.name}
                                                            {item.availability ===
                                                                'optional' && (
                                                                <span className="ml-1 text-xs text-muted-foreground">
                                                                    · за доплату
                                                                </span>
                                                            )}
                                                        </label>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}
                                </CollapsibleContent>
                            </Collapsible>
                        ))
                    )}
                </div>

                <SheetFooter className="flex-row items-center justify-between border-t">
                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={standard.length === 0}
                            onClick={() =>
                                onChange([
                                    ...new Set([...selected, ...standard]),
                                ])
                            }
                        >
                            Отметить опции комплектации
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            disabled={selected.length === 0}
                            onClick={() => onChange([])}
                        >
                            Сбросить
                        </Button>
                    </div>
                    <Button type="button" onClick={() => onOpenChange(false)}>
                        Готово
                    </Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
