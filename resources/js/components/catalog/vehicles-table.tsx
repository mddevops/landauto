import { Link, router } from '@inertiajs/react';
import {
    createDataTableColumnHelper,
    mergeTableMessages,
    useDataTable,
    type DataTableRow,
} from '@querycn/table-react';
import {
    Eye,
    EyeOff,
    FolderMinus,
    FolderPlus,
    Gauge,
    Globe,
    ListChecks,
    Trash2,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ConfirmDialog } from '@/components/catalog/photo-parts';
import {
    FacetedFilter,
    type FacetOption,
} from '@/components/catalog/faceted-filter';
import { VehicleCardGrid } from '@/components/catalog/vehicle-card-grid';
import {
    ColorDots,
    modificationsCount,
    PublicationBadge,
    RowActions,
    VehiclePicture,
} from '@/components/catalog/vehicle-list-parts';
import { useViewMode, ViewToggle } from '@/components/catalog/view-toggle';
import { DataTable } from '@/components/data-table/data-table';
import { DataTablePagination } from '@/components/data-table/data-table-pagination';
import { DataTableSearch } from '@/components/data-table/data-table-search';
import { DataTableSortMenu } from '@/components/data-table/data-table-sort-menu';
import { createSelectionColumn } from '@/components/data-table/data-table-selection-column';
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar';
import { ruTableMessages } from '@/components/data-table/ru-messages';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { bulk, show } from '@/routes/workspace/vehicles';
import type { VehicleCard, VehicleCollection } from '@/types/catalog';

const EMPTY_TEXT = 'Автомобили не найдены. Измените поиск или фильтры.';

const messages = mergeTableMessages(ruTableMessages, {
    states: { empty: EMPTY_TEXT },
});

const SEARCH_COLUMNS = ['title', 'year'] as const;

/** 12 divides into three cards per row, so the card view never ends on a half row. */
const PAGE_SIZES = { defaultPageSize: 12, pageSizes: [12, 24, 48, 96] };

const getRowId = (vehicle: VehicleCard) => vehicle.public_id;

const column = createDataTableColumnHelper<VehicleCard>();

const columns = [
    createSelectionColumn<VehicleCard>(messages),
    column.display({
        id: 'photo',
        header: 'Фото',
        size: 96,
        enableSorting: false,
        cell: ({ row }) => (
            <VehiclePicture
                vehicle={row.original}
                className="aspect-[4/3] w-[4.5rem] rounded-md border"
            />
        ),
    }),
    column.accessor('title', {
        header: 'Название',
        size: 190,
        cell: ({ row }) => (
            <Link
                href={show.url(row.original.public_id)}
                className="block truncate font-medium hover:underline focus-visible:underline"
            >
                {row.original.title}
            </Link>
        ),
    }),
    column.display({
        id: 'colors',
        header: 'Цвета',
        size: 110,
        enableSorting: false,
        cell: ({ row }) => <ColorDots swatches={row.original.swatches} />,
    }),
    column.accessor((vehicle) => vehicle.year ?? '', {
        id: 'year',
        header: 'Год',
        size: 72,
        cell: ({ getValue }) => getValue() || '—',
    }),
    column.accessor(modificationsCount, {
        id: 'modifications',
        header: 'Модификаций',
        size: 132,
        cell: ({ getValue }) => (
            <Badge variant="secondary" className="gap-1 tabular-nums">
                <Gauge aria-hidden="true" />
                {getValue()}
            </Badge>
        ),
    }),
    column.accessor((vehicle) => vehicle.trims.length, {
        id: 'equipments',
        header: 'Комплектаций',
        size: 132,
        cell: ({ getValue }) => (
            <Badge variant="secondary" className="gap-1 tabular-nums">
                <ListChecks aria-hidden="true" />
                {getValue()}
            </Badge>
        ),
    }),
    column.accessor((vehicle) => (vehicle.status ? 1 : 0), {
        id: 'status',
        header: 'Статус',
        size: 120,
        cell: ({ row }) => <PublicationBadge published={row.original.status} />,
    }),
    column.accessor(
        (vehicle) => vehicle.sites.map((site) => site.name).join(', '),
        {
            id: 'sites',
            header: 'Сайты',
            size: 160,
            cell: ({ row }) => {
                const list = row.original.sites;

                if (list.length === 0) {
                    return <span className="text-muted-foreground">—</span>;
                }

                if (list.length === 1) {
                    return (
                        <span className="truncate" title={list[0].name}>
                            {list[0].name}
                        </span>
                    );
                }

                return (
                    <Badge
                        variant="secondary"
                        className="tabular-nums"
                        title={list.map((site) => site.name).join(', ')}
                    >
                        {list.length}
                    </Badge>
                );
            },
        },
    ),
    column.display({
        id: 'actions',
        header: () => <span className="sr-only">Действия</span>,
        size: 56,
        enableSorting: false,
        enableHiding: false,
        enableResizing: false,
        meta: {
            label: 'Действия',
            defaultPinned: 'end',
            enableOrdering: false,
        },
        cell: ({ row }) => <RowActions vehicle={row.original} />,
    }),
];

