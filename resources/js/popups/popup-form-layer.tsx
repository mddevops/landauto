import type { CaptchaConfig } from '@/blocks/captcha';
import type { DesignTokens } from '@/blocks/design';
import { FormView } from '@/blocks/form';
import type { FormSubmitMeta, FormValues } from '@/blocks/form';
import { currentTracking, submitForm } from '@/blocks/form-submit';
import { PopupView } from '@/blocks/popup';
import type { TriggerContextValue } from '@/blocks/trigger-context';
import { PublishedPopup } from '@/popups/published-popup';
import type { OpenedPopup } from '@/popups/use-site-popups';

export function PopupFormLayer({
    opened,
    design,
    pagePublicId,
    formAction,
    captcha = null,
    branding = true,
    authenticated = false,
    onClose,
    onFormEvent,
}: {
    opened: OpenedPopup;
    design: DesignTokens;
    pagePublicId: string;
    formAction: (formId: string) => string;
    captcha?: CaptchaConfig | null;
    /** Копирайт Landflow на форме: нужен, пока тариф не даёт его убрать. */
    branding?: boolean;
    authenticated?: boolean;
    onClose: () => void;
    onFormEvent?: (
        event: 'start' | 'validation_error' | 'submit' | 'success',
        context: TriggerContextValue,
    ) => void;
}) {
    const openedForm = opened.popup.form;
    const canvas = opened.popup.launch?.canvas;
    const submit = async (values: FormValues, meta: FormSubmitMeta) => {
        if (!openedForm) {
            return {
                ok: false as const,
                message: 'К попапу не подключена форма заявки.',
                errors: {},
            };
        }

        return submitForm(
            formAction(openedForm.public_id),
            {
                fields: values,
                lf_hp: meta.honeypot,
                ...(meta.captchaToken !== null && {
                    captcha_token: meta.captchaToken,
                }),
                context: {
                    ...opened.context,
                    page: pagePublicId,
                    popup: opened.popup.public_id,
                },
                tracking: currentTracking(),
            },
            authenticated ? { authenticated: true } : undefined,
        );
    };

    // Попап, нарисованный в студии, показывается как нарисован; старые версии без дизайна — простым диалогом.
    if (canvas?.confirm && canvas.appearance && canvas.appearance_mobile) {
        return (
            <PublishedPopup
                popup={opened.popup}
                canvas={canvas}
                form={openedForm}
                tokens={design}
                captcha={captcha}
                branding={branding}
                siteId={opened.popup.public_id}
                onSubmit={submit}
                onEvent={(event) => onFormEvent?.(event, opened.context)}
                onClose={onClose}
                returnFocusTo={opened.trigger}
            />
        );
    }

    return (
        <PopupView
            popup={opened.popup}
            tokens={design}
            open
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
            returnFocusTo={opened.trigger}
        >
            {openedForm && (
                <FormView
                    form={openedForm}
                    captcha={captcha}
                    confirmation={opened.popup.launch?.confirmation}
                    onEvent={(event) => onFormEvent?.(event, opened.context)}
                    onSubmit={async (values, meta) => {
                        onFormEvent?.('submit', opened.context);

                        const result = await submitForm(
                            formAction(openedForm.public_id),
                            {
                                fields: values,
                                lf_hp: meta.honeypot,
                                ...(meta.captchaToken !== null && {
                                    captcha_token: meta.captchaToken,
                                }),
                                context: {
                                    ...opened.context,
                                    page: pagePublicId,
                                    popup: opened.popup.public_id,
                                },
                                tracking: currentTracking(),
                            },
                            authenticated ? { authenticated: true } : undefined,
                        );

                        if (result.ok) {
                            onFormEvent?.('success', opened.context);
                        }

                        return result;
                    }}
                />
            )}
        </PopupView>
    );
}
