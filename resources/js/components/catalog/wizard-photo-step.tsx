import { ImagePlus, Images, Palette, Plus, Trash2 } from 'lucide-react';
import { useEffect, useId, useMemo, useRef } from 'react';
import { placeholderUrl } from '@/components/catalog/direction-shot';
import {
    DirectionShot,
    IMAGE_ACCEPT,
    Swatch,
} from '@/components/catalog/photo-parts';
import { colorCode, toggle } from '@/components/catalog/wizard-form';
import type {
    CustomColor,
    Picked,
    SetData,
    WizardForm,
} from '@/components/catalog/wizard-form';
import { Block, StepShell } from '@/components/catalog/wizard-parts';
import InputError from '@/components/input-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { AngleValue, WizardProps } from '@/types/catalog';

export const MAX_CUSTOM_COLORS = 10;
const END = 'end';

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
    errors,
}: {
    picked: Picked;
    angles: WizardProps['angles'];
    data: WizardForm;
    setData: SetData;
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
    const total = data.colors.length + data.custom_colors.length;
    const setCustom = (next: CustomColor[]) => setData('custom_colors', next);

    return (
        <StepShell
            title="Направление и цвета"
            description="Выберите, куда смотрит автомобиль на фото, и отметьте нужные цвета. Одно направление действует на весь автомобиль."
        >
            <Block
                id={`${id}-angle`}
                title="Направление фото"
                icon={<Images className="size-4" aria-hidden="true" />}
            >
                <RadioGroup
                    value={angle}
                    onValueChange={(value) =>
                        setData('primary_angle', value as AngleValue)
                    }
                    className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
                    aria-label="Направление фото"
                >
                    {angles.map((item) => {
                        const count = counts[item.value] ?? 0;

                        return (
                            <Label
                                key={item.value}
                                htmlFor={`${id}-${item.value}`}
                                className={cn(
                                    'relative flex cursor-pointer flex-col gap-2 rounded-xl border bg-card p-3 shadow-xs transition-colors hover:bg-accent/40',
                                    'has-data-[state=checked]:border-primary has-data-[state=checked]:bg-primary/5 has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary',
                                )}
                            >
                                <RadioGroupItem
                                    id={`${id}-${item.value}`}
                                    value={item.value}
                                    className="absolute top-3 left-3 z-10 bg-background"
                                />
                                <Badge
                                    variant={
                                        count > 0 ? 'secondary' : 'outline'
                                    }
                                    className="absolute top-3 right-3 z-10 tabular-nums"
                                >
                                    <Images aria-hidden="true" />
                                    {count > 0 ? `${count} фото` : 'Нет фото'}
                                </Badge>
                                <span className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg bg-muted/60 pt-6">
                                    <img
                                        src={placeholderUrl(item.value)}
                                        alt=""
                                        loading="lazy"
                                        className="size-full object-contain"
                                    />
                                </span>
                                <span className="text-center text-sm leading-tight font-medium">
                                    {item.label}
                                </span>
                            </Label>
                        );
                    })}
                </RadioGroup>
            </Block>

            <Block
                id={`${id}-colors`}
                title={`Цвета: ${angleLabel.toLowerCase()}`}
                description="Фото цвета в выбранном направлении. По умолчанию выбраны все — уберите лишние."
                icon={<Palette className="size-4" aria-hidden="true" />}
                action={
                    library.colors.length > 0 ? (
                        <SelectAll
                            id={`${id}-all-colors`}
                            total={library.colors.length}
                            selected={data.colors.length}
                            onChange={(all) =>
                                setData(
                                    'colors',
                                    all
                                        ? library.colors.map(
                                              (color) => color.public_id,
                                          )
                                        : [],
                                )
                            }
                        />
                    ) : undefined
                }
            >
                {library.colors.length === 0 ? (
                    <Alert>
                        <AlertDescription>
                            Для этого кузова в медиатеке пока нет цветов.
                            Добавьте свои цвета ниже.
                        </AlertDescription>
                    </Alert>
                ) : (
                    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {library.colors.map((color) => {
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
                                        'flex cursor-pointer items-center gap-3 rounded-xl border bg-card p-2.5 pr-3 shadow-xs transition-colors hover:bg-accent/40',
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
                                    <span className="relative w-24 shrink-0">
                                        <DirectionShot
                                            url={shot?.url ?? null}
                                            label={`${color.name}, ${angleLabel}`}
                                            angle={angle}
                                            placeholder
                                            className={cn(
                                                'w-24',
                                                !shot && 'opacity-60',
                                            )}
                                        />
                                        {!shot && (
                                            <Badge
                                                variant="outline"
                                                className="absolute bottom-1 left-1 bg-background/90"
                                            >
                                                Нет фото
                                            </Badge>
                                        )}
                                    </span>
                                    <span className="flex min-w-0 flex-col gap-1">
                                        <span className="truncate font-medium">
                                            {color.name}
                                        </span>
                                        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <Swatch
                                                hex={color.swatch_hex}
                                                className="size-3.5"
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
                )}
                <InputError message={errors.colors} />
            </Block>

            <Block
                id={`${id}-custom`}
                title="Свои цвета и фото"
                description="Дайте название, выберите цвет и добавьте одно фото — оно будет в выбранном направлении. Первый цвет в списке станет главным фото автомобиля."
                icon={<ImagePlus className="size-4" aria-hidden="true" />}
                action={
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={
                            data.custom_colors.length >= MAX_CUSTOM_COLORS
                        }
                        onClick={() =>
                            setCustom([...data.custom_colors, newColor()])
                        }
                    >
                        <Plus aria-hidden="true" />
                        {data.custom_colors.length === 0
                            ? 'Добавить цвет'
                            : 'Добавить ещё'}
                    </Button>
                }
            >
                {data.custom_colors.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                        Своих цветов пока нет. Нажмите «Добавить цвет», если
                        нужного нет в списке выше.
                    </p>
                ) : (
                    <ul className="flex flex-col gap-3">
                        {data.custom_colors.map((color, index) => (
                            <li key={color.id}>
                                <CustomColorRow
                                    index={index}
                                    color={color}
                                    total={total}
                                    angleLabel={angleLabel}
                                    errors={errors}
                                    onChange={(patch) =>
                                        setCustom(
                                            data.custom_colors.map((item) =>
                                                item.id === color.id
                                                    ? { ...item, ...patch }
                                                    : item,
                                            ),
                                        )
                                    }
                                    onRemove={() =>
                                        setCustom(
                                            data.custom_colors.filter(
                                                (item) => item.id !== color.id,
                                            ),
                                        )
                                    }
                                />
                            </li>
                        ))}
                    </ul>
                )}
                <InputError message={errors.custom_colors} />
            </Block>

            {library.gallery.length > 0 && (
                <Block
                    id={`${id}-gallery`}
                    title="Галерея медиатеки"
                    description="Дополнительные фото кузова: салон, детали, общие планы."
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
        </StepShell>
    );
}

function CustomColorRow({
    index,
    color,
    total,
    angleLabel,
    errors,
    onChange,
    onRemove,
}: {
    index: number;
    color: CustomColor;
    total: number;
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
        <div className="grid gap-4 rounded-xl border bg-card p-3 shadow-xs sm:grid-cols-[10rem_minmax(0,1fr)] sm:p-4">
            <div className="flex flex-col gap-1.5">
                <button
                    type="button"
                    onClick={() => input.current?.click()}
                    aria-label={`Фото цвета ${index + 1}`}
                    className={cn(
                        'group relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg border bg-muted/40 text-sm text-muted-foreground transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
                        errors[`${key}.photo`] && 'border-destructive',
                    )}
                >
                    {preview ? (
                        <img
                            src={preview}
                            alt={color.photo?.name ?? ''}
                            className="size-full object-contain"
                        />
                    ) : (
                        <span className="flex flex-col items-center gap-1">
                            <ImagePlus className="size-5" aria-hidden="true" />
                            Выбрать фото
                        </span>
                    )}
                    {preview && (
                        <span className="absolute inset-x-0 bottom-0 bg-background/85 py-1 text-center text-xs opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                            Заменить
                        </span>
                    )}
                </button>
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
                <p className="text-center text-xs text-muted-foreground">
                    {angleLabel}
                </p>
                <InputError message={errors[`${key}.photo`]} />
            </div>

            <div className="flex min-w-0 flex-col gap-3">
                <div className="flex items-start gap-2">
                    <div className="grid min-w-0 flex-1 gap-1.5">
                        <Label htmlFor={`${id}-name`}>Название цвета</Label>
                        <Input
                            id={`${id}-name`}
                            value={color.name}
                            maxLength={60}
                            placeholder="Например, Серый металлик"
                            aria-invalid={Boolean(errors[`${key}.name`])}
                            onChange={(event) =>
                                onChange({ name: event.target.value })
                            }
                        />
                        <InputError message={errors[`${key}.name`]} />
                    </div>
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="mt-6 shrink-0"
                        aria-label={`Убрать цвет ${index + 1}`}
                        onClick={onRemove}
                    >
                        <Trash2 aria-hidden="true" />
                    </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                        <Label htmlFor={`${id}-hex`}>Цвет</Label>
                        <div className="flex items-center gap-2">
                            <input
                                id={`${id}-hex`}
                                type="color"
                                value={color.hex || '#9ca3af'}
                                onChange={(event) =>
                                    onChange({ hex: event.target.value })
                                }
                                className="h-9 w-14 cursor-pointer rounded-md border bg-transparent p-1"
                            />
                            <span className="font-mono text-sm text-muted-foreground uppercase">
                                {color.hex || '—'}
                            </span>
                        </div>
                        <InputError message={errors[`${key}.hex`]} />
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor={`${id}-position`}>
                            Место в списке цветов
                        </Label>
                        <Select
                            value={color.position === '' ? END : color.position}
                            onValueChange={(value) =>
                                onChange({
                                    position: value === END ? '' : value,
                                })
                            }
                        >
                            <SelectTrigger id={`${id}-position`}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={END}>
                                    В конец списка
                                </SelectItem>
                                {Array.from(
                                    { length: total },
                                    (_, position) => (
                                        <SelectItem
                                            key={position}
                                            value={String(position + 1)}
                                        >
                                            {position === 0
                                                ? '1-й — главное фото'
                                                : `${position + 1}-й`}
                                        </SelectItem>
                                    ),
                                )}
                            </SelectContent>
                        </Select>
                        <InputError message={errors[`${key}.position`]} />
                    </div>
                </div>
            </div>
        </div>
    );
}