type Sites = { public_id: string; name: string }[];

/**
 * Catalog vehicles as a data table or as cards (the choice is remembered): filters (mark, model,
 * year, publication status), search, sorting, pages and bulk actions on the selected rows.
 */
export function VehiclesTable({
    vehicles,
    collections,
    sites,
    currentCollection,
}: {
    vehicles: VehicleCard[];
    collections: VehicleCollection[];
    sites: Sites;
    currentCollection: VehicleCollection | null;
}) {
    const [view, setView] = useViewMode('workspace-vehicles-cards', 'cards');
    const [marks, setMarks] = useState<string[]>([]);
    const [models, setModels] = useState<string[]>([]);
    const [years, setYears] = useState<string[]>([]);
    const [publication, setPublication] = useState<string[]>([]);
    const [siteFilter, setSiteFilter] = useState<string[]>([]);

    const options = useMemo(() => {
        const markCounts = new Map<string, FacetOption>();
        const modelCounts = new Map<string, FacetOption>();
        const yearCounts = new Map<number, number>();
        const siteCounts = new Map<string, FacetOption>();

        const bump = (
            map: Map<string, FacetOption>,
            value: string,
            label: string,
        ) => {
            const item = map.get(value) ?? { value, label, count: 0 };
            item.count = (item.count ?? 0) + 1;
            map.set(value, item);
        };

        for (const vehicle of vehicles) {
            if (vehicle.mark) {
                bump(markCounts, vehicle.mark.url, vehicle.mark.name);
            }

            if (
                vehicle.model &&
                (marks.length === 0 || marks.includes(vehicle.mark?.url ?? ''))
            ) {
                bump(modelCounts, vehicle.model.url, vehicle.model.name);
            }

            if (vehicle.year !== null) {
                yearCounts.set(
                    vehicle.year,
                    (yearCounts.get(vehicle.year) ?? 0) + 1,
                );
            }

            for (const site of vehicle.sites ?? []) {
                bump(siteCounts, site.public_id, site.name);
            }
        }

        const byLabel = (a: FacetOption, b: FacetOption) =>
            a.label.localeCompare(b.label, 'ru');

        return {
            marks: [...markCounts.values()].sort(byLabel),
            models: [...modelCounts.values()].sort(byLabel),
            years: [...yearCounts.entries()]
                .sort((a, b) => b[0] - a[0])
                .map(([value, count]) => ({
                    value: String(value),
                    label: String(value),
                    count,
                })),
            publication: [
                {
                    value: 'published',
                    label: 'Опубликован',
                    count: vehicles.filter((vehicle) => vehicle.status).length,
                },
                {
                    value: 'draft',
                    label: 'Черновик',
                    count: vehicles.filter((vehicle) => !vehicle.status).length,
                },
            ],
            sites: [...siteCounts.values()].sort(byLabel),
        };
    }, [vehicles, marks]);

    const rows = useMemo(
        () =>
            vehicles.filter(
                (vehicle) =>
                    (marks.length === 0 ||
                        marks.includes(vehicle.mark?.url ?? '')) &&
                    (models.length === 0 ||
                        models.includes(vehicle.model?.url ?? '')) &&
                    (years.length === 0 ||
                        years.includes(String(vehicle.year))) &&
                    (publication.length === 0 ||
                        publication.includes(
                            vehicle.status ? 'published' : 'draft',
                        )) &&
                    (siteFilter.length === 0 ||
                        (vehicle.sites ?? []).some((site) =>
                            siteFilter.includes(site.public_id),
                        )),
            ),
        [vehicles, marks, models, years, publication, siteFilter],
    );

    const table = useDataTable({
        data: rows,
        columns,
        getRowId,
        searchColumns: SEARCH_COLUMNS,
        storageKey: 'workspace-vehicles',
        url: PAGE_SIZES,
    });

    const filtersActive =
        marks.length +
            models.length +
            years.length +
            publication.length +
            siteFilter.length >
        0;

    const run = (
        rowsSelected: DataTableRow<VehicleCard>[],
        action: string,
        extra: Record<string, string> = {},
    ) =>
        router.post(
            bulk.url(),
            {
                action,
                vehicles: rowsSelected.map((row) => row.original.public_id),
                ...extra,
            },
            {
                preserveScroll: true,
                onSuccess: () => table.resetRowSelection(true),
            },
        );

    return (
        <div className="flex min-w-0 flex-col gap-3">
            <DataTableToolbar
                table={table}
                messages={messages}
                columnsMenu={false}
                selectionActions={(selected) => (
                    <>
                        <TargetMenu
                            label="На сайт"
                            icon={<Globe aria-hidden="true" />}
                            empty="Нет сайтов, куда можно добавлять автомобили."
                            items={sites.map((site) => ({
                                id: site.public_id,
                                name: site.name,
                            }))}
                            onPick={(site) =>
                                run(selected, 'copy_to_site', { site })
                            }
                        />
                        <TargetMenu
                            label="В подборку"
                            icon={<FolderPlus aria-hidden="true" />}
                            empty="Сначала создайте подборку."
                            items={collections.map((item) => ({
                                id: item.public_id,
                                name: item.name,
                            }))}
                            onPick={(collection) =>
                                run(selected, 'add_to_collection', {
                                    collection,
                                })
                            }
                        />
                        {currentCollection && (
                            <ActionIcon
                                label="Убрать из подборки"
                                onClick={() =>
                                    run(selected, 'remove_from_collection', {
                                        collection: currentCollection.public_id,
                                    })
                                }
                            >
                                <FolderMinus aria-hidden="true" />
                            </ActionIcon>
                        )}
                        <ActionIcon
                            label="Опубликовать"
                            onClick={() => run(selected, 'restore')}
                        >
                            <Eye aria-hidden="true" />
                        </ActionIcon>
                        <ActionIcon
                            label="В черновик"
                            onClick={() => run(selected, 'archive')}
                        >
                            <EyeOff aria-hidden="true" />
                        </ActionIcon>
                        <ConfirmDialog
                            title={`Удалить автомобили: ${selected.length}?`}
                            description="Автомобили и их фото будут удалены из Каталога. Копии на сайтах не изменятся."
                            onConfirm={() => run(selected, 'delete')}
                            trigger={
                                <ActionIcon label="Удалить" destructive>
                                    <Trash2 aria-hidden="true" />
                                </ActionIcon>
                            }
                        />
                    </>
                )}
            >
                <DataTableSearch
                    table={table}
                    messages={messages}
                    placeholder="Найти автомобиль"
                />
                <FacetedFilter
                    label="Марка"
                    searchPlaceholder="Найти марку"
                    searchable
                    options={options.marks}
                    selected={marks}
                    onChange={(next) => {
                        setMarks(next);
                        // Keep only the models that still belong to the chosen marks.
                        const available = new Set(
                            vehicles
                                .filter(
                                    (vehicle) =>
                                        next.length === 0 ||
                                        next.includes(vehicle.mark?.url ?? ''),
                                )
                                .map((vehicle) => vehicle.model?.url),
                        );
                        setModels((current) =>
                            current.filter((url) => available.has(url)),
                        );
                    }}
                />
                <FacetedFilter
                    label="Модель"
                    searchPlaceholder="Найти модель"
                    searchable
                    options={options.models}
                    selected={models}
                    onChange={setModels}
                />
                <FacetedFilter
                    label="Год"
                    options={options.years}
                    selected={years}
                    onChange={setYears}
                />
                <FacetedFilter
                    label="Статус"
                    options={options.publication}
                    selected={publication}
                    onChange={setPublication}
                />
                {options.sites.length > 0 && (
                    <FacetedFilter
                        label="Сайт"
                        searchPlaceholder="Найти сайт"
                        searchable
                        options={options.sites}
                        selected={siteFilter}
                        onChange={setSiteFilter}
                    />
                )}
                {filtersActive && (
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            setMarks([]);
                            setModels([]);
                            setYears([]);
                            setPublication([]);
                            setSiteFilter([]);
                        }}
                    >
                        Сбросить
                        <X aria-hidden="true" />
                    </Button>
                )}
                <div className="ml-auto flex items-center gap-2">
                    <DataTableSortMenu table={table} />
                    <ViewToggle value={view} onChange={setView} />
                </div>
            </DataTableToolbar>
            {view === 'table' ? (
                <div className="overflow-hidden rounded-md border">
                    <DataTable table={table} messages={messages} />
                </div>
            ) : (
                <VehicleCardGrid table={table} emptyText={EMPTY_TEXT} />
            )}
            <DataTablePagination table={table} messages={messages} compact />
        </div>
    );
}

