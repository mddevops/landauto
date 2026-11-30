import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from 'react';
import type { DesignTokens } from '@/blocks/design';
import type {
    FormRuntime,
    FormSubmitMeta,
    FormSubmitResult,
    FormValues,
} from '@/blocks/form';
import { CaptchaWidget } from '@/blocks/captcha';
import type { CaptchaConfig } from '@/blocks/captcha';
import type { PopupRuntime } from '@/blocks/popup';
import { SiteTheme } from '@/blocks/theme';
import { ConfirmCard, FormCard } from '@/components/widget/popup-canvas';
import type { ConfirmView } from '@/components/widget/popup-canvas';
import { liveTargets, usePopupLive } from '@/components/widget/popup-live';
import type {
    LiveDelivery,
    LiveSubmission,
} from '@/components/widget/popup-live';
import { PopupMediaProvider } from '@/components/widget/popup-media';
import { cn } from '@/lib/utils';
import { bindFields, designErrors, formValues } from '@/popups/form-binding';
import { confirmClose, withBranding } from '@/popups/launch';
import type { PopupCanvas } from '@/popups/launch';

const noop = () => undefined;

/** Ширина, до которой попап показывается как шторка у нижнего края (как в sm: Tailwind). */
const PHONE_QUERY = '(max-width: 639px)';

function usePhoneScreen(): boolean {
    return useSyncExternalStore(
        (notify) => {
            const query = window.matchMedia(PHONE_QUERY);

            query.addEventListener('change', notify);

            return () => query.removeEventListener('change', notify);
        },
        () => window.matchMedia(PHONE_QUERY).matches,
        () => false,
    );
}

const motion: Record<PopupRuntime['animation'], string> = {
    none: '',
    fade: 'group-data-[state=open]:animate-in group-data-[state=open]:fade-in-0 group-data-[state=open]:zoom-in-95',
    slide_up:
        'group-data-[state=open]:animate-in group-data-[state=open]:fade-in-0 group-data-[state=open]:slide-in-from-bottom-8',
};

const placements: Record<PopupCanvas['position'], string> = {
    center: 'items-center justify-center',
    left: 'items-center justify-start',
    'bottom-right': 'items-end justify-end',
    'bottom-left': 'items-end justify-start',
    'bottom-center': 'items-end justify-center',
};

