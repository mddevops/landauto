import {
    GripVertical,
    ImagePlus,
    Images,
    Palette,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef } from 'react';
import { placeholderUrl } from '@/components/catalog/direction-shot';
import {
    DirectionShot,
    IMAGE_ACCEPT,
    Swatch,
} from '@/components/catalog/photo-parts';
import {
    colorCode,
    colorsForAngle,
    toggle,
} from '@/components/catalog/wizard-form';
import type {
    CustomColor,
    Picked,
    SetData,
    WizardForm,
} from '@/components/catalog/wizard-form';
import { Block } from '@/components/catalog/wizard-parts';
import InputError from '@/components/input-error';
import {
    Sortable,
    SortableItem,
    SortableItemHandle,
} from '@/components/reui/sortable';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import type { AngleValue, WizardProps } from '@/types/catalog';

export const MAX_CUSTOM_COLORS = 10;

export function customColorsIncomplete(colors: CustomColor[]): boolean {
    return colors.some((color) => color.name.trim() === '' || !color.photo);
}

function newColor(): CustomColor {
    return {
        id: Math.random().toString(36).slice(2),
        name: '',
        hex: '#9ca3af',
        position: '',
        photo: null,
    };
}

function SelectAll({
    id,
    total,
    selected,
    onChange,
    label = 'Выбрать все',
}: {
    id: string;
    total: number;
    selected: number;
    onChange: (all: boolean) => void;
    label?: string;
}) {
    const all = total > 0 && selected === total;

    return (
        <div className="flex items-center gap-2">
            <Checkbox
                id={id}
                checked={all ? true : selected > 0 ? 'indeterminate' : false}
                onCheckedChange={() => onChange(!all)}
            />
            <Label htmlFor={id} className="font-normal">
                {label}
            </Label>
            <Badge variant="secondary" className="tabular-nums">
                {selected} из {total}
            </Badge>
        </div>
    );
}

