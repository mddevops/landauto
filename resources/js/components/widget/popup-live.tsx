import { useCallback, useEffect, useRef, useState } from 'react';
import type { CanvasBlock, PopupAppearance } from '@/popups/launch';
import { FIELD_KEYS } from '@/popups/design';
import type { FieldDesign, FieldKey } from '@/popups/design';

/** Рабочее поле формы в предпросмотре: значение, ошибка и обработчики. */
export type LiveField = {
    kind: 'text' | 'phone' | 'email' | 'select';
    value: string;
    error?: string;
    options?: string[];
    onChange: (value: string) => void;
    onBlur: () => void;
    onSubmit: () => void;
};

export type LiveCallTime = {
    mode: 'now' | 'later';
    hour: string;
    minute: string;
    error?: string;
    onChange: (next: {
        mode: 'now' | 'later';
        hour: string;
        minute: string;
    }) => void;
};

export type LiveConsent = {
    checked: boolean[];
    error?: string;
    onToggle: (index: number) => void;
};

/** Всё, что нужно карточке формы, чтобы вести себя как на сайте. */
export type LiveForm = {
    field: (key: string, design: FieldDesign, select: boolean) => LiveField;
    callTime: LiveCallTime;
    consent: LiveConsent;
    sending: boolean;
    /** Общая ошибка отправки (сайт, сеть, ограничения). */
    error?: string;
    submit: () => void;
    close: () => void;
};

/** То, что посетитель ввёл в форму: значения по ключам полей дизайна. */
export type LiveSubmission = {
    values: Record<string, string>;
    callTime: { mode: 'now' | 'later'; hour: string; minute: string } | null;
    /** Все обязательные пункты согласия отмечены (или пунктов с галочкой нет). */
    consent: boolean;
};

export type LiveDelivery =
    | { ok: true }
    | {
          ok: false;
          message: string | null;
          /** Ошибки по ключам полей дизайна; "consent" и "call_time" — свои. */
          errors: Record<string, string>;
      };

/** Цифры национальной части российского номера (без кода страны), максимум 10. */
export function phoneDigits(raw: string): string {
    const digits = raw.replace(/\D/g, '');

    return (/^[78]/.test(digits) ? digits.slice(1) : digits).slice(0, 10);
}

/** Маска российского номера: +7 (900) 123-45-67. */
export function maskPhone(raw: string, previous = ''): string {
    const all = raw.replace(/\D/g, '');
    let national = phoneDigits(raw);

    // Первая цифра после «+7 (» — это «8» или «7» из привычного набора номера, а не часть номера.
    if (phoneDigits(previous) === '' && /^[78]/.test(national)) {
        national = national.slice(1);
    }

    if (all === '' || (raw.length < previous.length && all.length <= 1)) {
        return '';
    }

    let out = '+7 (' + national.slice(0, 3);

    if (national.length > 3) {
        out += ') ' + national.slice(3, 6);
    }

    if (national.length > 6) {
        out += '-' + national.slice(6, 8);
    }

    if (national.length > 8) {
        out += '-' + national.slice(8, 10);
    }

    return out;
}

