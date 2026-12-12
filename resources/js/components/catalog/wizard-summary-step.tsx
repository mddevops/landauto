import {
    CalendarDays,
    FolderOpen,
    Images,
    ListChecks,
    Palette,
} from 'lucide-react';
import { useId } from 'react';
import { collectionIcon } from '@/components/catalog/collections-panel';
import { Swatch } from '@/components/catalog/photo-parts';
import type { OfferPrices } from '@/components/catalog/trim-offer-picker';
import {
    colorCode,
    previewPhoto,
    seriesYears,
    toggle,
} from '@/components/catalog/wizard-form';
import type {
    Picked,
    SetData,
    WizardForm,
} from '@/components/catalog/wizard-form';
import { Block, StepShell } from '@/components/catalog/wizard-parts';
import InputError from '@/components/input-error';
import { TextField } from '@/components/platform/form-fields';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { VehicleCollection } from '@/types/catalog';

export function SummaryStep({
    picked,
    data,
    setData,
    errors,
    selected,
    prices,
    withPrices,
    withYear,
    collections,
    destination,
    angleLabel,
    photoCount,
}: {
    picked: Picked;
    data: WizardForm;
    setData: SetData;
    errors: Record<string, string>;
    selected: string[];
    prices: OfferPrices;
    withPrices: boolean;
    withYear: boolean;
    collections?: VehicleCollection[];
    destination: string;
    angleLabel: string;
    photoCount: number;
}) {
    const id = useId();
    const { series, library, trims } = picked;
    const years = seriesYears(series);
    const preview = previewPhoto(picked, data);
    const colors = library.colors.filter((color) =>
        data.colors.includes(color.public_id),
    );
    const chosenTrims = trims
        .map((trim) => ({
            trim,
            equipments: trim.equipments.filter((equipment) =>
                selected.includes(equipment.key),
            ),
        }))
        .filter((item) => item.equipments.length > 0);
    const showYear = withYear && years.length > 0;

    return (
        <StepShell
            title="Проверьте и добавьте"
            description={`Автомобиль будет добавлен: ${destination}.`}
        >
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                <div className="flex flex-col gap-5">
                    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                        <div className="relative flex aspect-[16/10] items-center justify-center bg-muted/60 p-4">
                            <img
                                src={preview.url}
                                alt=""
                                className="size-full object-contain"
                            />
                            <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                                {showYear && data.year !== '' && (
                                    <Badge className="gap-1">
                                        <CalendarDays aria-hidden="true" />
                                        {data.year}
                                    </Badge>
                                )}
                                <Badge variant="secondary">{angleLabel}</Badge>
                            </div>
                            {!preview.real && (
                                <Badge
                                    variant="outline"
                                    className="absolute right-3 bottom-3 bg-background/90"
                                >
                                    Образец фото
                                </Badge>
                            )}
                        </div>
                        <div className="flex flex-col gap-1 p-4">
                            <p className="font-semibold">{series.title}</p>
                            <p className="text-sm text-muted-foreground">
                                {[
                                    series.generation.name,
                                    series.name,
                                    series.generation.years,
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </p>
                        </div>
                    </div>

                    {showYear && (
                        <div className="grid gap-1.5">
                            <Label htmlFor={`${id}-year`}>Год выпуска</Label>
                            <Select
                                value={data.year}
                                onValueChange={(value) =>
                                    setData('year', value)
                                }
                            >
                                <SelectTrigger
                                    id={`${id}-year`}
                                    className="w-full sm:w-56"
                                    aria-invalid={Boolean(errors.year)}
                                >
                                    <SelectValue placeholder="Выберите год" />
                                </SelectTrigger>
                                <SelectContent>
                                    {years.map((year) => (
                                        <SelectItem
                                            key={year}
                                            value={String(year)}
                                        >
                                            {year}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">
                                Кузов выпускали{' '}
                                {series.generation.years ?? 'в разные годы'}.
                                Выберите год именно этого автомобиля.
                            </p>
                            <InputError message={errors.year} />
                        </div>
                    )}

                    <TextField
                        id={`${id}-name`}
                        label="Своё название"
                        hint="Необязательно. По умолчанию — название из каталога."
                        placeholder={series.title}
                        maxLength={120}
                        value={data.custom_name}
                        onChange={(event) =>
                            setData('custom_name', event.target.value)
                        }
                        error={errors.custom_name}
                    />

                    {collections && collections.length > 0 && (
                        <fieldset className="flex flex-col gap-2">
                            <legend className="mb-1 flex items-center gap-2 text-sm font-medium">
                                <FolderOpen
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Подборки
                            </legend>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {collections.map((collection) => {
                                    const checked = data.collections.includes(
                                        collection.public_id,
                                    );

                                    return (
                                        <label
                                            key={collection.public_id}
                                            className={cn(
                                                'flex cursor-pointer items-center gap-3 rounded-xl border bg-card p-2.5 shadow-xs transition-colors hover:bg-accent/40',
                                                checked &&
                                                    'border-primary bg-primary/5 ring-1 ring-primary',
                                            )}
                                        >
                                            <Checkbox
                                                checked={checked}
                                                aria-label={collection.name}
                                                onCheckedChange={(value) =>
                                                    setData(
                                                        'collections',
                                                        toggle(
                                                            data.collections,
                                                            collection.public_id,
                                                            value === true,
                                                        ),
                                                    )
                                                }
                                            />
                                            <span
                                                aria-hidden="true"
                                                className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-lg"
                                            >
                                                {collectionIcon(collection)}
                                            </span>
                                            <span className="flex min-w-0 flex-col">
                                                <span className="truncate text-sm font-medium">
                                                    {collection.name}
                                                </span>
                                                <span className="text-xs text-muted-foreground">
                                                    {collection.vehicles_count}{' '}
                                                    авто
                                                </span>
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                            <InputError message={errors.collections} />
                        </fieldset>
                    )}
                </div>

                <div className="flex flex-col gap-5 rounded-xl border bg-card p-4 text-sm shadow-xs">
                    <Block
                        id={`${id}-photos`}
                        title={`Фото: ${photoCount}`}
                        icon={<Palette className="size-4" aria-hidden="true" />}
                    >
                        {colors.length + data.custom_colors.length === 0 &&
                        data.gallery.length === 0 ? (
                            <p className="text-muted-foreground">
                                Без фото — их можно добавить позже на странице
                                автомобиля. Пока будет образец фото.
                            </p>
                        ) : (
                            <ul className="grid gap-1.5 sm:grid-cols-2">
                                {colors.map((color) => (
                                    <li
                                        key={color.public_id}
                                        className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5"
                                    >
                                        <Swatch hex={color.swatch_hex} />
                                        <span className="min-w-0 flex-1 truncate">
                                            {color.name}
                                        </span>
                                        <span className="font-mono text-xs text-muted-foreground">
                                            {colorCode(color.swatch_hex)}
                                        </span>
                                    </li>
                                ))}
                                {data.custom_colors.map((color) => (
                                    <li
                                        key={color.id}
                                        className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5"
                                    >
                                        <Swatch hex={color.hex} />
                                        <span className="min-w-0 flex-1 truncate">
                                            {color.name || 'Без названия'}
                                        </span>
                                        <Badge variant="outline">Свой</Badge>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {data.gallery.length > 0 && (
                            <p className="flex items-center gap-1.5 text-muted-foreground">
                                <Images className="size-4" aria-hidden="true" />
                                Галерея: {data.gallery.length}
                            </p>
                        )}
                    </Block>

                    <Block
                        id={`${id}-trims`}
                        title={`Комплектации: ${selected.length}`}
                        icon={
                            <ListChecks className="size-4" aria-hidden="true" />
                        }
                    >
                        {chosenTrims.length === 0 ? (
                            <p className="text-muted-foreground">
                                Не выбраны — можно добавить позже.
                            </p>
                        ) : (
                            <div className="flex flex-col gap-3">
                                {chosenTrims.map(({ trim, equipments }) => (
                                    <div
                                        key={trim.key}
                                        className="overflow-hidden rounded-lg border"
                                    >
                                        <p className="flex items-center justify-between gap-2 bg-muted/40 px-3 py-1.5 font-medium">
                                            <span className="truncate">
                                                {trim.label}
                                            </span>
                                            <Badge
                                                variant="secondary"
                                                className="tabular-nums"
                                            >
                                                {equipments.length}
                                            </Badge>
                                        </p>
                                        <ul className="divide-y">
                                            {equipments.map((equipment) => {
                                                const price =
                                                    prices[equipment.key];

                                                return (
                                                    <li
                                                        key={equipment.key}
                                                        className="flex justify-between gap-3 px-3 py-1.5"
                                                    >
                                                        <span className="truncate">
                                                            {equipment.name}
                                                        </span>
                                                        {withPrices && (
                                                            <span className="shrink-0 text-right">
                                                                {price?.price
                                                                    ? `${price.price} ₽`
                                                                    : 'Цена по запросу'}
                                                                {price?.rrp && (
                                                                    <span className="block text-xs text-muted-foreground line-through">
                                                                        {
                                                                            price.rrp
                                                                        }{' '}
                                                                        ₽
                                                                    </span>
                                                                )}
                                                            </span>
                                                        )}
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Block>
                    <InputError message={errors.series} />
                </div>
            </div>
        </StepShell>
    );
}
