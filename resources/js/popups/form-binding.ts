import type { FormFieldRuntime, FormRuntime, FormValues } from '@/blocks/form';
import type { Choice } from '@/components/platform/form-fields';
import type { Target } from '@/components/widget/popup-live';
import type { LiveSubmission } from '@/components/widget/popup-live';

export type BindableField = Pick<FormFieldRuntime, 'key' | 'type'>;

/**
 * Поля дизайна попапа ↔ поля формы заявки. Форма (Form) — единственный источник правды о том,
 * что принимает сервер; дизайн лишь решает, как поля выглядят. Привязка идёт по типу и ключу:
 * телефон — к первому полю-телефону, e-mail — к e-mail, остальные — к полю с тем же ключом
 * (`name`, `comment`, `department`), затем к первому свободному полю подходящего типа.
 */
export function bindFields(
    form: { fields: BindableField[] },
    targets: Target[],
): Record<string, string> {
    const bound: Record<string, string> = {};
    const claimed = new Set<string>();
    const claim = (
        accept: (field: BindableField) => boolean,
    ): string | null => {
        const field = form.fields.find(
            (item) => !claimed.has(item.key) && accept(item),
        );

        if (!field) {
            return null;
        }

        claimed.add(field.key);

        return field.key;
    };
    const textual = (field: BindableField) =>
        field.type === 'text' || field.type === 'textarea';

    // Сначала однозначные: телефон, e-mail и поля с тем же ключом.
    for (const target of targets) {
        const key =
            target.kind === 'phone'
                ? claim((field) => field.type === 'phone')
                : target.kind === 'email'
                  ? claim((field) => field.type === 'email')
                  : claim(
                        (field) =>
                            field.key === target.key &&
                            field.type !== 'hidden' &&
                            field.type !== 'consent' &&
                            field.type !== 'checkbox',
                    );

        if (key !== null) {
            bound[target.key] = key;
        }
    }

    // Затем по типу: текст — в первое свободное текстовое поле, список — в список.
    for (const target of targets) {
        if (bound[target.key] !== undefined) {
            continue;
        }

        const key =
            target.kind === 'select'
                ? claim((field) => field.type === 'select')
                : target.key === 'comment'
                  ? (claim((field) => field.type === 'textarea') ??
                    claim(textual))
                  : claim(textual);

        if (key !== null) {
            bound[target.key] = key;
        }
    }

    return bound;
}

/** Ключ поля формы для времени звонка. Есть — время уходит в него, нет — в комментарий. */
export const CALL_TIME_KEY = 'call_time';

function callTimeText(callTime: NonNullable<LiveSubmission['callTime']>) {
    return callTime.mode === 'later'
        ? `Перезвонить в ${callTime.hour}:${callTime.minute}`
        : 'Перезвонить сейчас';
}

/** Значения для отправки в форму заявки из того, что ввёл посетитель. */
export function formValues(
    form: FormRuntime,
    bound: Record<string, string>,
    submission: LiveSubmission,
): FormValues {
    const values: FormValues = {};
    const own = new Map(form.fields.map((field) => [field.key, field]));

    for (const field of form.fields) {
        if (field.type === 'hidden') {
            values[field.key] = field.default_value ?? '';
        } else if (field.type === 'consent') {
            values[field.key] = submission.consent;
        } else if (field.type === 'checkbox') {
            values[field.key] = false;
        } else {
            values[field.key] = '';
        }
    }

    for (const [designKey, formKey] of Object.entries(bound)) {
        if (own.has(formKey)) {
            values[formKey] = submission.values[designKey] ?? '';
        }
    }

    if (submission.callTime) {
        const text = callTimeText(submission.callTime);
        const direct = own.get(CALL_TIME_KEY);
        const comment = bound.comment ? own.get(bound.comment) : undefined;

        if (direct && direct.type !== 'hidden' && direct.type !== 'consent') {
            values[CALL_TIME_KEY] = text;
        } else if (comment) {
            const current = String(values[comment.key] ?? '').trim();
            const joined = current === '' ? text : `${current}\n${text}`;

            values[comment.key] = joined.slice(0, comment.max_length ?? 2000);
        }
    }

    return values;
}

/** Ошибки сервера по ключам формы → по ключам дизайна («consent» — согласие). */
export function designErrors(
    form: FormRuntime,
    bound: Record<string, string>,
    errors: Record<string, string>,
): { errors: Record<string, string>; rest: string[] } {
    const reverse = new Map(
        Object.entries(bound).map(([designKey, formKey]) => [
            formKey,
            designKey,
        ]),
    );
    const mapped: Record<string, string> = {};
    const rest: string[] = [];

    for (const [formKey, message] of Object.entries(errors)) {
        const field = form.fields.find((item) => item.key === formKey);
        const target =
            reverse.get(formKey) ??
            (field?.type === 'consent'
                ? 'consent'
                : formKey === CALL_TIME_KEY
                  ? 'call_time'
                  : undefined);

        if (target) {
            mapped[target] = message;
        } else {
            rest.push(message);
        }
    }

    return { errors: mapped, rest };
}

/** Поле формы для редактора: ключ, тип, подпись и обязательность. */
export type FormFieldInfo = BindableField &
    Pick<FormFieldRuntime, 'label' | 'required'>;

/**
 * Обязательные поля формы, которые посетитель на этом попапе заполнить не сможет, —
 * такую заявку сервер не примет. Подписи нужны для предупреждения в студии.
 */
export function unreachableFields(
    fields: FormFieldInfo[],
    targets: Target[],
    consentOn: boolean,
): string[] {
    const bound = new Set(Object.values(bindFields({ fields }, targets)));

    return fields
        .filter((field) => {
            if (!field.required || field.type === 'hidden') {
                return false;
            }

            if (field.type === 'consent') {
                return !consentOn;
            }

            return field.type === 'checkbox' || !bound.has(field.key);
        })
        .map((field) => field.label);
}
/** Форма в выпадающем списке студии вместе с её полями. */
export type FormChoice = Choice & { fields?: FormFieldInfo[] };
