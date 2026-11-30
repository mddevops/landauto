import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ConfirmCard, FormCard } from '@/components/widget/popup-canvas';
import { usePopupLive } from '@/components/widget/popup-live';
import { cn } from '@/lib/utils';
import { confirmClose, withBranding } from '@/popups/launch';
import type { PopupAppearance, PopupCanvas } from '@/popups/launch';

type Stage = 'form' | 'done' | 'closed';

const noop = () => undefined;

/** Рабочая форма: ввод, проверка, «отправка», подтверждение. Заявка никуда не уходит. */
function Session({
    title,
    text,
    canvas,
    appearance,
    branding,
    onClosed,
    onDone,
}: {
    title: string;
    text: string;
    canvas: PopupCanvas;
    appearance: PopupAppearance;
    branding: boolean;
    onClosed: () => void;
    /** Заявка принята: подтверждение стоит в своём месте. */
    onDone: () => void;
}) {
    const [stage, setStage] = useState<Stage>('form');
    const [result, setResult] = useState({ phone: '', when: '' });
    const blocks = withBranding(canvas.desktop_blocks, branding);
    const view = canvas.confirmation_kind === 'replace' ? 'replace' : 'notice';
    const confirm = canvas.confirm[view];
    const { auto, seconds: closeAfter } = confirmClose(confirm);
    const [seconds, setSeconds] = useState(closeAfter);
    const live = usePopupLive({
        appearance,
        blocks,
        onSent: (sent) => {
            setResult(sent);
            setSeconds(closeAfter);
            setStage('done');
            onDone();
        },
        onClose: onClosed,
    });

    useEffect(() => {
        if (stage !== 'done' || !auto) {
            return;
        }

        const id = window.setInterval(
            () => setSeconds((value) => value - 1),
            1000,
        );

        return () => window.clearInterval(id);
    }, [stage, auto]);

    useEffect(() => {
        if (stage === 'done' && auto && seconds <= 0) {
            onClosed();
        }
    }, [stage, auto, seconds, onClosed]);

    if (stage === 'done') {
        return (
            <ConfirmCard
                appearance={confirm}
                view={view}
                selected={null}
                onSelect={noop}
                preview
                live={{
                    phone: result.phone,
                    seconds: auto ? Math.max(0, seconds) : null,
                    onClose: onClosed,
                }}
            />
        );
    }

    return (
        <FormCard
            title={title}
            text={text}
            canvas={canvas}
            appearance={appearance}
            blocks={blocks}
            selected={null}
            onSelect={noop}
            preview
            onResize={noop}
            live={live}
        />
    );
}

/**
 * Предпросмотр попапа поверх редактора: затемнение, рабочая форма и
 * подтверждение. Один способ закрыть — крестик самого попапа; Esc всегда выходит.
 */
export function PopupPreview({
    title,
    text,
    canvas,
    branding,
    closeOnOverlay,
    closeOnEscape,
    onExit,
}: {
    title: string;
    text: string;
    canvas: PopupCanvas;
    branding: boolean;
    closeOnOverlay: boolean;
    closeOnEscape: boolean;
    onExit: () => void;
}) {
    const [closed, setClosed] = useState(false);
    const [run, setRun] = useState(0);
    const [done, setDone] = useState(false);
    const appearance = canvas.appearance;

    // Пока попап открыт, страница под ним не прокручивается.
    useEffect(() => {
        const { body, documentElement } = document;
        const previous = {
            overflow: body.style.overflow,
            paddingRight: body.style.paddingRight,
            htmlOverflow: documentElement.style.overflow,
        };
        const gap = window.innerWidth - documentElement.clientWidth;

        body.style.overflow = 'hidden';
        documentElement.style.overflow = 'hidden';

        if (gap > 0) {
            body.style.paddingRight = `${gap}px`;
        }

        return () => {
            body.style.overflow = previous.overflow;
            body.style.paddingRight = previous.paddingRight;
            documentElement.style.overflow = previous.htmlOverflow;
        };
    }, []);

    useEffect(() => {
        function onKey(event: KeyboardEvent) {
            if (event.key !== 'Escape') {
                return;
            }

            if (closed || !closeOnEscape) {
                onExit();
            } else {
                setClosed(true);
            }
        }

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [closed, closeOnEscape, onExit]);

    const session = (
        <div onClick={(event) => event.stopPropagation()}>
            <Session
                key={run}
                title={title}
                text={text}
                canvas={canvas}
                appearance={appearance}
                branding={branding}
                onClosed={() => setClosed(true)}
                onDone={() => setDone(true)}
            />
        </div>
    );
    const place = done
        ? canvas.confirmation_kind === 'replace'
            ? canvas.confirm.replace.confirm_place
            : 'bottom-right'
        : canvas.position;
    const placement = cn(
        'flex min-h-full min-w-max p-6',
        place === 'center' && 'items-center justify-center',
        place === 'left' && 'items-center justify-start',
        place === 'bottom-right' && 'items-end justify-end',
        place === 'bottom-left' && 'items-end justify-start',
        place === 'bottom-center' && 'items-end justify-center',
    );
    let content: ReactNode;

    if (closed) {
        content = (
            <div className="flex min-h-full items-center justify-center p-6">
                <div
                    className="w-80 rounded-lg bg-white p-5 text-center shadow-xl"
                    onClick={(event) => event.stopPropagation()}
                >
                    <p className="text-base font-semibold text-[#1F282C]">
                        Попап закрыт
                    </p>
                    <p className="mt-1 text-sm text-[#8F9496]">
                        На сайте он появится снова по условиям показа.
                    </p>
                    <div className="mt-4 grid gap-2">
                        <button
                            type="button"
                            className="h-9 rounded bg-[#28ADCB] text-sm text-white hover:bg-[#229bb7]"
                            onClick={() => {
                                setRun((value) => value + 1);
                                setDone(false);
                                setClosed(false);
                            }}
                        >
                            Показать снова
                        </button>
                        <button
                            type="button"
                            className="h-9 rounded bg-[#F0EBE4] text-sm text-[#3F3932] hover:bg-[#E5DDD2]"
                            onClick={onExit}
                        >
                            Выйти из предпросмотра
                        </button>
                    </div>
                </div>
            </div>
        );
    } else {
        content = <div className={placement}>{session}</div>;
    }

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Предпросмотр попапа"
            className="fixed inset-0 z-50 overflow-auto overscroll-contain bg-black/70"
            onClick={() => {
                if (closed) {
                    onExit();
                } else if (closeOnOverlay) {
                    setClosed(true);
                }
            }}
        >
            <p className="pointer-events-none absolute inset-x-0 top-3 z-10 text-center text-xs text-white/70">
                Предпросмотр: заявки никуда не отправляются. Esc — выйти.
            </p>
            {content}
        </div>,
        document.body,
    );
}
