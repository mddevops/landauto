import {
    createDataTableColumnHelper,
    mergeTableMessages,
    useDataTable,
} from '@querycn/table-react';
import { Check, SearchIcon, XIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { FacetedFilter } from '@/components/catalog/faceted-filter';
import { useViewMode, ViewToggle } from '@/components/catalog/view-toggle';
import { DataTable } from '@/components/data-table/data-table';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar';
import { ruTableMessages } from '@/components/data-table/ru-messages';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '@/components/ui/input-group';
import { cn } from '@/lib/utils';

const PAGE_SIZES = { defaultPageSize: 12, pageSizes: [12, 24, 48, 96] };

type Column<T> = {
    id: string;
    header: string;
    size?: number;
    cell: (item: T) => ReactNode;
};

type Facet = {
    label: string;
    searchable?: boolean;
    searchPlaceholder?: string;
    options: { value: string; label: string; count?: number }[];
    selected: string[];
    onChange: (values: string[]) => void;
};

function normalizeSearch(value: string): string {
    return value.toLocaleLowerCase('ru').replaceAll('ё', 'е').trim();
}

/**
 * LF Table style picker for wizard steps: search, optional facets, table/cards toggle,
 * pagination. Clicking a row or card selects it (single choice).
 *
 * Search filters `rows` locally: querycn only searches accessor columns, and this picker
 * uses display cells for the visible table.
 */
export function CatalogPickList<T extends object>({
    storageKey,
    rows,
    getRowId,
    searchColumns,
    columns,
    label,
    facets = [],
    selected,
    disabled,
    onSelect,
    renderCard,
    emptyText = 'Ничего не найдено.',
}: {
    storageKey: string;
    rows: T[];
    getRowId: (item: T) => string;
    searchColumns: readonly string[];
    columns: Column<T>[];
    label: (item: T) => string;
    facets?: Facet[];
    selected?: (item: T) => boolean;
    disabled?: (item: T) => string | null;
    onSelect: (item: T) => void;
    renderCard: (
        item: T,
        state: { selected: boolean; disabled: boolean },
    ) => ReactNode;
    emptyText?: string;
}) {
    'use no memo';
    const [view, setView] = useViewMode(`wizard-${storageKey}-cards`, 'cards');
    const [query, setQuery] = useState('');
    const messages = useMemo(
        () =>
            mergeTableMessages(ruTableMessages, {
                states: { empty: emptyText },
            }),
        [emptyText],
    );

    const filteredRows = useMemo(() => {
        const words = normalizeSearch(query).split(/\s+/).filter(Boolean);

        if (words.length === 0) {
            return rows;
        }

        return rows.filter((row) => {
            const haystack = normalizeSearch(
                searchColumns
                    .map((key) => {
                        const value = (row as Record<string, unknown>)[key];

                        return typeof value === 'string' ||
                            typeof value === 'number'
                            ? String(value)
                            : '';
                    })
                    .join(' '),
            );

            return words.every((word) => haystack.includes(word));
        });
    }, [query, rows, searchColumns]);

    const helper = createDataTableColumnHelper<T>();
    const tableColumns = useMemo(
        () => [
            ...columns.map((column) =>
                helper.display({
                    id: column.id,
                    header: column.header,
                    size: column.size ?? 160,
                    enableSorting: false,
                    cell: ({ row }) => column.cell(row.original),
                }),
            ),
            helper.display({
                id: 'picked',
                header: () => <span className="sr-only">Выбрано</span>,
                size: 48,
                enableSorting: false,
                cell: ({ row }) =>
                    selected?.(row.original) ? (
                        <Check
                            className="size-4 text-primary"
                            aria-hidden="true"
                        />
                    ) : null,
            }),
        ],
        [columns, helper, selected],
    );

    const table = useDataTable({
        data: filteredRows,
        columns: tableColumns,
        getRowId,
        storageKey: `wizard-${storageKey}`,
        url: PAGE_SIZES,
    });

    const pageRows = table.getRowModel().rows;

    return (
        <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-3">
            <DataTableToolbar
                table={table}
                messages={messages}
                columnsMenu={false}
            >
                <InputGroup
                    data-slot="data-table-search"
                    className="h-8 w-full sm:w-64"
                >
                    <InputGroupAddon>
                        <SearchIcon />
                    </InputGroupAddon>
                    <InputGroupInput
                        type="search"
                        maxLength={200}
                        aria-label={messages.search.label}
                        placeholder="Найти…"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.nativeEvent.isComposing) {
                                return;
                            }

                            if (event.key === 'Escape' && query) {
                                event.preventDefault();
                                event.stopPropagation();
                                setQuery('');
                            }
                        }}
                        className="[&::-webkit-search-cancel-button]:appearance-none"
                    />
                    {query !== '' && (
                        <InputGroupAddon align="inline-end">
                            <InputGroupButton
                                size="icon-xs"
                                aria-label={messages.search.clear}
                                onClick={() => setQuery('')}
                            >
                                <XIcon />
                            </InputGroupButton>
                        </InputGroupAddon>
                    )}
                </InputGroup>
                {facets.map((facet) => (
                    <FacetedFilter
                        key={facet.label}
                        label={facet.label}
                        searchable={facet.searchable}
                        searchPlaceholder={facet.searchPlaceholder}
                        options={facet.options}
                        selected={facet.selected}
                        onChange={facet.onChange}
                    />
                ))}
                <div className="ml-auto">
                    <ViewToggle value={view} onChange={setView} />
                </div>
            </DataTableToolbar>

            {view === 'table' ? (
                <div className="overflow-hidden rounded-md border">
                    <DataTable
                        table={table}
                        messages={messages}
                        onRowClick={(row) => {
                            if (disabled?.(row.original)) {
                                return;
                            }
                            onSelect(row.original);
                        }}
                    />
                </div>
            ) : pageRows.length === 0 ? (
                <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                    {emptyText}
                </p>
            ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {pageRows.map((row) => {
                        const item = row.original;
                        const isSelected = selected?.(item) ?? false;
                        const reason = disabled?.(item) ?? null;

                        return (
                            <li key={row.id}>
                                <button
                                    type="button"
                                    aria-label={reason ?? label(item)}
                                    aria-pressed={isSelected}
                                    disabled={reason !== null}
                                    onClick={() => onSelect(item)}
                                    className={cn(
                                        'group relative flex w-full min-w-0 flex-col rounded-xl border bg-card text-left shadow-xs transition-colors outline-none hover:border-primary/40 hover:bg-accent/40 focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                        isSelected &&
                                            'border-primary ring-1 ring-primary',
                                        reason !== null &&
                                            'pointer-events-none opacity-50',
                                    )}
                                >
                                    {renderCard(item, {
                                        selected: isSelected,
                                        disabled: reason !== null,
                                    })}
                                    {isSelected && (
                                        <span className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                            <Check
                                                className="size-3"
                                                aria-hidden="true"
                                            />
                                        </span>
                                    )}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            <DataTablePagination table={table} messages={messages} compact />
        </div>
    );
}