/** Номер для подтверждения заявки: середина скрыта звёздочками. */
export function hidePhone(value: string): string {
    const national = phoneDigits(value);

    return national.length === 10
        ? `+7 (${national.slice(0, 3)}) ***-**-${national.slice(8)}`
        : '';
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Часы звонка: 00–23. */
export const CALL_HOURS = Array.from({ length: 24 }, (_, hour) => pad(hour));

/** Минуты звонка с шагом 5. */
export const CALL_MINUTES = Array.from({ length: 12 }, (_, step) =>
    pad(step * 5),
);

/** Время по умолчанию при выборе «Точное время». */
export const DEFAULT_CALL_TIME = { hour: '10', minute: '00' };

const MESSAGES = {
    phoneEmpty: 'Введите номер телефона',
    phonePartial: 'Введите номер телефона полностью',
    email: 'Введите корректный e-mail',
    emailEmpty: 'Введите e-mail',
    name: 'Введите имя',
    comment: 'Введите комментарий',
    select: 'Выберите значение',
    input: 'Заполните поле',
    consent: 'Подтвердите согласие на обработку персональных данных',
    callTime: 'Выберите время звонка',
};

export type Target = {
    key: string;
    design: FieldDesign;
    kind: LiveField['kind'];
};

export function liveTargets(
    appearance: PopupAppearance,
    blocks: Record<CanvasBlock, boolean>,
): Target[] {
    const own = (FIELD_KEYS as readonly FieldKey[])
        .filter((key) => blocks[key])
        .map((key) => ({
            key,
            design: appearance.fields[key],
            kind: (key === 'phone'
                ? 'phone'
                : key === 'email'
                  ? 'email'
                  : key === 'department'
                    ? 'select'
                    : 'text') as LiveField['kind'],
        }));
    const custom = appearance.custom
        .filter((block) => block.enabled && block.kind !== 'text')
        .map((block) => ({
            key: block.id,
            design: block.field,
            kind: (block.kind === 'select'
                ? 'select'
                : 'text') as LiveField['kind'],
        }));

    return [...own, ...custom];
}

function fieldError(target: Target, value: string): string | undefined {
    const { design, kind, key } = target;
    const empty = value.trim() === '';

    if (kind === 'phone') {
        if (empty) {
            return design.required ? MESSAGES.phoneEmpty : undefined;
        }

        return phoneDigits(value).length < 10
            ? MESSAGES.phonePartial
            : undefined;
    }

    if (kind === 'email') {
        if (empty) {
            return design.required ? MESSAGES.emailEmpty : undefined;
        }

        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
            ? undefined
            : MESSAGES.email;
    }

    if (empty && design.required) {
        return kind === 'select'
            ? MESSAGES.select
            : key === 'name'
              ? MESSAGES.name
              : key === 'comment'
                ? MESSAGES.comment
                : MESSAGES.input;
    }

    return undefined;
}

/** Состояние рабочей формы предпросмотра: ввод, проверка, «отправка». Ничего никуда не уходит. */
export function usePopupLive({
    appearance,
    blocks,
    onSent,
    onClose,
    deliver,
    onEvent,
}: {
    appearance: PopupAppearance;
    blocks: Record<CanvasBlock, boolean>;
    onSent: (result: { phone: string; when: string }) => void;
    onClose: () => void;
    /** На сайте заявка уходит в форму; в предпросмотре студии не задан и ничего не отправляется. */
    deliver?: (submission: LiveSubmission) => Promise<LiveDelivery>;
    onEvent?: (event: 'start' | 'validation_error') => void;
}): LiveForm {
    const [values, setValues] = useState<Record<string, string>>({});
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [checked, setChecked] = useState<boolean[]>(() =>
        appearance.consent_items.map(() => false),
    );
    const [callTime, setCallTime] = useState({
        mode: 'now' as 'now' | 'later',
        hour: '',
        minute: '',
    });
    const [sending, setSending] = useState(false);
    const [formError, setFormError] = useState<string | undefined>();
    const timer = useRef<number | undefined>(undefined);
    const started = useRef(false);
    const alive = useRef(true);
    const list = liveTargets(appearance, blocks);

    useEffect(() => {
        alive.current = true;

        return () => {
            alive.current = false;
            window.clearTimeout(timer.current);
        };
    }, []);

    const touch = () => {
        if (!started.current) {
            started.current = true;
            onEvent?.('start');
        }
    };

    const setError = useCallback((key: string, message?: string) => {
        setErrors((current) => {
            const next = { ...current };

            if (message) {
                next[key] = message;
            } else {
                delete next[key];
            }

            return next;
        });
    }, []);

    const consentError = (state: boolean[]) =>
        appearance.consent_items.some(
            (item, index) => item.checkbox && !state[index],
        )
            ? MESSAGES.consent
            : undefined;

    const submit = () => {
        if (sending) {
            return;
        }

        const next: Record<string, string> = {};

        for (const target of list) {
            const message = fieldError(target, values[target.key] ?? '');

            if (message) {
                next[target.key] = message;
            }
        }

        if (blocks.consent) {
            const message = consentError(checked);

            if (message) {
                next.consent = message;
            }
        }

        if (
            blocks.call_time &&
            callTime.mode === 'later' &&
            (!callTime.hour || !callTime.minute)
        ) {
            next.call_time = MESSAGES.callTime;
        }

        setErrors(next);
        setFormError(undefined);

        if (Object.keys(next).length > 0) {
            onEvent?.('validation_error');

            return;
        }

        const when =
            blocks.call_time && callTime.mode === 'later'
                ? `в ${callTime.hour}:${callTime.minute}`
                : '';

        if (deliver) {
            setSending(true);
            void deliver({
                values,
                callTime: blocks.call_time ? callTime : null,
                consent:
                    blocks.consent &&
                    !appearance.consent_items.some(
                        (item, index) => item.checkbox && !checked[index],
                    ),
            }).then((result) => {
                if (!alive.current) {
                    return;
                }

                setSending(false);

                if (result.ok) {
                    onSent({ phone: hidePhone(values.phone ?? ''), when });

                    return;
                }

                setErrors(result.errors);
                setFormError(
                    result.message ??
                        (Object.keys(result.errors).length === 0
                            ? 'Не удалось отправить заявку. Попробуйте ещё раз.'
                            : undefined),
                );
                onEvent?.('validation_error');
            });

            return;
        }

        setSending(true);
        timer.current = window.setTimeout(() => {
            setSending(false);
            onSent({ phone: hidePhone(values.phone ?? ''), when });
        }, 1400);
    };

    return {
        field: (key, design, select) => {
            const target = list.find((item) => item.key === key) ?? {
                key,
                design,
                kind: select ? 'select' : 'text',
            };

            return {
                kind: target.kind,
                value: values[key] ?? '',
                error: errors[key],
                options: design.options
                    .split('\n')
                    .map((line) => line.trim())
                    .filter(Boolean),
                onChange: (value) => {
                    const next =
                        target.kind === 'phone'
                            ? maskPhone(value, values[key] ?? '')
                            : value;

                    touch();
                    setValues((current) => ({ ...current, [key]: next }));

                    if (errors[key] && !fieldError(target, next)) {
                        setError(key);
                    }
                },
                onBlur: () => {
                    let value = values[key] ?? '';

                    if (target.kind === 'phone' && phoneDigits(value) === '') {
                        value = '';
                        setValues((current) => ({ ...current, [key]: '' }));
                    }

                    if (value !== '') {
                        setError(key, fieldError(target, value));
                    }
                },
                onSubmit: submit,
            };
        },
        callTime: {
            ...callTime,
            error: errors.call_time,
            onChange: (next) => {
                touch();
                setCallTime(next);

                if (next.mode === 'now' || (next.hour && next.minute)) {
                    setError('call_time');
                }
            },
        },
        consent: {
            checked,
            error: errors.consent,
            onToggle: (index) => {
                const next = checked.map((value, i) =>
                    i === index ? !value : value,
                );

                touch();
                setChecked(next);

                if (errors.consent && !consentError(next)) {
                    setError('consent');
                }
            },
        },
        sending,
        error: formError,
        submit,
        close: onClose,
    };
}
