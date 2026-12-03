import { useEffect, useState, type ReactNode } from 'react';
import {
    AVAILABILITY_OPTIONS,
    EMPTY_FILTERS,
    facetValues,
    listingFiltersActive,
    markModelFacets,
    parseListingFilters,
    STEERING_OPTIONS,
    writeListingFilters,
    type ListingFilterState,
    type ListingVehicle,
} from '@/blocks/listing-filters';
import { STOCK_COLORS } from '@/components/stock/stock-colors';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type Props = {
    vehicles: ListingVehicle[];
    kind: string;
    filters: ListingFilterState;
    onChange: (next: ListingFilterState) => void;
};

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="flex flex-col gap-1.5 text-sm text-neutral-700">
            <span className="font-medium text-neutral-900">{label}</span>
            {children}
        </label>
    );
}

function Range({
    min,
    max,
    minValue,
    maxValue,
    onMin,
    onMax,
    suffix,
}: {
    min?: number;
    max?: number;
    minValue: number | null;
    maxValue: number | null;
    onMin: (value: number | null) => void;
    onMax: (value: number | null) => void;
    suffix?: string;
}) {
    const parse = (raw: string): number | null => {
        if (raw === '') {
            return null;
        }

        const value = Number(raw.replace(',', '.'));

        return Number.isFinite(value) && value >= 0 ? value : null;
    };

    return (
        <div className="flex items-center gap-2">
            <Input
                type="number"
                inputMode="decimal"
                min={min}
                max={max}
                placeholder="от"
                value={minValue ?? ''}
                onChange={(event) => onMin(parse(event.target.value))}
                className="bg-white"
            />
            <span className="text-neutral-400">—</span>
            <Input
                type="number"
                inputMode="decimal"
                min={min}
                max={max}
                placeholder="до"
                value={maxValue ?? ''}
                onChange={(event) => onMax(parse(event.target.value))}
                className="bg-white"
            />
            {suffix ? (
                <span className="shrink-0 text-xs text-neutral-500">
                    {suffix}
                </span>
            ) : null}
        </div>
    );
}

function SelectField({
    value,
    options,
    onChange,
    placeholder = 'Любое',
}: {
    value: string | null;
    options: { value: string; label: string }[];
    onChange: (value: string | null) => void;
    placeholder?: string;
}) {
    return (
        <select
            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            value={value ?? ''}
            onChange={(event) =>
                onChange(event.target.value === '' ? null : event.target.value)
            }
        >
            <option value="">{placeholder}</option>
            {options.map((option) => (
                <option key={option.value} value={option.value}>
                    {option.label}
                </option>
            ))}
        </select>
    );
}

export function useListingFilterState(): [
    ListingFilterState,
    (next: ListingFilterState) => void,
] {
    const [filters, setFilters] = useState<ListingFilterState>(EMPTY_FILTERS);

    useEffect(() => {
        setFilters(parseListingFilters());
    }, []);

    const update = (next: ListingFilterState) => {
        setFilters(next);
        writeListingFilters(next);
    };

    return [filters, update];
}