function ActionIcon({
    label,
    children,
    onClick,
    destructive = false,
}: {
    label: string;
    children: ReactNode;
    onClick?: () => void;
    destructive?: boolean;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={label}
                    onClick={onClick}
                    className={
                        destructive
                            ? 'text-destructive hover:bg-destructive/10 hover:text-destructive'
                            : undefined
                    }
                >
                    {children}
                </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

function TargetMenu({
    label,
    icon,
    empty,
    items,
    onPick,
}: {
    label: string;
    icon: ReactNode;
    empty: string;
    items: { id: string; name: string }[];
    onPick: (id: string) => void;
}) {
    return (
        <DropdownMenu>
            <Tooltip>
                <TooltipTrigger asChild>
                    <DropdownMenuTrigger asChild>
                        <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={label}
                        >
                            {icon}
                        </Button>
                    </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>{label}</TooltipContent>
            </Tooltip>
            <DropdownMenuContent
                align="end"
                className="max-h-72 overflow-y-auto"
            >
                <DropdownMenuLabel>{label}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {items.length === 0 ? (
                    <p className="px-2 py-1.5 text-sm text-muted-foreground">
                        {empty}
                    </p>
                ) : (
                    items.map((item) => (
                        <DropdownMenuItem
                            key={item.id}
                            onSelect={() => onPick(item.id)}
                        >
                            {item.name}
                        </DropdownMenuItem>
                    ))
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
