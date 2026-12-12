import { cn } from '@/lib/utils';

export function angleFacing(
    angle: string | null | undefined,
): 'left' | 'front' | 'right' {
    if (angle === 'front') {
        return 'front';
    }

    return angle?.endsWith('right') ? 'right' : 'left';
}

function CarSilhouette({ facing }: { facing: 'left' | 'front' | 'right' }) {
    const flip = facing === 'right' ? 'scale-x-[-1]' : undefined;

    if (facing === 'front') {
        return (
            <svg
                viewBox="0 0 64 36"
                className="h-8 w-14 text-muted-foreground"
                aria-hidden="true"
            >
                <rect
                    x="8"
                    y="14"
                    width="48"
                    height="14"
                    rx="4"
                    fill="currentColor"
                    opacity="0.35"
                />
                <rect
                    x="20"
                    y="6"
                    width="24"
                    height="10"
                    rx="3"
                    fill="currentColor"
                    opacity="0.55"
                />
                <circle cx="18" cy="29" r="3" fill="currentColor" />
                <circle cx="46" cy="29" r="3" fill="currentColor" />
            </svg>
        );
    }

    return (
        <svg
            viewBox="0 0 80 36"
            className={cn('h-8 w-16 text-muted-foreground', flip)}
            aria-hidden="true"
        >
            <rect
                x="10"
                y="16"
                width="42"
                height="12"
                rx="3"
                fill="currentColor"
                opacity="0.35"
            />
            <path d="M28 16l8-8h18v8" fill="currentColor" opacity="0.55" />
            <circle cx="24" cy="29" r="3.5" fill="currentColor" />
            <circle cx="52" cy="29" r="3.5" fill="currentColor" />
        </svg>
    );
}

/** Stand-in photos for vehicles without their own shots, one per direction. */
const ANGLE_PLACEHOLDERS: Record<string, string> = {
    side_left: '/images/placeholder/left.webp',
    front_3_4_left: '/images/placeholder/left_45.webp',
    front: '/images/placeholder/ahead.webp',
    front_3_4_right: '/images/placeholder/right_45.webp',
    side_right: '/images/placeholder/right.webp',
};

export function placeholderUrl(angle: string | null | undefined): string {
    return ANGLE_PLACEHOLDERS[angle ?? ''] ?? ANGLE_PLACEHOLDERS.front_3_4_left;
}

/**
 * Photo of one chosen direction. Without a shot: the stand-in photo of that direction when
 * `placeholder` is set, else a gray car.
 */
export function DirectionShot({
    url,
    label,
    angle,
    className,
    placeholder = false,
}: {
    url: string | null;
    label: string;
    angle: string | null;
    className?: string;
    placeholder?: boolean;
}) {
    const src = url ?? (placeholder ? placeholderUrl(angle) : null);

    return (
        <span
            className={cn(
                'flex aspect-[4/3] items-center justify-center overflow-hidden rounded-md border bg-muted',
                className,
            )}
            title={url ? label : `${label}: нет фото`}
        >
            {src ? (
                <img
                    src={src}
                    alt={label}
                    loading="lazy"
                    className="size-full object-contain"
                />
            ) : (
                <CarSilhouette facing={angleFacing(angle)} />
            )}
        </span>
    );
}