export function PhotoStep({
    picked,
    angles,
    data,
    setData,
    customColors,
    onCustomColorsChange,
    errors,
}: {
    picked: Picked;
    angles: WizardProps['angles'];
    data: WizardForm;
    setData: SetData;
    /** Kept outside Inertia useForm so File survives string-key setData cloneDeep. */
    customColors: CustomColor[];
    onCustomColorsChange: (next: CustomColor[]) => void;
    errors: Record<string, string>;
}) {
    const id = useId();
    const { library } = picked;
    const angle = data.primary_angle;
    const angleLabel = angles.find((item) => item.value === angle)?.label ?? '';
    const counts = useMemo(
        () =>
            Object.fromEntries(
                angles.map((item) => [
                    item.value,
                    library.colors.filter((color) =>
                        color.images.some(
                            (image) => image.angle === item.value,
                        ),
                    ).length,
                ]),
            ) as Record<AngleValue, number>,
        [angles, library.colors],
    );
    const angleColors = useMemo(
        () => colorsForAngle(picked, angle),
        [picked, angle],
    );
    const setCustom = onCustomColorsChange;

    const pickAngle = (next: AngleValue) => {
        const available = colorsForAngle(picked, next).map(
            (color) => color.public_id,
        );

        setData((current) => ({
            ...current,
            primary_angle: next,
            // Each direction has its own colour set; select all available for it.
            colors: available,
        }));
    };

    return (
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
            <Block
                id={`${id}-angle`}
                title="Направление фото"
                icon={<Images className="size-4" aria-hidden="true" />}
            >
                <RadioGroup
                    value={angle}
                    onValueChange={(value) => pickAngle(value as AngleValue)}
                    className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
                    aria-label="Направление фото"
                >
                    {angles.map((item) => {
                        const count = counts[item.value] ?? 0;

                        return (
                            <Label
                                key={item.value}
                                htmlFor={`${id}-${item.value}`}
                                className={cn(
                                    'relative flex cursor-pointer flex-col gap-1.5 rounded-xl border bg-card p-2 shadow-xs transition-colors hover:bg-accent/40',
                                    'has-data-[state=checked]:border-primary has-data-[state=checked]:bg-primary/5 has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary',
                                )}
                            >
                                <RadioGroupItem
                                    id={`${id}-${item.value}`}
                                    value={item.value}
                                    className="absolute top-2 left-2 z-10 bg-background"
                                />
                                <Badge
                                    variant={
                                        count > 0 ? 'secondary' : 'outline'
                                    }
                                    className="absolute top-2 right-2 z-10 tabular-nums"
                                >
                                    {count > 0 ? count : '0'}
                                </Badge>
                                <span className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg bg-muted/50 pt-5">
                                    <img
                                        src={placeholderUrl(item.value)}
                                        alt=""
                                        loading="lazy"
                                        className="size-full object-contain opacity-50"
                                    />
                                </span>
                                <span className="text-center text-xs leading-tight font-medium">
                                    {item.label}
                                </span>
                            </Label>
                        );
                    })}
                </RadioGroup>
            </Block>

            {angleColors.length === 0 ? (
                <div className="flex flex-col gap-2">
                    <Alert>
                        <AlertDescription>
                            Для этого кузова ({angleLabel.toLowerCase()}) в
                            медиатеке пока нет цветов.
                        </AlertDescription>
                    </Alert>
                    <InputError message={errors.colors} />
                </div>
            ) : (
                <Block
                    id={`${id}-colors`}
                    title="Цвета в выбранном направлении"
                    description={`${angleLabel}. По умолчанию выбраны все — уберите лишние.`}
                    icon={<Palette className="size-4" aria-hidden="true" />}
                    action={
                        <SelectAll
                            id={`${id}-all-colors`}
                            total={angleColors.length}
                            selected={data.colors.length}
                            onChange={(all) =>
                                setData(
                                    'colors',
                                    all
                                        ? angleColors.map(
                                              (color) => color.public_id,
                                          )
                                        : [],
                                )
                            }
                        />
                    }
                >
                    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {angleColors.map((color) => {
                            const checked = data.colors.includes(
                                color.public_id,
                            );
                            const shot =
                                color.images.find(
                                    (image) => image.angle === angle,
                                ) ?? null;

                            return (
                                <label
                                    key={color.public_id}
                                    className={cn(
                                        'flex cursor-pointer items-center gap-2.5 rounded-xl border bg-card p-2 shadow-xs transition-colors hover:bg-accent/40',
                                        checked &&
                                            'border-primary bg-primary/5 ring-1 ring-primary',
                                    )}
                                >
                                    <Checkbox
                                        checked={checked}
                                        aria-label={color.name}
                                        onCheckedChange={(value) =>
                                            setData(
                                                'colors',
                                                toggle(
                                                    data.colors,
                                                    color.public_id,
                                                    value === true,
                                                ),
                                            )
                                        }
                                    />
                                    <span className="relative w-20 shrink-0">
                                        <DirectionShot
                                            url={shot?.url ?? null}
                                            label={`${color.name}, ${angleLabel}`}
                                            angle={angle}
                                            className="w-20"
                                        />
                                    </span>
                                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                        <span className="truncate text-sm font-medium">
                                            {color.name}
                                        </span>
                                        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <Swatch
                                                hex={color.swatch_hex}
                                                className="size-3"
                                            />
                                            <span className="font-mono">
                                                {colorCode(color.swatch_hex)}
                                            </span>
                                        </span>
                                    </span>
                                </label>
                            );
                        })}
                    </div>
                    <InputError message={errors.colors} />
                </Block>
            )}

            <Block
                id={`${id}-custom`}
                title="Свои цвета и фото"
                description="Название, цвет и одно фото в выбранном направлении. Первая карточка — главное фото; перетащите, чтобы изменить порядок."
                icon={<ImagePlus className="size-4" aria-hidden="true" />}
                action={
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={customColors.length >= MAX_CUSTOM_COLORS}
                        onClick={() => setCustom([...customColors, newColor()])}
                    >
                        <Plus aria-hidden="true" />
                        {customColors.length === 0 ? 'Добавить цвет' : 'Ещё'}
                    </Button>
                }
            >
                {customColors.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                        Своих цветов пока нет. Добавьте, если нужного нет в
                        списке выше.
                    </p>
                ) : (
                    <Sortable
                        value={customColors}
                        onValueChange={(next) =>
                            setCustom(
                                next.map((color, index) => ({
                                    ...color,
                                    position: String(index + 1),
                                })),
                            )
                        }
                        getItemValue={(color) => color.id}
                        strategy="grid"
                        className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
                    >
                        {customColors.map((color, index) => (
                            <SortableItem
                                key={color.id}
                                value={color.id}
                                className="group/item"
                            >
                                <CustomColorCard
                                    index={index}
                                    color={color}
                                    angleLabel={angleLabel}
                                    errors={errors}
                                    onChange={(patch) =>
                                        setCustom(
                                            customColors.map((item) =>
                                                item.id === color.id
                                                    ? { ...item, ...patch }
                                                    : item,
                                            ),
                                        )
                                    }
                                    onRemove={() =>
                                        setCustom(
                                            customColors
                                                .filter(
                                                    (item) =>
                                                        item.id !== color.id,
                                                )
                                                .map((item, order) => ({
                                                    ...item,
                                                    position: String(order + 1),
                                                })),
                                        )
                                    }
                                />
                            </SortableItem>
                        ))}
                    </Sortable>
                )}
                <InputError message={errors.custom_colors} />
            </Block>

            {library.gallery.length > 0 && (
                <Block
                    id={`${id}-gallery`}
                    title="Галерея медиатеки"
                    description="Салон, детали, общие планы."
                    icon={<Images className="size-4" aria-hidden="true" />}
                    action={
                        <SelectAll
                            id={`${id}-all-gallery`}
                            total={library.gallery.length}
                            selected={data.gallery.length}
                            onChange={(all) =>
                                setData(
                                    'gallery',
                                    all
                                        ? library.gallery.map(
                                              (image) => image.public_id,
                                          )
                                        : [],
                                )
                            }
                        />
                    }
                >
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                        {library.gallery.map((image, index) => {
                            const checked = data.gallery.includes(
                                image.public_id,
                            );

                            return (
                                <label
                                    key={image.public_id}
                                    className={cn(
                                        'relative cursor-pointer overflow-hidden rounded-lg border',
                                        checked && 'ring-2 ring-primary',
                                    )}
                                >
                                    <img
                                        src={image.url}
                                        alt={`Фото галереи ${index + 1}`}
                                        loading="lazy"
                                        className="aspect-[4/3] w-full object-cover"
                                    />
                                    <Checkbox
                                        className="absolute top-1.5 left-1.5 bg-background"
                                        checked={checked}
                                        aria-label={`Фото галереи ${index + 1}`}
                                        onCheckedChange={(value) =>
                                            setData(
                                                'gallery',
                                                toggle(
                                                    data.gallery,
                                                    image.public_id,
                                                    value === true,
                                                ),
                                            )
                                        }
                                    />
                                </label>
                            );
                        })}
                    </div>
                </Block>
            )}
        </div>
    );
}

