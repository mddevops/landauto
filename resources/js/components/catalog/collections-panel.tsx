import { router, useForm } from '@inertiajs/react';
import { Car, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import InputError from '@/components/input-error';
import { TextField } from '@/components/platform/form-fields';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    EmojiPicker,
    EmojiPickerContent,
    EmojiPickerSearch,
} from '@/components/ui/emoji-picker';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import * as collectionRoutes from '@/routes/workspace/vehicles/collections';
import type { VehicleCollection } from '@/types/catalog';

export const DEFAULT_COLLECTION_ICON = '📁';

export function collectionIcon(collection: VehicleCollection): string {
    return collection.icon ?? DEFAULT_COLLECTION_ICON;
}

/** «N авто»: the short form needs no declension. */
export function autoCount(count: number): string {
    return `${new Intl.NumberFormat('ru-RU').format(count)} авто`;
}

/**
 * Left column of the Catalog: the Workspace's collections as emoji + name + vehicle count,
 * with «+» to create one and a menu to rename or delete it.
 */
export function CollectionsPanel({
    collections,
    totalCount,
    selected,
    onSelect,
}: {
    collections: VehicleCollection[];
    totalCount: number;
    selected: string | null;
    onSelect: (id: string | null) => void;
}) {
    return (
        <aside
            aria-label="Подборки"
            className="flex min-w-0 flex-col gap-3 self-start rounded-xl border bg-card p-3 text-card-foreground shadow-xs"
        >
            <div className="flex items-center justify-between gap-2 px-1">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                    Подборки
                    <Badge variant="secondary" aria-label="Количество подборок">
                        {collections.length}
                    </Badge>
                </h2>
                <CollectionDialog
                    title="Новая подборка"
                    trigger={
                        <Button
                            size="icon"
                            aria-label="Новая подборка"
                            className="size-8"
                        >
                            <Plus aria-hidden="true" />
                        </Button>
                    }
                />
            </div>
            <ul className="flex flex-col gap-1">
                <li className="flex items-center gap-1">
                    <CollectionItem
                        active={selected === null}
                        onClick={() => onSelect(null)}
                        icon={<Car className="size-5" aria-hidden="true" />}
                        title="Все автомобили"
                        subtitle={autoCount(totalCount)}
                    />
                    {/* Same width as the rows that have a «…» menu. */}
                    <span aria-hidden="true" className="size-8 shrink-0" />
                </li>
                {collections.map((collection) => (
                    <li
                        key={collection.public_id}
                        className="flex items-center gap-1"
                    >
                        <CollectionItem
                            active={selected === collection.public_id}
                            onClick={() => onSelect(collection.public_id)}
                            icon={collectionIcon(collection)}
                            title={collection.name}
                            subtitle={autoCount(collection.vehicles_count)}
                        />
                        <CollectionMenu
                            collection={collection}
                            onDeleted={() => onSelect(null)}
                        />
                    </li>
                ))}
            </ul>
            {collections.length === 0 && (
                <p className="px-1 text-xs text-muted-foreground">
                    Объединяйте автомобили в подборки: «В наличии», «Новинки»,
                    «Кроссоверы».
                </p>
            )}
        </aside>
    );
}

function CollectionItem({
    active,
    onClick,
    icon,
    title,
    subtitle,
}: {
    active: boolean;
    onClick: () => void;
    icon: ReactNode;
    title: string;
    subtitle: string;
}) {
    return (
        <button
            type="button"
            aria-pressed={active}
            onClick={onClick}
            className={cn(
                'flex min-w-0 flex-1 items-center gap-3 rounded-lg border border-transparent px-2 py-2 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
                active && 'border-primary/30 bg-accent',
            )}
        >
            <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-xl leading-none"
            >
                {icon}
            </span>
            <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">{title}</span>
                <span className="truncate text-xs text-muted-foreground">
                    {subtitle}
                </span>
            </span>
        </button>
    );
}

