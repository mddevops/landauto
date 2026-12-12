import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

export const ALL = 'all';

/**
 * Compact «все / один из» filter. `value` is `ALL` or one of the item values.
 */
export function FilterSelect({
    label,
    allLabel,
    value,
    onChange,
    items,
    className,
    disabled,
}: {
    label: string;
    allLabel: string;
    value: string;
    onChange: (value: string) => void;
    items: { value: string; label: string }[];
    className?: string;
    disabled?: boolean;
}) {
    return (
        <Select value={value} onValueChange={onChange} disabled={disabled}>
            <SelectTrigger
                size="sm"
                aria-label={label}
                className={cn('w-40 max-w-full', className)}
            >
                <SelectValue placeholder={label} />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value={ALL}>{allLabel}</SelectItem>
                {items.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                        {item.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