/** Попап, нарисованный в студии: та же карточка, рабочая форма и подтверждение заявки. */
export function PublishedPopup({
    popup,
    canvas,
    form,
    tokens,
    captcha = null,
    branding,
    siteId,
    onSubmit,
    onEvent,
    onClose,
    returnFocusTo,
}: {
    popup: PopupRuntime;
    canvas: PopupCanvas;
    form: FormRuntime | null;
    tokens: DesignTokens;
    captcha?: CaptchaConfig | null;
    /** Копирайт на форме определяет тариф: он есть, пока его нельзя убрать. */
    branding: boolean;
    siteId: string;
    onSubmit: (
        values: FormValues,
        meta: FormSubmitMeta,
    ) => Promise<FormSubmitResult>;
    onEvent?: (
        event: 'start' | 'validation_error' | 'submit' | 'success',
    ) => void;
    onClose: () => void;
    returnFocusTo?: HTMLElement | null;
}) {
    const phone = usePhoneScreen();
    const appearance = phone ? canvas.appearance_mobile : canvas.appearance;
    const stored = phone ? canvas.mobile_blocks : canvas.desktop_blocks;
    const blocks = useMemo(
        () => withBranding(stored, branding),
        [stored, branding],
    );
    const view: ConfirmView = phone
        ? 'mobile'
        : canvas.confirmation_kind === 'replace'
          ? 'replace'
          : 'notice';
    const confirm = canvas.confirm[view];
    const { auto, seconds: closeAfter } = confirmClose(confirm);
    const [sent, setSent] = useState<{ phone: string } | null>(null);
    const [honeypot, setHoneypot] = useState('');
    const [token, setToken] = useState('');
    const [round, setRound] = useState(0);
    const bound = useMemo(
        () => (form ? bindFields(form, liveTargets(appearance, blocks)) : {}),
        [form, appearance, blocks],
    );

    const deliver = useCallback(
        async (submission: LiveSubmission): Promise<LiveDelivery> => {
            if (!form) {
                return {
                    ok: false,
                    message: 'К попапу не подключена форма заявки.',
                    errors: {},
                };
            }

            if (captcha && token === '') {
                return {
                    ok: false,
                    message: 'Подтвердите, что вы не робот.',
                    errors: {},
                };
            }

            onEvent?.('submit');

            const result = await onSubmit(formValues(form, bound, submission), {
                honeypot,
                captchaToken: captcha ? token : null,
            });

            if (result.ok) {
                onEvent?.('success');

                return { ok: true };
            }

            if (captcha) {
                setToken('');
                setRound((value) => value + 1);
            }

            const { errors, rest } = designErrors(form, bound, result.errors);

            return {
                ok: false,
                message: result.message ?? rest[0] ?? null,
                errors,
            };
        },
        [form, captcha, token, bound, honeypot, onSubmit, onEvent],
    );

    const live = usePopupLive({
        appearance,
        blocks,
        deliver,
        onEvent: (event) => onEvent?.(event),
        onSent: (result) => {
            setLeft(closeAfter);
            setSent({ phone: result.phone });
        },
        onClose,
    });

    const [left, setLeft] = useState(closeAfter);
    const counting = sent !== null && auto;

    useEffect(() => {
        if (!counting) {
            return;
        }

        const id = window.setInterval(
            () => setLeft((value) => value - 1),
            1000,
        );

        return () => window.clearInterval(id);
    }, [counting]);

    useEffect(() => {
        if (counting && left <= 0) {
            onClose();
        }
    }, [counting, left, onClose]);

    const place =
        sent !== null
            ? phone
                ? confirm.confirm_place === 'top'
                    ? 'items-start justify-center'
                    : 'items-end justify-center'
                : view === 'replace'
                  ? (placements[
                        confirm.confirm_place as PopupCanvas['position']
                    ] ?? placements.center)
                  : placements['bottom-right']
            : phone
              ? 'items-end justify-center'
              : placements[canvas.position];

    return (
        <PopupMediaProvider siteId={siteId} initial={popup.media ?? {}}>
            <DialogPrimitive.Root
                open
                onOpenChange={(open) => {
                    if (!open) {
                        onClose();
                    }
                }}
            >
                <DialogPrimitive.Portal>
                    <SiteTheme tokens={tokens}>
                        <DialogPrimitive.Overlay
                            data-testid="popup-overlay"
                            className="fixed inset-0 z-50 bg-black/70"
                        />
                        <DialogPrimitive.Content
                            aria-modal="true"
                            aria-describedby={undefined}
                            data-testid="popup-dialog"
                            onEscapeKeyDown={(event) => {
                                if (!popup.close_on_escape) {
                                    event.preventDefault();
                                }
                            }}
                            onCloseAutoFocus={(event) => {
                                if (returnFocusTo?.isConnected) {
                                    event.preventDefault();
                                    returnFocusTo.focus();
                                }
                            }}
                            onClick={(event) => {
                                if (
                                    event.target === event.currentTarget &&
                                    popup.close_on_overlay
                                ) {
                                    onClose();
                                }
                            }}
                            className={cn(
                                'group fixed inset-0 z-50 flex overflow-auto overscroll-contain p-4 outline-none',
                                phone && 'p-0',
                                place,
                            )}
                        >
                            <DialogPrimitive.Title className="sr-only">
                                {popup.title ?? popup.name}
                            </DialogPrimitive.Title>
                            <div
                                className={cn(
                                    'flex min-w-0 flex-col motion-reduce:animate-none',
                                    phone ? 'w-full' : 'w-fit max-w-full',
                                    motion[popup.animation],
                                )}
                            >
                                {sent === null && live.error && (
                                    <p
                                        role="alert"
                                        className="mb-2 rounded bg-white px-3 py-2 text-sm text-red-700 shadow-md"
                                    >
                                        {live.error}
                                    </p>
                                )}
                                {sent === null ? (
                                    <>
                                        <FormCard
                                            title={popup.title ?? ''}
                                            text={popup.text ?? ''}
                                            canvas={canvas}
                                            appearance={appearance}
                                            blocks={blocks}
                                            selected={null}
                                            onSelect={noop}
                                            preview
                                            onResize={noop}
                                            mobile={phone}
                                            live={live}
                                        />
                                        <div
                                            aria-hidden="true"
                                            className="sr-only"
                                        >
                                            <input
                                                type="text"
                                                name="lf_website"
                                                tabIndex={-1}
                                                autoComplete="off"
                                                value={honeypot}
                                                onChange={(event) =>
                                                    setHoneypot(
                                                        event.target.value,
                                                    )
                                                }
                                            />
                                        </div>
                                        {captcha && (
                                            <div className="mt-2 rounded bg-white p-3">
                                                <CaptchaWidget
                                                    key={round}
                                                    config={captcha}
                                                    onToken={setToken}
                                                />
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <div role="status">
                                        <ConfirmCard
                                            appearance={confirm}
                                            view={view}
                                            selected={null}
                                            onSelect={noop}
                                            preview
                                            live={{
                                                phone: sent.phone,
                                                seconds: auto
                                                    ? Math.max(0, left)
                                                    : null,
                                                onClose,
                                            }}
                                        />
                                    </div>
                                )}
                            </div>
                        </DialogPrimitive.Content>
                    </SiteTheme>
                </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
        </PopupMediaProvider>
    );
}
