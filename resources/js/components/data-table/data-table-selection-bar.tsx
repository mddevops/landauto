'use client';

import * as React from 'react';
import {
    enTableMessages,
    type DataTableInstance,
    type DataTableRow,
    type TableMessages,
} from '@querycn/table-react';
import { XIcon } from 'lucide-react';

import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { onToolbarArrowKeys } from '@/components/data-table/toolbar-arrow-keys';
import { useFloatingSelectionBar } from '@/components/data-table/use-floating-selection-bar';
import { useBulkEdit } from '@/components/data-table/use-bulk-edit';
import {
    cellEditors as defaultCellEditors,
    type CellEditors,
} from '@/components/data-table/data-table-cell-editors';
import { DataTableBulkEditDialog } from '@/components/data-table/data-table-bulk-edit-dialog';

export interface DataTableSelectionBarProps<TData extends object> extends Omit<
    React.ComponentProps<'div'>,
    'children'
> {
    table: DataTableInstance<TData>;
    messages?: TableMessages;
    /** What can be done with the selected rows, e.g. a delete button. */
    actions?: (rows: DataTableRow<TData>[]) => React.ReactNode;
    /** Editors by `meta.edit.type` for the bulk edit dialog, as on `DataTable`. */
    cellEditors?: CellEditors;
}

/**
 * Floats over the bottom of the table while rows of the page are selected (tablecn action bar):
 * a bordered «N selected» chip with ×, then the app's icon actions. Without actions or columns a
 * bulk edit can change, it doesn't show.
 */
export function DataTableSelectionBar<TData extends object>({
    table,
    messages = enTableMessages,
    actions,
    cellEditors = defaultCellEditors,
    className,
    ...props
}: DataTableSelectionBarProps<TData>) {
    const { ref, mounted, closing, rows } = useFloatingSelectionBar(table);
    const countId = React.useId();
    const bulk = useBulkEdit({ table, rows, messages });
    if (!mounted || (!actions && bulk.columns.length === 0)) return null;
    return (
        <div
            ref={ref}
            role="toolbar"
            aria-labelledby={countId}
            data-slot="data-table-selection-bar"
            data-state={closing ? 'closed' : 'open'}
            onKeyDown={onToolbarArrowKeys}
            className={cn(
                'fixed bottom-(--bar-bottom) left-(--bar-x) z-40 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1.5 overflow-x-auto rounded-full border bg-background p-1 text-sm text-foreground shadow-lg',
                'duration-200 data-[state=closed]:pointer-events-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-4 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4 motion-reduce:animate-none',
                className,
            )}
            {...props}
        >
            <div className="flex h-8 items-center gap-1 rounded-full border bg-muted/40 pr-0.5 pl-2.5">
                <span id={countId} className="whitespace-nowrap tabular-nums">
                    {messages.counts.selected(
                        rows.length,
                        table.getRowModel().rows.length,
                    )}
                </span>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    className="size-7 rounded-full"
                    aria-label={messages.selection.clear}
                    onClick={() => table.resetRowSelection(true)}
                >
                    <XIcon />
                </Button>
            </div>
            {(actions || bulk.columns.length > 0) && (
                <Separator
                    orientation="vertical"
                    className="mx-0.5 data-[orientation=vertical]:h-5"
                />
            )}
            {actions && (
                <div className="flex items-center gap-0.5">{actions(rows)}</div>
            )}
            {bulk.columns.length > 0 && (
                <DataTableBulkEditDialog
                    bulk={bulk}
                    editors={cellEditors}
                    messages={messages}
                />
            )}
        </div>
    );
}