function CollectionMenu({
    collection,
    onDeleted,
}: {
    collection: VehicleCollection;
    onDeleted: () => void;
}) {
    const [editing, setEditing] = useState(false);
    const [deleting, setDeleting] = useState(false);

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        size="icon"
                        variant="ghost"
                        className="size-8 shrink-0"
                        aria-label={`Действия с подборкой ${collection.name}`}
                    >
                        <MoreHorizontal aria-hidden="true" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setEditing(true)}>
                        <Pencil aria-hidden="true" />
                        Переименовать
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setDeleting(true)}
                    >
                        <Trash2 aria-hidden="true" />
                        Удалить
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            <CollectionDialog
                title="Переименовать подборку"
                collection={collection}
                open={editing}
                onOpenChange={setEditing}
            />
            <Dialog open={deleting} onOpenChange={setDeleting}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            Удалить подборку «{collection.name}»?
                        </DialogTitle>
                        <DialogDescription>
                            Автомобили останутся в Каталоге.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline">Отмена</Button>
                        </DialogClose>
                        <Button
                            variant="destructive"
                            onClick={() =>
                                router.delete(
                                    collectionRoutes.destroy.url(
                                        collection.public_id,
                                    ),
                                    {
                                        preserveScroll: true,
                                        onSuccess: () => {
                                            setDeleting(false);
                                            onDeleted();
                                        },
                                    },
                                )
                            }
                        >
                            Удалить
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function CollectionDialog({
    title,
    collection,
    trigger,
    open: controlledOpen,
    onOpenChange,
}: {
    title: string;
    collection?: VehicleCollection;
    trigger?: ReactNode;
    open?: boolean;
    onOpenChange?: (value: boolean) => void;
}) {
    const [localOpen, setLocalOpen] = useState(false);
    const open = controlledOpen ?? localOpen;
    const setOpen = onOpenChange ?? setLocalOpen;
    const form = useForm({
        name: collection?.name ?? '',
        icon: collection ? collectionIcon(collection) : DEFAULT_COLLECTION_ICON,
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        form.submit(
            collection
                ? collectionRoutes.update(collection.public_id)
                : collectionRoutes.store(),
            {
                preserveScroll: true,
                onSuccess: () => {
                    setOpen(false);

                    if (!collection) {
                        form.reset();
                    }
                },
            },
        );
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                setOpen(value);
                form.clearErrors();
            }}
        >
            {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>
                        Подборки видны только в вашем Каталоге.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="grid gap-4">
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
                        <div className="grid gap-1.5">
                            <span className="text-sm leading-none font-medium">
                                Значок
                            </span>
                            <IconPicker
                                value={form.data.icon}
                                onChange={(icon) => form.setData('icon', icon)}
                            />
                        </div>
                        <TextField
                            id={`collection-name-${collection?.public_id ?? 'new'}`}
                            label="Название"
                            maxLength={100}
                            autoComplete="off"
                            autoFocus
                            required
                            value={form.data.name}
                            onChange={(event) =>
                                form.setData('name', event.target.value)
                            }
                            error={form.errors.name}
                        />
                    </div>
                    <InputError message={form.errors.icon} />
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="outline">
                                Отмена
                            </Button>
                        </DialogClose>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing && <Spinner />}
                            Сохранить
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function IconPicker({
    value,
    onChange,
}: {
    value: string;
    onChange: (icon: string) => void;
}) {
    const [open, setOpen] = useState(false);

    return (
        // Modal: the list scrolls with the wheel even inside the dialog.
        <Popover modal open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    className="size-9 p-0 text-xl leading-none"
                    aria-label="Выбрать значок подборки"
                >
                    {value}
                </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-fit p-0">
                <EmojiPicker
                    className="h-80"
                    onEmojiSelect={({ emoji }) => {
                        onChange(emoji);
                        setOpen(false);
                    }}
                >
                    <EmojiPickerSearch placeholder="Найти значок" />
                    <EmojiPickerContent />
                </EmojiPicker>
            </PopoverContent>
        </Popover>
    );
}
