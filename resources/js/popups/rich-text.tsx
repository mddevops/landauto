import { parseRich } from '@/popups/design';

/**
 * Текст попапа со ссылками вида <Текст|https://site.ru>.
 * Ссылки проходят проверку схемы; любой другой текст выводится как обычный.
 */
export function RichText({
    text,
    linkColor,
    mock = false,
}: {
    text: string;
    linkColor?: string;
    mock?: boolean;
}) {
    return (
        <>
            {parseRich(text).map((part, index) =>
                part.kind === 'text' ? (
                    <span key={index}>{part.value}</span>
                ) : mock ? (
                    <span
                        key={index}
                        className="underline"
                        style={{ color: linkColor }}
                    >
                        {part.value}
                    </span>
                ) : (
                    <a
                        key={index}
                        href={part.href}
                        className="underline"
                        style={linkColor ? { color: linkColor } : undefined}
                        target={
                            /^https?:/i.test(part.href) ? '_blank' : undefined
                        }
                        rel="noopener noreferrer"
                    >
                        {part.value}
                    </a>
                ),
            )}
        </>
    );
}
