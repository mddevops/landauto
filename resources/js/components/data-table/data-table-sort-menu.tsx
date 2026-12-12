'use client';

import type { DataTableInstance } from '@querycn/table-react';
import { ArrowDownUp } from 'lucide-react';

import { getColumnLabel } from '@/components/data-table/column-label';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/**
 * «Sort» button for tables shown without column headers (cards): pick one column and a
 * direction. It drives the same sorting state as the header menus.
 */
export function DataTableSortMenu<TData extends object>({
    table,
}: {
    table: DataTableInstance<TData>;
}) {
    // Reads the table's sorting state: keep it out of the React Compiler's cache.
    'use no memo';
    const columns = table
        .getAllLeafColumns()
        .filter((column) => column.getCanSort());
    const active = columns.find((column) => column.getIsSorted());
    const direction = active?.getIsSorted() === 'desc' ? 'desc' : 'asc';

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                    <ArrowDownUp aria-hidden="true" />
                    Сортировка
                    {active && (
                        <Badge
                            variant="secondary"
                            className="h-4 min-w-4 rounded-sm px-1 font-normal"
                        >
                            1
                        </Badge>
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>Сортировать по</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                    value={active?.id ?? ''}
                    onValueChange={(id) =>
                        columns
                            .find((column) => column.id === id)
                            ?.toggleSorting(direction === 'desc')
                    }
                >
                    {columns.map((column) => (
                        <DropdownMenuRadioItem
                            key={column.id}
                            value={column.id}
                        >
                            {getColumnLabel(column)}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuRadioGroup
                    value={direction}
                    onValueChange={(next) =>
                        active?.toggleSorting(next === 'desc')
                    }
                >
                    <DropdownMenuRadioItem value="asc" disabled={!active}>
                        По возрастанию
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="desc" disabled={!active}>
                        По убыванию
                    </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                {active && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            onSelect={() => active.clearSorting()}
                        >
                            Сбросить сортировку
                        </DropdownMenuItem>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
