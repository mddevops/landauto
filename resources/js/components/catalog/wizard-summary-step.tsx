import { CalendarDays, FolderOpen, Images, ListChecks } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { collectionIcon } from '@/components/catalog/collections-panel';
import { Swatch } from '@/components/catalog/photo-parts';
import type { OfferPrices } from '@/components/catalog/trim-offer-picker';
import {
    colorShotUrl,
    computeRrp,
    customColorKey,
    resolvePreviewColor,
    seriesYears,
    toggle,
} from '@/components/catalog/wizard-form';
import type {
    CustomColor,
    Picked,
    SetData,
    WizardForm,
} from '@/components/catalog/wizard-form';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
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

function useObjectUrl(file: File | null): string | null {
    const url = useMemo(
        () => (file ? URL.createObjectURL(file) : null),
        [file],
    );

    useEffect(
        () => () => {
            if (url) {
                URL.revokeObjectURL(url);
            }
        },
        [url],
    );

    return url;
}

export function SummaryStep({
    picked,
    data,
    setData,
    customColors,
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
    customColors: CustomColor[];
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
    const showYear = withYear && years.length > 0;
    const colors = library.colors.filter((color) =>
        data.colors.includes(color.public_id),
    );
    const [activeColorId, setActiveColorId] = useState<string | null>(() => {
        const firstLibrary = colors.find((color) =>
            colorShotUrl(color, data.primary_angle),
        );

        if (firstLibrary) {
            return firstLibrary.public_id;
        }

        const firstCustom = customColors.find((color) => color.photo);

        return firstCustom ? customColorKey(firstCustom.id) : null;
    });
    const resolved = useMemo(
        () => resolvePreviewColor(picked, data, activeColorId, customColors),
        [picked, data, activeColorId, customColors],
    );
    const customFile = resolved.kind === 'custom' ? resolved.file : null;
    const customUrl = useObjectUrl(customFile);
    const preview =
        resolved.kind === 'custom'
            ? {
                  url: customUrl ?? '',
                  real: Boolean(customUrl),
                  colorId: resolved.colorId,
              }
            : {
                  url: resolved.url,
                  real: resolved.kind === 'library',
                  colorId: resolved.colorId,
              };
    const chosenTrims = trims
        .map((trim) => ({
            trim,
            equipments: trim.equipments.filter((equipment) =>
                selected.includes(equipment.key),
            ),
        }))
        .filter((item) => item.equipments.length > 0);
    const displayName =
        data.custom_name.trim() !== '' ? data.custom_name.trim() : series.title;

    return (
        <div className="mx-auto grid w-full max-w-5xl gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            <article className="overflow-hidden rounded-2xl border bg-card shadow-xs">
                <div className="relative flex aspect-[16/10] items-center justify-center bg-muted/50 p-4">
                    {preview.url !== '' && (
                        <img
                            src={preview.url}
                            alt=""
                            className={cn(
                                'size-full object-contain',
                                !preview.real && 'brightness-[0.8]',
                            )}
                        />
                    )}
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
                            Нет фото
                        </Badge>
                    )}
                </div>

                {(colors.length > 0 || customColors.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
                        <span className="mr-1 text-xs text-muted-foreground">
                            Цвета
                        </span>
                        {colors.map((color) => {
                            const shot = colorShotUrl(
                                color,
                                data.primary_angle,
                            );
                            const active = activeColorId === color.public_id;

                            return (
                                <button
                                    key={color.public_id}
                                    type="button"
                                    title={color.name}
                                    aria-label={color.name}
                                    aria-pressed={active}
                                    disabled={!shot}
                                    onClick={() =>
                                        setActiveColorId(color.public_id)
                                    }
                                    className={cn(
                                        'size-7 rounded-full border-2 shadow-xs transition-transform outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                        active
                                            ? 'scale-110 border-primary'
                                            : 'border-background',
                                        !shot && 'opacity-40',
                                    )}
                                    style={{
                                        backgroundColor:
                                            color.swatch_hex ?? '#9ca3af',
                                    }}
                                />
                            );
                        })}
                        {customColors.map((color) => {
                            const key = customColorKey(color.id);
                            const active = activeColorId === key;
                            const hasPhoto = Boolean(color.photo);

                            return (
                                <button
                                    key={color.id}
                                    type="button"
                                    title={color.name || 'Свой цвет'}
                                    aria-label={color.name || 'Свой цвет'}
                                    aria-pressed={active}
                                    disabled={!hasPhoto}
                                    onClick={() => setActiveColorId(key)}
                                    className={cn(
                                        'size-7 rounded-full border-2 border-dashed shadow-xs transition-transform outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                        active
                                            ? 'scale-110 border-primary'
                                            : 'border-muted-foreground/40',
                                        !hasPhoto && 'opacity-40',
                                    )}
                                    style={{
                                        backgroundColor: color.hex || '#9ca3af',
                                    }}
                                />
                            );
                        })}
                    </div>
                )}

                <div className="flex flex-col gap-3 p-4">
                    <div>
                        <p className="text-lg font-semibold tracking-tight">
                            {displayName}
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {[
                                series.mark.name,
                                series.model.name,
                                series.generation.name,
                                series.name,
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Будет добавлен: {destination}
                        </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="grid gap-1.5 sm:col-span-2">
                            <Label htmlFor={`${id}-name`}>
                                Название на сайте
                            </Label>
                            <Input
                                id={`${id}-name`}
                                maxLength={120}
                                placeholder={series.title}
                                value={data.custom_name}
                                aria-invalid={Boolean(errors.custom_name)}
                                onChange={(event) =>
                                    setData('custom_name', event.target.value)
                                }
                            />
                            <InputError message={errors.custom_name} />
                        </div>

                        {showYear && (
                            <div className="grid gap-1.5">
                                <Label htmlFor={`${id}-year`}>
                                    Год выпуска
                                </Label>
                                <Select
                                    value={data.year}
                                    onValueChange={(value) =>
                                        setData('year', value)
                                    }
                                >
                                    <SelectTrigger
                                        id={`${id}-year`}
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
                                <InputError message={errors.year} />
                            </div>
                        )}
                    </div>

                    {collections && collections.length > 0 && (
                        <fieldset className="grid gap-2">
                            <legend className="flex items-center gap-2 text-sm font-medium">
                                <FolderOpen
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Подборки
                            </legend>
                            <p className="text-xs text-muted-foreground">
                                Необязательно. Автомобиль можно добавить в
                                несколько подборок.
                            </p>
                            <div className="flex flex-col gap-1.5">
                                {collections.map((collection) => {
                                    const checked = data.collections.includes(
                                        collection.public_id,
                                    );

                                    return (
                                        <label
                                            key={collection.public_id}
                                            className={cn(
                                                'flex cursor-pointer items-center gap-3 rounded-lg border px-2.5 py-2 transition-colors hover:bg-accent/40',
                                                checked &&
                                                    'border-primary bg-primary/5',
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
                                                className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-base"
                                            >
                                                {collectionIcon(collection)}
                                            </span>
                                            <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                                {collection.name}
                                            </span>
                                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                                {collection.vehicles_count}
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                            <InputError message={errors.collections} />
                        </fieldset>
                    )}
                </div>
            </article>

            <aside className="flex flex-col gap-4">
                <section className="rounded-2xl border bg-card p-4 shadow-xs">
                    <h3 className="mb-3 flex items-center gap-2 text-sm font-medium">
                        <Images className="size-4" aria-hidden="true" />
                        Фото: {photoCount}
                    </h3>
                    {colors.length + customColors.length === 0 &&
                    data.gallery.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Без фото — можно добавить позже. Пока будет образец.
                        </p>
                    ) : (
                        <ul className="flex flex-col gap-1.5">
                            {colors.map((color) => (
                                <li
                                    key={color.public_id}
                                    className="flex items-center gap-2 text-sm"
                                >
                                    <Swatch
                                        hex={color.swatch_hex}
                                        className="size-3.5"
                                    />
                                    <span className="min-w-0 flex-1 truncate">
                                        {color.name}
                                    </span>
                                    {!colorShotUrl(
                                        color,
                                        data.primary_angle,
                                    ) && (
                                        <Badge variant="outline">
                                            Нет фото
                                        </Badge>
                                    )}
                                </li>
                            ))}
                            {customColors.map((color) => (
                                <li
                                    key={color.id}
                                    className="flex items-center gap-2 text-sm"
                                >
                                    <Swatch
                                        hex={color.hex}
                                        className="size-3.5"
                                    />
                                    <span className="min-w-0 flex-1 truncate">
                                        {color.name || 'Без названия'}
                                    </span>
                                    <Badge variant="outline">Свой</Badge>
                                </li>
                            ))}
                            {data.gallery.length > 0 && (
                                <li className="text-sm text-muted-foreground">
                                    Галерея: {data.gallery.length}
                                </li>
                            )}
                        </ul>
                    )}
                </section>

                <section className="rounded-2xl border bg-card p-4 shadow-xs">
                    <h3 className="mb-3 flex items-center gap-2 text-sm font-medium">
                        <ListChecks className="size-4" aria-hidden="true" />
                        Комплектации: {selected.length}
                    </h3>
                    {chosenTrims.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Не выбраны — можно добавить позже.
                        </p>
                    ) : (
                        <div className="flex flex-col gap-2.5">
                            {chosenTrims.map(({ trim, equipments }) => (
                                <div
                                    key={trim.key}
                                    className="overflow-hidden rounded-lg border"
                                >
                                    <p className="flex items-center justify-between gap-2 bg-muted/40 px-2.5 py-1.5 text-sm font-medium">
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
                                            const price = prices[equipment.key];
                                            const rrp = price
                                                ? computeRrp(
                                                      price.price,
                                                      price.trade_in,
                                                      price.direct_benefit,
                                                  )
                                                : '';

                                            return (
                                                <li
                                                    key={equipment.key}
                                                    className="flex justify-between gap-3 px-2.5 py-1.5 text-sm"
                                                >
                                                    <span className="truncate">
                                                        {equipment.name}
                                                    </span>
                                                    {withPrices && (
                                                        <span className="shrink-0 text-right text-xs">
                                                            {price?.price
                                                                ? `${price.price} ₽`
                                                                : 'По запросу'}
                                                            {rrp && (
                                                                <span className="block text-muted-foreground">
                                                                    РРЦ {rrp} ₽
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
                    <InputError message={errors.series} />
                </section>
            </aside>
        </div>
    );
}
