import type { IllustrationKind } from '@/popups/launch';

/** Размеры по умолчанию для готовых иллюстраций, как в редакторе Calltouch. */
export const ILLUSTRATION_SIZES: Record<
    Exclude<IllustrationKind, 'upload'>,
    { width: number; height: number }
> = {
    manager: { width: 107, height: 230 },
    manager_woman: { width: 107, height: 230 },
    night: { width: 285, height: 122 },
};

export const ILLUSTRATIONS: { value: IllustrationKind; label: string }[] = [
    { value: 'upload', label: 'Загрузить файл' },
    { value: 'manager', label: 'Мужской образ' },
    { value: 'manager_woman', label: 'Женский образ' },
    { value: 'night', label: 'Ночной' },
];

export function Illustration({
    kind,
    className,
}: {
    kind: Exclude<IllustrationKind, 'upload'>;
    className?: string;
}) {
    if (kind === 'night') {
        return (
            <svg
                viewBox="0 0 285 122"
                preserveAspectRatio="xMidYMax meet"
                className={className}
                aria-hidden="true"
            >
                <ellipse
                    cx="150"
                    cy="112"
                    rx="132"
                    ry="9"
                    fill="#E3DDD2"
                    opacity=".85"
                />
                <rect x="14" y="8" width="16" height="96" fill="#1E8DA8" />
                <rect x="14" y="8" width="16" height="10" fill="#28ADCB" />
                <rect x="30" y="54" width="232" height="34" fill="#28ADCB" />
                <rect x="30" y="86" width="232" height="8" fill="#1E8DA8" />
                <rect
                    x="34"
                    y="40"
                    width="64"
                    height="18"
                    rx="7"
                    fill="#FFFFFF"
                />
                <rect x="150" y="44" width="76" height="30" fill="#F2B544" />
                <rect x="150" y="44" width="76" height="6" fill="#F8CE73" />
                <rect x="262" y="48" width="12" height="52" fill="#1E8DA8" />
                <rect x="18" y="100" width="8" height="10" fill="#3F3932" />
                <rect x="262" y="100" width="8" height="10" fill="#3F3932" />
                <circle cx="236" cy="22" r="9" fill="#F2B544" opacity=".9" />
            </svg>
        );
    }

    const woman = kind === 'manager_woman';

    return (
        <svg
            viewBox="0 0 107 230"
            preserveAspectRatio="xMidYMax meet"
            className={className}
            aria-hidden="true"
        >
            <rect x="30" y="150" width="24" height="80" fill="#E3DDD2" />
            <rect x="56" y="150" width="22" height="80" fill="#CABCAA" />
            <path
                d="M6 230 L8 104 Q10 80 36 74 L72 74 Q98 80 100 104 L102 160 L74 160 L74 230 Z"
                fill={woman ? '#E8A33D' : '#28ADCB'}
            />
            <path d="M42 74 L54 112 L66 74 Z" fill="#FFFFFF" />
            <path
                d="M70 100 Q92 96 98 70 L90 62 Q86 80 68 86 Z"
                fill={woman ? '#C98524' : '#1E8DA8'}
            />
            <rect
                x="84"
                y="46"
                width="9"
                height="18"
                rx="2"
                fill="#3F3932"
                transform="rotate(14 88 55)"
            />
            <circle cx="54" cy="48" r="22" fill="#F4A57E" />
            {woman ? (
                <path
                    d="M30 52 Q26 18 56 18 Q84 18 80 52 L84 96 Q70 90 66 70 Q60 40 38 44 Q36 70 28 96 Z"
                    fill="#6B3B22"
                />
            ) : (
                <path
                    d="M32 44 Q34 20 58 22 Q78 24 76 44 Q66 32 50 36 Q40 36 32 44 Z"
                    fill="#3A2A22"
                />
            )}
        </svg>
    );
}
