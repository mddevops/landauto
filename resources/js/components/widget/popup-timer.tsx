import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { withAlpha } from '@/popups/design';
import type { Align3, ElementDesign } from '@/popups/design';

const DAY = 86_400_000;

type TimerSettings = Pick<
    ElementDesign,
    | 'timer_variant'
    | 'timer_hours'
    | 'timer_minutes'
    | 'timer_seconds'
    | 'timer_zero'
    | 'timer_start_date'
    | 'timer_start_time'
    | 'timer_end_date'
    | 'timer_end_time'
    | 'timer_extend'
    | 'timer_gradient'
    | 'timer_color_from'
    | 'timer_color_to'
    | 'timer_angle'
    | 'timer_text'
    | 'timer_text_color'
>;

type UnitKey = 'days' | 'hours' | 'minutes' | 'seconds';

const UNITS: Record<UnitKey, [string, string, string]> = {
    days: ['день', 'дня', 'дней'],
    hours: ['час', 'часа', 'часов'],
    minutes: ['минута', 'минуты', 'минут'],
    seconds: ['секунда', 'секунды', 'секунд'],
};

const RING_MAX: Record<UnitKey, number> = {
    days: 30,
    hours: 24,
    minutes: 60,
    seconds: 60,
};

export function plural(value: number, forms: [string, string, string]): string {
    const tail = value % 100;
    const last = value % 10;

    if (tail >= 11 && tail <= 14) {
        return forms[2];
    }

    if (last === 1) {
        return forms[0];
    }

    return last >= 2 && last <= 4 ? forms[1] : forms[2];
}

function parseMoment(date: string, time: string): number | null {
    if (date === '') {
        return null;
    }

    const moment = new Date(`${date}T${time === '' ? '00:00' : time}`);

    return Number.isNaN(moment.getTime()) ? null : moment.getTime();
}

/** Остаток до конца акции в миллисекундах. Без дат считаются сутки с момента открытия макета. */
export function timerRemaining(
    settings: TimerSettings,
    anchor: number,
    now: number,
): number {
    const start =
        parseMoment(settings.timer_start_date, settings.timer_start_time) ??
        anchor;
    const end =
        parseMoment(settings.timer_end_date, settings.timer_end_time) ??
        start + DAY;
    const period = Math.max(end - start, 1000);

    if (now < start) {
        return period;
    }

    if (now < end) {
        return end - now;
    }

    return settings.timer_extend ? period - ((now - end) % period) : 0;
}

export type TimerPart = { key: UnitKey; value: number; label: string };

/** Какие единицы показать и с какими значениями. */
export function timerParts(settings: TimerSettings, ms: number): TimerPart[] {
    const total = Math.max(0, Math.floor(ms / 1000));
    const values: Record<UnitKey, number> = {
        days: Math.floor(total / 86_400),
        hours: Math.floor((total % 86_400) / 3_600),
        minutes: Math.floor((total % 3_600) / 60),
        seconds: total % 60,
    };
    const simple =
        settings.timer_variant === 'text' || settings.timer_variant === 'plate';
    const shown: Record<UnitKey, boolean> = simple
        ? {
              days: true,
              hours: settings.timer_hours,
              minutes: settings.timer_minutes,
              seconds: settings.timer_seconds,
          }
        : {
              days: true,
              hours: true,
              minutes: true,
              seconds: settings.timer_seconds,
          };

    return (Object.keys(UNITS) as UnitKey[])
        .filter(
            (key) =>
                shown[key] &&
                (!simple || settings.timer_zero || values[key] !== 0),
        )
        .map((key) => ({
            key,
            value: values[key],
            label: plural(values[key], UNITS[key]),
        }));
}

export function timerBackground(settings: TimerSettings): string {
    const from = withAlpha(settings.timer_color_from);

    return settings.timer_gradient
        ? `linear-gradient(${settings.timer_angle}deg, ${from}, ${withAlpha(settings.timer_color_to)})`
        : from;
}

const pad = (value: number): string => String(value).padStart(2, '0');

const justify = (align: Align3): string =>
    align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center';

function Ring({ part, color }: { part: TimerPart; color: string }) {
    const radius = 17;
    const length = 2 * Math.PI * radius;
    const ratio = Math.min(1, part.value / RING_MAX[part.key]);

    return (
        <span className="relative inline-flex size-10 items-center justify-center">
            <svg
                viewBox="0 0 40 40"
                className="absolute inset-0 -rotate-90"
                aria-hidden="true"
            >
                <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    fill="none"
                    stroke={color}
                    strokeOpacity="0.3"
                    strokeWidth="2"
                />
                <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    fill="none"
                    stroke={color}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={`${length * ratio} ${length}`}
                />
            </svg>
            <span className="flex flex-col items-center leading-none">
                <span className="text-[13px] font-medium">
                    {pad(part.value)}
                </span>
                <span className="mt-0.5 text-[6px]">{part.label}</span>
            </span>
        </span>
    );
}

/** Макет таймера акции: четыре варианта Calltouch. Считает остаток на клиенте. */
export function TimerBar({
    settings,
    align = 'center',
    className,
    style,
}: {
    settings: TimerSettings;
    align?: Align3;
    className?: string;
    style?: CSSProperties;
}) {
    const [anchor] = useState(() => Date.now());
    const [now, setNow] = useState(anchor);

    useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(id);
    }, []);

    const parts = timerParts(settings, timerRemaining(settings, anchor, now));
    const color = withAlpha(settings.timer_text_color);
    const variant = settings.timer_variant;
    const label = settings.timer_text.trim();

    return (
        <div
            data-timer-variant={variant}
            className={cn('flex flex-col gap-1 px-3 py-2', className)}
            style={{
                background: timerBackground(settings),
                color,
                alignItems: justify(align),
                textAlign: align,
                ...style,
            }}
        >
            {label !== '' && (
                <span
                    className={cn(
                        'leading-tight',
                        variant === 'text' || variant === 'plate'
                            ? 'text-sm font-bold'
                            : 'text-[11px]',
                    )}
                >
                    {label}
                </span>
            )}
            {variant === 'text' || variant === 'plate' ? (
                <span className="text-sm leading-tight">
                    {parts
                        .map((part) => `${part.value} ${part.label}`)
                        .join(' | ')}
                </span>
            ) : variant === 'classic' ? (
                <span className="flex items-stretch">
                    {parts.map((part, index) => (
                        <span
                            key={part.key}
                            className={cn(
                                'flex min-w-[42px] flex-col items-center px-2 leading-tight',
                                index > 0 && 'border-l',
                            )}
                            style={{ borderColor: color }}
                        >
                            <span className="text-lg">{pad(part.value)}</span>
                            <span className="text-[10px]">{part.label}</span>
                        </span>
                    ))}
                </span>
            ) : (
                <span className="flex items-center gap-2">
                    {parts.map((part) => (
                        <Ring key={part.key} part={part} color={color} />
                    ))}
                </span>
            )}
        </div>
    );
}
