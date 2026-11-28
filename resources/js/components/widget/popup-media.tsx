import { ImageIcon, Plus, Upload, X } from 'lucide-react';
import { createContext, useContext, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CtButton, CtField } from '@/components/widget/ct';
import { cn } from '@/lib/utils';
import { store as storeMedia } from '@/routes/sites/popups/media';

export type PopupMediaFile = {
    public_id: string;
    name: string;
    mime_type: string;
    size_bytes: number;
    width: number | null;
    height: number | null;
    url: string;
};

/** Лимиты редактора формы Calltouch: JPEG/PNG до 600 Кб, GIF до 20 Мб. */
export const MEDIA_HINT = ['JPEG, JPG, PNG до 600 Кб', 'GIF до 20 Мб'];
const IMAGE_LIMIT = 600 * 1024;
const MOTION_LIMIT = 20 * 1024 * 1024;
const ACCEPT = 'image/jpeg,image/png,image/gif';

type MediaState = {
    siteId: string;
    files: Record<string, PopupMediaFile>;
    remember: (file: PopupMediaFile) => void;
};

const MediaContext = createContext<MediaState | null>(null);

export function PopupMediaProvider({
    siteId,
    initial,
    children,
}: {
    siteId: string;
    initial: Record<string, PopupMediaFile>;
    children: ReactNode;
}) {
    const [files, setFiles] = useState(initial);

    return (
        <MediaContext.Provider
            value={{
                siteId,
                files,
                remember: (file) =>
                    setFiles((current) => ({
                        ...current,
                        [file.public_id]: file,
                    })),
            }}
        >
            {children}
        </MediaContext.Provider>
    );
}

export function usePopupMedia(id: string | null | undefined) {
    const state = useContext(MediaContext);

    return id && state ? (state.files[id] ?? null) : null;
}

function xsrfToken(): string | null {
    const cookie = document.cookie
        .split('; ')
        .find((part) => part.startsWith('XSRF-TOKEN='));

    return cookie
        ? decodeURIComponent(cookie.slice('XSRF-TOKEN='.length))
        : null;
}

export function checkMediaFile(file: File): string | null {
    const image = file.type === 'image/jpeg' || file.type === 'image/png';
    const motion = file.type === 'image/gif';

    if (!image && !motion) {
        return 'Поддерживаются JPEG, JPG, PNG и GIF.';
    }

    if (image && file.size > IMAGE_LIMIT) {
        return 'Изображения JPEG и PNG должны быть не больше 600 Кб. GIF можно загружать до 20 Мб.';
    }

    if (file.size > MOTION_LIMIT) {
        return 'Файл не должен быть больше 20 Мб.';
    }

    return null;
}

async function upload(siteId: string, file: File): Promise<PopupMediaFile> {
    const body = new FormData();
    body.append('file', file);
    const token = xsrfToken();
    const response = await fetch(storeMedia.url(siteId), {
        method: 'POST',
        body,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...(token !== null && { 'X-XSRF-TOKEN': token }),
        },
    });

    if (!response.ok) {
        let message = 'Не удалось загрузить файл. Попробуйте ещё раз.';

        try {
            const payload = (await response.json()) as {
                errors?: Record<string, string[]>;
                message?: string;
            };
            message = payload.errors?.file?.[0] ?? payload.message ?? message;
        } catch {
            // Ответ без JSON: оставляем общий текст.
        }

        throw new Error(message);
    }

    return (await response.json()) as PopupMediaFile;
}

/** Картинка из загруженного файла. */
export function MediaView({
    file,
    className,
    fit = 'cover',
    position,
}: {
    file: PopupMediaFile;
    className?: string;
    fit?: 'cover' | 'contain';
    position?: string;
}) {
    const style = { objectFit: fit, objectPosition: position } as const;

    return (
        <img
            src={file.url}
            alt=""
            className={className}
            style={style}
            draggable={false}
        />
    );
}