function CustomColorCard({
    index,
    color,
    angleLabel,
    errors,
    onChange,
    onRemove,
}: {
    index: number;
    color: CustomColor;
    angleLabel: string;
    errors: Record<string, string>;
    onChange: (patch: Partial<CustomColor>) => void;
    onRemove: () => void;
}) {
    const id = useId();
    const input = useRef<HTMLInputElement>(null);
    const preview = useMemo(
        () => (color.photo ? URL.createObjectURL(color.photo) : null),
        [color.photo],
    );

    useEffect(
        () => () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        },
        [preview],
    );

    const key = `custom_colors.${index}`;

    return (
        <div className="flex flex-col gap-2 rounded-xl border bg-card p-2 shadow-xs">
            <div className="relative">
                <button
                    type="button"
                    onClick={() => input.current?.click()}
                    aria-label={`Фото цвета ${index + 1}`}
                    className={cn(
                        'group relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg border bg-muted/40 text-xs text-muted-foreground transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
                        errors[`${key}.photo`] && 'border-destructive',
                    )}
                >
                    {preview ? (
                        <img
                            src={preview}
                            alt={color.photo?.name ?? ''}
                            className="pointer-events-none size-full object-contain"
                        />
                    ) : (
                        <span className="flex flex-col items-center gap-1">
                            <ImagePlus className="size-5" aria-hidden="true" />
                            Выбрать фото
                        </span>
                    )}
                    {preview && (
                        <span className="absolute inset-x-0 bottom-0 bg-background/85 py-1 text-center text-[10px] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                            Заменить
                        </span>
                    )}
                    {index === 0 && preview && (
                        <span className="absolute top-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                            Главное
                        </span>
                    )}
                </button>
                <SortableItemHandle className="absolute bottom-1.5 left-1.5">
                    <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className="size-7 opacity-0 shadow-sm transition-opacity group-focus-within/item:opacity-100 group-hover/item:opacity-100"
                        aria-label={`Изменить порядок цвета ${index + 1}`}
                    >
                        <GripVertical className="size-3.5" />
                    </Button>
                </SortableItemHandle>
                <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    className="absolute top-1.5 right-1.5 size-7 shadow-sm"
                    aria-label={`Убрать цвет ${index + 1}`}
                    onClick={onRemove}
                >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
                <input
                    ref={input}
                    type="file"
                    accept={IMAGE_ACCEPT}
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden="true"
                    onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        event.target.value = '';

                        if (file) {
                            onChange({ photo: file });
                        }
                    }}
                />
            </div>
            <p className="text-center text-[10px] text-muted-foreground">
                {angleLabel}
            </p>
            <InputError message={errors[`${key}.photo`]} />
            <div className="grid gap-1.5">
                <Input
                    id={`${id}-name`}
                    value={color.name}
                    maxLength={60}
                    placeholder="Название цвета"
                    aria-label={`Название цвета ${index + 1}`}
                    aria-invalid={Boolean(errors[`${key}.name`])}
                    className="h-8"
                    onChange={(event) => onChange({ name: event.target.value })}
                />
                <InputError message={errors[`${key}.name`]} />
            </div>
            <div className="flex items-center gap-2">
                <input
                    id={`${id}-hex`}
                    type="color"
                    value={color.hex || '#9ca3af'}
                    aria-label={`Цвет ${index + 1}`}
                    onChange={(event) => onChange({ hex: event.target.value })}
                    className="h-8 w-10 shrink-0 cursor-pointer rounded-md border bg-transparent p-0.5"
                />
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground uppercase">
                    {color.hex || '—'}
                </span>
            </div>
            <InputError message={errors[`${key}.hex`]} />
        </div>
    );
}
