import { EmojiPicker as EmojiPickerPrimitive } from 'frimousse';
import type { ComponentProps } from 'react';
import { LoaderCircle, SearchIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

function EmojiPicker({
    className,
    ...props
}: ComponentProps<typeof EmojiPickerPrimitive.Root>) {
    return (
        <EmojiPickerPrimitive.Root
            data-slot="emoji-picker"
            locale="ru"
            className={cn(
                'isolate flex h-80 w-fit flex-col bg-popover text-popover-foreground',
                className,
            )}
            {...props}
        />
    );
}

function EmojiPickerSearch({
    className,
    ...props
}: ComponentProps<typeof EmojiPickerPrimitive.Search>) {
    return (
        <div
            data-slot="emoji-picker-search-wrapper"
            className="flex h-9 items-center gap-2 border-b px-3"
        >
            <SearchIcon
                className="size-4 shrink-0 opacity-50"
                aria-hidden="true"
            />
            <EmojiPickerPrimitive.Search
                data-slot="emoji-picker-search"
                className={cn(
                    'flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-hidden placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
                    className,
                )}
                {...props}
            />
        </div>
    );
}

function EmojiPickerContent({
    className,
    ...props
}: ComponentProps<typeof EmojiPickerPrimitive.Viewport>) {
    return (
        <EmojiPickerPrimitive.Viewport
            data-slot="emoji-picker-viewport"
            className={cn('relative flex-1 outline-hidden', className)}
            {...props}
        >
            <EmojiPickerPrimitive.Loading
                data-slot="emoji-picker-loading"
                className="absolute inset-0 flex items-center justify-center text-muted-foreground"
            >
                <LoaderCircle
                    className="size-4 animate-spin"
                    aria-label="Загрузка"
                />
            </EmojiPickerPrimitive.Loading>
            <EmojiPickerPrimitive.Empty
                data-slot="emoji-picker-empty"
                className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground"
            >
                Ничего не найдено
            </EmojiPickerPrimitive.Empty>
            <EmojiPickerPrimitive.List
                data-slot="emoji-picker-list"
                className="pb-1 select-none"
                components={{
                    Row: ({ children, ...rowProps }) => (
                        <div {...rowProps} className="scroll-my-1 px-1">
                            {children}
                        </div>
                    ),
                    Emoji: ({ emoji, className: emojiClass, ...emojiProps }) => (
                        <button
                            {...emojiProps}
                            type="button"
                            className={cn(
                                'flex size-8 items-center justify-center rounded-md text-lg data-[active]:bg-accent',
                                emojiClass,
                            )}
                        >
                            {emoji.emoji}
                        </button>
                    ),
                    CategoryHeader: ({
                        category,
                        className: headerClass,
                        ...headerProps
                    }) => (
                        <div
                            {...headerProps}
                            className={cn(
                                'bg-popover px-3 pt-3 pb-1.5 text-xs font-medium text-muted-foreground',
                                headerClass,
                            )}
                        >
                            {category.label}
                        </div>
                    ),
                }}
            />
        </EmojiPickerPrimitive.Viewport>
    );
}

export { EmojiPicker, EmojiPickerSearch, EmojiPickerContent };
