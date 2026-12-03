import type { FormSubmitResult, FormValues } from './form';

const fallbackMessage = 'Не удалось отправить заявку. Попробуйте ещё раз.';
const unavailableMessage =
    'Форма недоступна. Обновите страницу и попробуйте снова.';
const throttledMessage = 'Слишком много попыток. Попробуйте позже.';

export type SubmissionContext = {
    page?: string;
    block?: string;
    popup?: string;
    vehicle?: string;
    offer?: string;
    media_set?: string;
};

export type SubmissionPayload = {
    fields: FormValues;
    context: SubmissionContext;
    tracking: Record<string, string>;
    lf_hp: string;
    captcha_token?: string;
};

const utmKeys = [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_term',
];

/** Visitor-sourced page URL, referrer and UTMs; the backend stores them as untrusted. */
export function currentTracking(): Record<string, string> {
    const tracking: Record<string, string> = {
        page_url: window.location.href,
    };
    const params = new URLSearchParams(window.location.search);

    if (document.referrer) {
        tracking.referrer = document.referrer;
    }

    for (const key of utmKeys) {
        const value = params.get(key);

        if (value) {
            tracking[key] = value;
        }
    }

    return tracking;
}

function xsrfToken(): string | null {
    const cookie = document.cookie
        .split('; ')
        .find((part) => part.startsWith('XSRF-TOKEN='));

    return cookie
        ? decodeURIComponent(cookie.slice('XSRF-TOKEN='.length))
        : null;
}

/**
 * Posts a submission. The payload carries only field values and public-ID hints; the backend
 * resolves everything authoritative. Authenticated endpoints (draft preview) also send the
 * session CSRF token.
 */
export async function submitForm(
    url: string,
    payload: SubmissionPayload,
    { authenticated = false }: { authenticated?: boolean } = {},
): Promise<FormSubmitResult> {
    let response: Response;
    const token = authenticated ? xsrfToken() : null;

    try {
        response = await fetch(url, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                ...(token !== null && { 'X-XSRF-TOKEN': token }),
            },
            body: JSON.stringify(payload),
        });
    } catch {
        return {
            ok: false,
            message:
                'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
            errors: {},
        };
    }

    const data = (await response.json().catch(() => ({}))) as {
        message?: unknown;
        errors?: unknown;
    };

    if (response.ok) {
        return {
            ok: true,
            message:
                typeof data.message === 'string' && data.message !== ''
                    ? data.message
                    : 'Заявка отправлена.',
        };
    }

    const errors: Record<string, string> = {};

    if (typeof data.errors === 'object' && data.errors !== null) {
        for (const [key, value] of Object.entries(data.errors)) {
            if (typeof value === 'string' && value !== '') {
                errors[key] = value;
            } else if (Array.isArray(value) && typeof value[0] === 'string') {
                errors[key] = value[0];
            }
        }
    }

    const message =
        typeof data.message === 'string' && data.message !== ''
            ? data.message
            : response.status === 404
              ? unavailableMessage
              : response.status === 429
                ? throttledMessage
                : fallbackMessage;

    return { ok: false, message, errors };
}
