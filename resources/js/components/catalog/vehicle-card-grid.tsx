import { Link } from '@inertiajs/react';
import type { DataTableInstance } from '@querycn/table-react';
import { CalendarDays, Gauge, ListChecks } from 'lucide-react';
import {
    ColorDots,
    modificationsCount,
    PublicationBadge,
    RowActions,
    VehiclePicture,
} from '@/components/catalog/vehicle-list-parts';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { show } from '@/routes/workspace/vehicles';
import type { VehicleCard } from '@/types/catalog';

/**
 * The current page of the vehicles table as cards, four in a row on a wide screen. It reads the
 * same table instance as the table view, so search, filters, pages and the selection bar work
 * identically in both views.
 */
export function VehicleCardGrid({
    table,
    emptyText,
}: {
    table: DataTableInstance<VehicleCard>;
    emptyText: string;
}) {
    // Cards read the table's selection state: keep them out of the React Compiler's cache.
    'use no memo';
    const rows = table.getRowModel().rows;

    if (rows.length === 0) {
        return (
            <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                {emptyText}
            </p>
        );
    }

    return (
        <div className="@container">
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {rows.map((row) => {
                    const vehicle = row.original;
                    const selected = row.getIsSelected();
                    const modifications = modificationsCount(vehicle);

                    return (
                        <li
                            key={row.id}
                            data-state={selected ? 'selected' : undefined}
                            className={cn(
                                'group relative flex flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-xs transition-shadow hover:shadow-md',
                                selected &&
                                    'border-primary ring-1 ring-primary',
                            )}
                        >
                            <div className="relative">
                                <Link
                                    href={show.url(vehicle.public_id)}
                                    tabIndex={-1}
                                    aria-hidden="true"
                                    className="block"
                                >
                                    <VehiclePicture
                                        vehicle={vehicle}
                                        className="aspect-[16/10] w-full"
                                        imageClassName="transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02]"
                                    />
                                </Link>
                                <Checkbox
                                    checked={selected}
                                    aria-label={`Выбрать: ${vehicle.title}`}
                                    className="absolute top-3 left-3 size-5 bg-background"
                                    onCheckedChange={(value) =>
                                        row.toggleSelected(value === true)
                                    }
                                />
                                <div className="absolute top-2 right-2">
                                    <RowActions
                                        vehicle={vehicle}
                                        className="bg-background/90 hover:bg-background"
                                    />
                                </div>
                                {vehicle.year !== null && (
                                    <Badge className="absolute bottom-3 left-3 gap-1">
                                        <CalendarDays aria-hidden="true" />
                                        {vehicle.year}
                                    </Badge>
                                )}
                                <div className="absolute right-3 bottom-3">
                                    <PublicationBadge
                                        published={vehicle.status}
                                    />
                                </div>
                            </div>
                            <div className="flex flex-1 flex-col gap-3 p-4">
                                <div className="min-w-0 space-y-0.5">
                                    <h3 className="truncate font-semibold">
                                        <Link
                                            href={show.url(vehicle.public_id)}
                                            className="hover:underline focus-visible:underline"
                                        >
                                            {vehicle.title}
                                        </Link>
                                    </h3>
                                    <p className="truncate text-sm text-muted-foreground">
                                        {[vehicle.generation, vehicle.series]
                                            .filter(Boolean)
                                            .join(' · ') || '—'}
                                    </p>
                                </div>
                                <ColorDots swatches={vehicle.swatches} />
                                <div className="mt-auto flex flex-wrap items-center gap-1.5">
                                    <Badge
                                        variant="secondary"
                                        className="gap-1 tabular-nums"
                                    >
                                        <Gauge aria-hidden="true" />
                                        Модификаций: {modifications}
                                    </Badge>
                                    <Badge
                                        variant="secondary"
                                        className="gap-1 tabular-nums"
                                    >
                                        <ListChecks aria-hidden="true" />
                                        Комплектаций: {vehicle.trims.length}
                                    </Badge>
                                    {vehicle.price_from && (
                                        <span className="ml-auto text-sm font-medium">
                                            {vehicle.price_from}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
