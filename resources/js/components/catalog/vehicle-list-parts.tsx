import { Link, router } from '@inertiajs/react';
import { Eye, EyeOff, MoreHorizontal, SquarePen } from 'lucide-react';
import { placeholderUrl } from '@/components/catalog/direction-shot';
import { Swatch } from '@/components/catalog/photo-parts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { bulk, show } from '@/routes/workspace/vehicles';
import type { VehicleCard } from '@/types/catalog';

const MAX_SWATCHES = 6;

export function modificationsCount(vehicle: VehicleCard): number {
    return new Set(
        vehicle.trims
            .map((trim) => trim.modification_key)
            .filter((key) => key !== ''),
    ).size;
}

export function PublicationBadge({ published }: { published: boolean }) {
    return (
        <Badge
            variant="outline"
            className={cn(
                'gap-1.5 border-transparent',
                published
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
            )}
        >
            <span
                aria-hidden="true"
                className={cn(
                    'size-1.5 rounded-full',
                    published ? 'bg-emerald-500' : 'bg-amber-500',
                )}
            />
            {published ? 'Опубликован' : 'Черновик'}
        </Badge>
    );
}

/** Round colour swatches with a «+N» tail; names are read by screen readers and in the tooltip. */
export function ColorDots({
    swatches,
    className,
}: {
    swatches: VehicleCard['swatches'];
    className?: string;
}) {
    if (swatches.length === 0) {
        return <span className="text-muted-foreground">—</span>;
    }

    const names = swatches.map((swatch) => swatch.name).join(', ');

    return (
        <span
            className={cn('flex items-center gap-1', className)}
            title={names}
        >
            {swatches.slice(0, MAX_SWATCHES).map((swatch, index) => (
                <Swatch
                    key={`${swatch.name}-${index}`}
                    hex={swatch.hex}
                    className="size-5"
                />
            ))}
            {swatches.length > MAX_SWATCHES && (
                <span className="text-xs text-muted-foreground">
                    +{swatches.length - MAX_SWATCHES}
                </span>
            )}
            <span className="sr-only">{names}</span>
        </span>
    );
}

/**
 * The vehicle's own first photo; without one, the stand-in photo of its direction. Never the
 * catalog cover.
 */
export function VehiclePicture({
    vehicle,
    className,
    imageClassName,
}: {
    vehicle: VehicleCard;
    className?: string;
    imageClassName?: string;
}) {
    const own = vehicle.photo !== null;

    return (
        <span
            className={cn(
                'flex items-center justify-center overflow-hidden bg-muted/60',
                className,
            )}
            title={
                own
                    ? vehicle.title
                    : `${vehicle.title}: фото пока нет, показан образец направления`
            }
        >
            <img
                src={vehicle.photo ?? placeholderUrl(vehicle.direction?.value)}
                alt=""
                loading="lazy"
                className={cn(
                    'size-full',
                    own ? 'object-cover' : 'object-contain',
                    imageClassName,
                )}
            />
        </span>
    );
}

export function setStatus(
    ids: string[],
    publish: boolean,
    onDone?: () => void,
) {
    router.post(
        bulk.url(),
        { action: publish ? 'restore' : 'archive', vehicles: ids },
        { preserveScroll: true, onSuccess: onDone },
    );
}

export function RowActions({
    vehicle,
    className,
}: {
    vehicle: VehicleCard;
    className?: string;
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    size="icon-sm"
                    variant="ghost"
                    className={className}
                    aria-label={`Действия: ${vehicle.title}`}
                >
                    <MoreHorizontal aria-hidden="true" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                    <Link href={show.url(vehicle.public_id)}>
                        <SquarePen aria-hidden="true" />
                        Открыть
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                    onSelect={() =>
                        setStatus([vehicle.public_id], !vehicle.status)
                    }
                >
                    {vehicle.status ? (
                        <EyeOff aria-hidden="true" />
                    ) : (
                        <Eye aria-hidden="true" />
                    )}
                    {vehicle.status ? 'В черновик' : 'Опубликовать'}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