export function VehicleListingFilters({
    vehicles,
    kind,
    filters,
    onChange,
}: Props) {
    const [open, setOpen] = useState(() => listingFiltersActive(filters));
    const stock = kind === 'used' || kind === 'specials';
    const used = kind === 'used';
    const { marks, models } = markModelFacets(vehicles);
    const modelOptions = models.filter(
        (entry) => filters.mark === null || entry.mark === filters.mark,
    );
    const countries = facetValues(vehicles, 'country');
    const bodies = facetValues(vehicles, 'bodies');
    const transmissions = facetValues(vehicles, 'transmissions');
    const drives = facetValues(vehicles, 'drives');
    const engines = facetValues(vehicles, 'engines');
    const seats = facetValues(vehicles, 'seats');
    const colors = facetValues(vehicles, 'color_ids');
    const active = listingFiltersActive(filters);

    const patch = (partial: Partial<ListingFilterState>) => {
        onChange({ ...filters, ...partial });
    };

    return (
        <Collapsible open={open} onOpenChange={setOpen} className="w-full">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <CollapsibleTrigger asChild>
                    <Button type="button" variant="outline" size="sm">
                        {open ? 'Скрыть фильтры' : 'Фильтры'}
                        {active ? (
                            <span className="ml-2 rounded-full bg-(--lf-primary) px-1.5 text-[10px] font-semibold text-white">
                                •
                            </span>
                        ) : null}
                    </Button>
                </CollapsibleTrigger>
                {active ? (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onChange({ ...EMPTY_FILTERS })}
                    >
                        Сбросить
                    </Button>
                ) : null}
            </div>
            <CollapsibleContent className="mt-4">
                <div className="grid gap-4 rounded-(--lf-radius) border border-neutral-200 bg-neutral-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
                    {marks.length > 0 ? (
                        <Field label="Марка">
                            <SelectField
                                value={filters.mark}
                                options={marks}
                                onChange={(mark) => {
                                    const nextModel =
                                        mark !== null &&
                                        filters.model !== null &&
                                        models.some(
                                            (entry) =>
                                                entry.mark === mark &&
                                                entry.value === filters.model,
                                        )
                                            ? filters.model
                                            : null;
                                    patch({ mark, model: nextModel });
                                }}
                            />
                        </Field>
                    ) : null}

                    {modelOptions.length > 0 ? (
                        <Field label="Модель">
                            <SelectField
                                value={filters.model}
                                options={modelOptions.map((entry) => ({
                                    value: entry.value,
                                    label: entry.label,
                                }))}
                                onChange={(model) => patch({ model })}
                            />
                        </Field>
                    ) : null}

                    {countries.length > 0 ? (
                        <Field label="Страна">
                            <SelectField
                                value={filters.country}
                                options={countries.map((value) => ({
                                    value,
                                    label: value,
                                }))}
                                onChange={(country) => patch({ country })}
                            />
                        </Field>
                    ) : null}

                    <Field label="Цена, ₽">
                        <Range
                            minValue={filters.price_min}
                            maxValue={filters.price_max}
                            onMin={(price_min) =>
                                patch({
                                    price_min:
                                        price_min === null
                                            ? null
                                            : Math.trunc(price_min),
                                })
                            }
                            onMax={(price_max) =>
                                patch({
                                    price_max:
                                        price_max === null
                                            ? null
                                            : Math.trunc(price_max),
                                })
                            }
                        />
                    </Field>

                    <Field label="Год">
                        <Range
                            minValue={filters.year_min}
                            maxValue={filters.year_max}
                            onMin={(year_min) =>
                                patch({
                                    year_min:
                                        year_min === null
                                            ? null
                                            : Math.trunc(year_min),
                                })
                            }
                            onMax={(year_max) =>
                                patch({
                                    year_max:
                                        year_max === null
                                            ? null
                                            : Math.trunc(year_max),
                                })
                            }
                        />
                    </Field>

                    <fieldset className="flex flex-col gap-2 sm:col-span-2 lg:col-span-1">
                        <Legend>Наличие</Legend>
                        <div className="flex flex-wrap gap-3">
                            {AVAILABILITY_OPTIONS.map((option) => {
                                const checked = filters.availability.includes(
                                    option.value,
                                );

                                return (
                                    <Label
                                        key={option.value}
                                        className="flex items-center gap-2 font-normal"
                                    >
                                        <input
                                            type="checkbox"
                                            className="size-4 rounded border-neutral-300"
                                            checked={checked}
                                            onChange={() => {
                                                patch({
                                                    availability: checked
                                                        ? filters.availability.filter(
                                                              (value) =>
                                                                  value !==
                                                                  option.value,
                                                          )
                                                        : [
                                                              ...filters.availability,
                                                              option.value,
                                                          ],
                                                });
                                            }}
                                        />
                                        {option.label}
                                    </Label>
                                );
                            })}
                        </div>
                    </fieldset>

                    {bodies.length > 0 ? (
                        <Field label="Кузов">
                            <SelectField
                                value={filters.body}
                                options={bodies.map((value) => ({
                                    value,
                                    label: value,
                                }))}
                                onChange={(body) => patch({ body })}
                            />
                        </Field>
                    ) : null}

                    {transmissions.length > 0 ? (
                        <Field label="КПП">
                            <SelectField
                                value={filters.transmission}
                                options={transmissions.map((value) => ({
                                    value,
                                    label: value,
                                }))}
                                onChange={(transmission) =>
                                    patch({ transmission })
                                }
                            />
                        </Field>
                    ) : null}

                    {drives.length > 0 ? (
                        <Field label="Привод">
                            <SelectField
                                value={filters.drive}
                                options={drives.map((value) => ({
                                    value,
                                    label: value,
                                }))}
                                onChange={(drive) => patch({ drive })}
                            />
                        </Field>
                    ) : null}

                    {engines.length > 0 ? (
                        <Field label="Двигатель">
                            <SelectField
                                value={filters.engine}
                                options={engines.map((value) => ({
                                    value,
                                    label:
                                        value.charAt(0).toUpperCase() +
                                        value.slice(1),
                                }))}
                                onChange={(engine) => patch({ engine })}
                            />
                        </Field>
                    ) : null}

                    <Field label="Объём, л">
                        <Range
                            minValue={filters.volume_min}
                            maxValue={filters.volume_max}
                            onMin={(volume_min) => patch({ volume_min })}
                            onMax={(volume_max) => patch({ volume_max })}
                        />
                    </Field>

                    <Field label="Мощность, л.с.">
                        <Range
                            minValue={filters.power_min}
                            maxValue={filters.power_max}
                            onMin={(power_min) =>
                                patch({
                                    power_min:
                                        power_min === null
                                            ? null
                                            : Math.trunc(power_min),
                                })
                            }
                            onMax={(power_max) =>
                                patch({
                                    power_max:
                                        power_max === null
                                            ? null
                                            : Math.trunc(power_max),
                                })
                            }
                        />
                    </Field>

                    <Field label="Разгон 0–100, с">
                        <Range
                            minValue={filters.accel_min}
                            maxValue={filters.accel_max}
                            onMin={(accel_min) => patch({ accel_min })}
                            onMax={(accel_max) => patch({ accel_max })}
                        />
                    </Field>

                    <Field label="Расход до, л/100 км">
                        <Input
                            type="number"
                            inputMode="decimal"
                            placeholder="до"
                            className="bg-white"
                            value={filters.consumption_max ?? ''}
                            onChange={(event) => {
                                const raw = event.target.value;
                                const value =
                                    raw === ''
                                        ? null
                                        : Number(raw.replace(',', '.'));
                                patch({
                                    consumption_max:
                                        value !== null &&
                                        Number.isFinite(value) &&
                                        value >= 0
                                            ? value
                                            : null,
                                });
                            }}
                        />
                    </Field>

                    {seats.length > 0 ? (
                        <Field label="Мест">
                            <SelectField
                                value={
                                    filters.seats === null
                                        ? null
                                        : String(filters.seats)
                                }
                                options={seats.map((value) => ({
                                    value,
                                    label: value,
                                }))}
                                onChange={(value) =>
                                    patch({
                                        seats:
                                            value === null
                                                ? null
                                                : Number(value),
                                    })
                                }
                            />
                        </Field>
                    ) : null}

                    <Field label="Клиренс от, мм">
                        <Input
                            type="number"
                            inputMode="numeric"
                            className="bg-white"
                            value={filters.clearance_min ?? ''}
                            onChange={(event) => {
                                const value = Number(event.target.value);
                                patch({
                                    clearance_min:
                                        event.target.value === '' ||
                                        !Number.isFinite(value)
                                            ? null
                                            : Math.trunc(value),
                                });
                            }}
                        />
                    </Field>

                    <Field label="Багажник от, л">
                        <Input
                            type="number"
                            inputMode="numeric"
                            className="bg-white"
                            value={filters.trunk_min ?? ''}
                            onChange={(event) => {
                                const value = Number(event.target.value);
                                patch({
                                    trunk_min:
                                        event.target.value === '' ||
                                        !Number.isFinite(value)
                                            ? null
                                            : Math.trunc(value),
                                });
                            }}
                        />
                    </Field>

                    {colors.length > 0 ? (
                        <fieldset className="flex flex-col gap-2 sm:col-span-2 lg:col-span-3">
                            <Legend>Цвет</Legend>
                            <div className="flex flex-wrap gap-2">
                                {STOCK_COLORS.filter((color) =>
                                    colors.includes(color.id),
                                ).map((color) => {
                                    const checked = filters.color.includes(
                                        color.id,
                                    );

                                    return (
                                        <button
                                            key={color.id}
                                            type="button"
                                            title={color.name}
                                            aria-pressed={checked}
                                            aria-label={color.name}
                                            onClick={() =>
                                                patch({
                                                    color: checked
                                                        ? filters.color.filter(
                                                              (value) =>
                                                                  value !==
                                                                  color.id,
                                                          )
                                                        : [
                                                              ...filters.color,
                                                              color.id,
                                                          ],
                                                })
                                            }
                                            className={cn(
                                                'size-8 rounded-full border border-neutral-300 shadow-xs transition-colors',
                                                checked &&
                                                    'ring-2 ring-(--lf-primary) ring-offset-2',
                                            )}
                                            style={{
                                                background:
                                                    color.gradient ?? color.hex,
                                            }}
                                        />
                                    );
                                })}
                            </div>
                        </fieldset>
                    ) : null}

                    {stock ? (
                        <Field label="Руль">
                            <SelectField
                                value={filters.steering}
                                options={STEERING_OPTIONS.map((option) => ({
                                    value: option.value,
                                    label: option.label,
                                }))}
                                onChange={(steering) => patch({ steering })}
                            />
                        </Field>
                    ) : null}

                    {used ? (
                        <>
                            <Field label="Пробег, км">
                                <Range
                                    minValue={filters.mileage_min}
                                    maxValue={filters.mileage_max}
                                    onMin={(mileage_min) =>
                                        patch({
                                            mileage_min:
                                                mileage_min === null
                                                    ? null
                                                    : Math.trunc(mileage_min),
                                        })
                                    }
                                    onMax={(mileage_max) =>
                                        patch({
                                            mileage_max:
                                                mileage_max === null
                                                    ? null
                                                    : Math.trunc(mileage_max),
                                        })
                                    }
                                />
                            </Field>
                            <Field label="Владельцев">
                                <Input
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    className="bg-white"
                                    value={filters.owners ?? ''}
                                    onChange={(event) => {
                                        const value = Number(
                                            event.target.value,
                                        );
                                        patch({
                                            owners:
                                                event.target.value === '' ||
                                                !Number.isFinite(value)
                                                    ? null
                                                    : Math.trunc(value),
                                        });
                                    }}
                                />
                            </Field>
                        </>
                    ) : null}
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
}

function Legend({ children }: { children: string }) {
    return (
        <legend className="text-sm font-medium text-neutral-900">
            {children}
        </legend>
    );
}