/** Пунктирная заглушка блока, как в Calltouch, пока файл не загружен. */
export function MediaPlaceholder({ className }: { className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'flex items-center justify-center border border-dashed border-[#B1B3B5] bg-[#F5F2EE]/60 text-[#CABCAA]',
                className,
            )}
        >
            <ImageIcon className="size-1/3 max-h-16 max-w-16" strokeWidth={1} />
        </span>
    );
}

/**
 * Загрузка файла для оформления попапа. Файл уходит на сервер сразу и привязывается к сайту;
 * в настройках хранится только его идентификатор.
 */
export function MediaUpload({
    value,
    onChange,
    label,
    help = false,
    variant = 'button',
    buttonLabel = 'Загрузить файл',
    hint = true,
}: {
    value: string | null;
    onChange: (id: string | null) => void;
    label?: string;
    help?: boolean;
    variant?: 'button' | 'input';
    buttonLabel?: string;
    hint?: boolean;
}) {
    const state = useContext(MediaContext);
    const input = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const current = usePopupMedia(value);

    async function pick(file: File | undefined) {
        if (!file || !state) {
            return;
        }

        const problem = checkMediaFile(file);

        if (problem) {
            setError(problem);

            return;
        }

        setBusy(true);
        setError(null);

        try {
            const saved = await upload(state.siteId, file);
            state.remember(saved);
            onChange(saved.public_id);
        } catch (failure) {
            setError(
                failure instanceof Error
                    ? failure.message
                    : 'Не удалось загрузить файл.',
            );
        } finally {
            setBusy(false);

            if (input.current) {
                input.current.value = '';
            }
        }
    }

    const picker = (
        <input
            ref={input}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-label={label ?? buttonLabel}
            onChange={(event) => void pick(event.target.files?.[0])}
        />
    );

    const uploaded = value !== null && (
        <span className="flex h-8 items-center justify-between gap-2 border border-[#8F9496] bg-[#F0F0F0] px-2 text-sm">
            <span className="truncate" title={current?.name}>
                {current?.name ?? 'Файл загружен'}
            </span>
            <button
                type="button"
                className="shrink-0 text-[#8F9496] hover:text-[#3F3932]"
                aria-label="Убрать файл"
                onClick={() => onChange(null)}
            >
                <X className="size-4" aria-hidden="true" />
            </button>
        </span>
    );

    const body =
        variant === 'input' ? (
            <>
                {picker}
                {uploaded || (
                    <button
                        type="button"
                        disabled={busy}
                        className="flex h-8 w-full items-center justify-between border border-[#8F9496] bg-white px-2 text-left text-sm text-[#8F9496] hover:border-[#3DAFCC] disabled:opacity-60"
                        onClick={() => input.current?.click()}
                    >
                        {busy ? 'Загрузка…' : 'Загрузите картинку'}
                        <span className="inline-flex size-4 items-center justify-center bg-[#3DAFCC] text-white">
                            <Upload className="size-3" aria-hidden="true" />
                        </span>
                    </button>
                )}
            </>
        ) : (
            <>
                {picker}
                {uploaded || (
                    <div>
                        <CtButton
                            tone="brown"
                            icon={
                                <Plus className="size-3.5" aria-hidden="true" />
                            }
                            disabled={busy}
                            onClick={() => input.current?.click()}
                        >
                            {busy ? 'Загрузка…' : buttonLabel}
                        </CtButton>
                    </div>
                )}
            </>
        );

    return (
        <div className="grid gap-1.5">
            {label ? (
                <CtField label={label} help={help}>
                    {body}
                </CtField>
            ) : (
                body
            )}
            {hint && !uploaded && (
                <p className="text-sm leading-[18px] text-[#8F9496]">
                    {MEDIA_HINT[0]}
                    <br />
                    {MEDIA_HINT[1]}
                </p>
            )}
            {error && (
                <p role="alert" className="text-sm text-red-600">
                    {error}
                </p>
            )}
        </div>
    );
}
