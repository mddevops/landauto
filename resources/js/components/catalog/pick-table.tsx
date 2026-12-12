import { Link } from '@inertiajs/react';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

export type PickColumn<T> = {
    id: string;
    header: ReactNode;
    className?: string;
    cell: (item: T) => ReactNode;
};

/**
 * Compact table for choosing one row: the first column holds the real button (or link), the
 * whole row is clickable for the mouse. Used for marks, models and bodies in the add-vehicle
 * wizard as the «Таблица» view next to the cards.
 */
export function PickTable<T>({
    rows,
    rowKey,
    columns,
    label,
    href,
    onSelect,
    selected,
    disabled,
}: {
    rows: T[];
    rowKey: (item: T) => string;
    columns: PickColumn<T>[];
    label: (item: T) => string;
    href?: (item: T) => string;
    onSelect?: (item: T) => void;
    selected?: (item: T) => boolean;
    disabled?: (item: T) => string | null;
}) {
    return (
        <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
            <Table>
                <TableHeader className="bg-muted/40">
                    <TableRow className="hover:bg-transparent">
                        {columns.map((column) => (
                            <TableHead
                                key={column.id}
                                className={column.className}
                            >
                                {column.header}
                            </TableHead>
                        ))}
                        <TableHead className="w-10">
                            <span className="sr-only">Выбрано</span>
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {rows.map((item) => {
                        const isSelected = selected?.(item) ?? false;
                        const reason = disabled?.(item) ?? null;
                        const [first, ...rest] = columns;
                        const firstClasses = cn(
                            'flex min-w-0 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                            reason !== null && 'pointer-events-none',
                        );

                        return (
                            <TableRow
                                key={rowKey(item)}
                                data-state={isSelected ? 'selected' : undefined}
                                className={cn(
                                    'cursor-pointer',
                                    reason !== null &&
                                        'pointer-events-none opacity-50',
                                )}
                                onClick={() => !href && onSelect?.(item)}
                            >
                                <TableCell className={first.className}>
                                    {href ? (
                                        <Link
                                            href={href(item)}
                                            aria-label={label(item)}
                                            className={firstClasses}
                                        >
                                            {first.cell(item)}
                                        </Link>
                                    ) : (
                                        <button
                                            type="button"
                                            aria-label={reason ?? label(item)}
                                            aria-pressed={
                                                onSelect
                                                    ? isSelected
                                                    : undefined
                                            }
                                            disabled={reason !== null}
                                            className={firstClasses}
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                onSelect?.(item);
                                            }}
                                        >
                                            {first.cell(item)}
                                        </button>
                                    )}
                                </TableCell>
                                {rest.map((column) => (
                                    <TableCell
                                        key={column.id}
                                        className={column.className}
                                    >
                                        {column.cell(item)}
                                    </TableCell>
                                ))}
                                <TableCell className="w-10 text-right">
                                    {isSelected && (
                                        <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                            <Check
                                                className="size-3"
                                                aria-hidden="true"
                                            />
                                        </span>
                                    )}
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
}
