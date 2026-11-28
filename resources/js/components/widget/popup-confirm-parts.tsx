import { useId } from 'react';
import type { ConfirmIcon } from '@/popups/launch';

type Spec = {
    /** Основной контур иконки. */
    shape?: string;
    transform?: string;
    /** Галочка. */
    mark: string;
    /** Тонкая деталь (клапан конверта). */
    detail?: string;
    /** Галочка рисуется отдельно от контура, а не вырезается из него. */
    apart?: boolean;
};

const SPECS: Record<string, Spec> = {
    circle: {
        shape: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20z',
        mark: 'M7.5 12.5l3 3 6-6.5',
    },
    phone: {
        shape: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z',
        transform: 'translate(0 4) scale(.8)',
        mark: 'M14.5 5.5l2.5 2.5L22 3',
        apart: true,
    },
    envelope: {
        shape: 'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
        detail: 'M2.5 6.5L12 12.5l9.5-6',
        mark: 'M12.5 16l2.5 2.5 5-5',
    },
    message: {
        shape: 'M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
        mark: 'M8.5 9.5l2.5 2.5 4.5-4.5',
    },
    check: {
        mark: 'M4 12.5l5.5 5.5L20 6.5',
        apart: true,
    },
    badge: {
        shape: 'M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76z',
        mark: 'M9 12.5l2 2 4-4',
    },
};

export const CONFIRM_ICON_LABELS: Record<string, string> = {
    circle_line: 'Круг с галочкой (контур)',
    circle_fill: 'Круг с галочкой (заливка)',
    phone_line: 'Телефон с галочкой (контур)',
    phone_fill: 'Телефон с галочкой (заливка)',
    envelope_line: 'Конверт с галочкой (контур)',
    envelope_fill: 'Конверт с галочкой (заливка)',
    message_line: 'Сообщение с галочкой (контур)',
    message_fill: 'Сообщение с галочкой (заливка)',
    check_line: 'Галочка (контур)',
    check_fill: 'Галочка (заливка)',
    badge_line: 'Бейдж с галочкой (контур)',
    badge_fill: 'Бейдж с галочкой (заливка)',
    upload: 'Загрузить свою иконку',
};

/** Иконка подтверждения: образ с галочкой в контурном или залитом варианте. */
export function ConfirmGlyph({
    icon,
    color,
    className,
}: {
    icon: Exclude<ConfirmIcon, 'upload'>;
    color: string;
    className?: string;
}) {
    const id = useId().replace(/[^a-zA-Z0-9]/g, '');
    const [kind, variant] = icon.split('_');
    const spec = SPECS[kind] ?? SPECS.circle;
    const fill = variant === 'fill';
    const cut = fill && !spec.apart;

    return (
        <svg
            viewBox="0 0 24 24"
            className={className}
            width="100%"
            height="100%"
            fill="none"
            stroke={color}
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {cut && (
                <defs>
                    <mask id={id}>
                        <rect width="24" height="24" fill="white" />
                        <path d={spec.mark} stroke="black" strokeWidth="2.2" />
                        {spec.detail && (
                            <path
                                d={spec.detail}
                                stroke="black"
                                strokeWidth="1.4"
                            />
                        )}
                    </mask>
                </defs>
            )}
            {spec.shape && (
                <path
                    d={spec.shape}
                    transform={spec.transform}
                    fill={fill ? color : 'none'}
                    mask={cut ? `url(#${id})` : undefined}
                />
            )}
            {!fill && spec.detail && <path d={spec.detail} />}
            {!cut && (
                <path
                    d={spec.mark}
                    strokeWidth={fill && !spec.shape ? 3.2 : 1.8}
                />
            )}
        </svg>
    );
}

/** Круглый таймер подтверждения: число секунд в кольце. */
export function ConfirmTimerRing({
    seconds,
    size,
    fontSize,
    color,
}: {
    seconds: number;
    size: number;
    fontSize: number;
    color: string;
}) {
    return (
        <span
            className="inline-flex shrink-0 items-center justify-center rounded-full border-2 leading-none font-normal tabular-nums"
            style={{
                width: size,
                height: size,
                fontSize,
                color,
                borderColor: color,
            }}
        >
            {seconds}
        </span>
    );
}
