import { LayoutGrid, Table2 } from 'lucide-react';
import { useState } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export type ViewMode = 'table' | 'cards';

/**
 * «Таблица / Карточки» choice remembered per list in this browser (never sent to the server).
 * Default is cards.
 */
export function useViewMode(
    key: string,
    fallback: ViewMode = 'cards',
): [ViewMode, (mode: ViewMode) => void] {
    const storageKey = `landflow:view:${key}`;
    const [mode, setMode] = useState<ViewMode>(() => {
        try {
            const saved = window.localStorage.getItem(storageKey);

            return saved === 'table' || saved === 'cards' ? saved : fallback;
        } catch {
            return fallback;
        }
    });

    const update = (next: ViewMode) => {
        setMode(next);

        try {
            window.localStorage.setItem(storageKey, next);
        } catch {
            // Private mode or blocked storage: the choice just lasts until reload.
        }
    };

    return [mode, update];
}

const MODES: { value: ViewMode; label: string; icon: typeof LayoutGrid }[] = [
    { value: 'cards', label: 'Карточки', icon: LayoutGrid },
    { value: 'table', label: 'Таблица', icon: Table2 },
];

/** Icon-only «Карточки / Таблица» switch; names live in tooltips and aria-labels. */
export function ViewToggle({
    value,
    onChange,
    label = 'Вид списка',
}: {
    value: ViewMode;
    onChange: (mode: ViewMode) => void;
    label?: string;
}) {
    return (
        <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={value}
            onValueChange={(next) =>
                (next === 'table' || next === 'cards') && onChange(next)
            }
            aria-label={label}
            className="gap-0"
        >
            {MODES.map(({ value: mode, label: name, icon: Icon }) => (
                <Tooltip key={mode}>
                    <TooltipTrigger asChild>
                        <ToggleGroupItem
                            value={mode}
                            aria-label={name}
                            className={cn(
                                'size-8 px-0',
                                'data-[state=on]:bg-muted data-[state=on]:text-foreground',
                                'data-[state=on]:hover:bg-muted data-[state=on]:hover:text-foreground',
                            )}
                        >
                            <Icon aria-hidden="true" />
                        </ToggleGroupItem>
                    </TooltipTrigger>
                    <TooltipContent>{name}</TooltipContent>
                </Tooltip>
            ))}
        </ToggleGroup>
    );
}
