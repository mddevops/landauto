import { useId } from 'react';
import { TrimsExplorer } from '@/components/catalog/trims-explorer';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type {
    CharacteristicSection,
    OptionSection,
    Trim,
} from '@/types/catalog';

export type OfferPrices = Record<string, { price: string; rrp: string }>;

/**
 * Pick trims of a Series with optional prices (with and without discount). Errors use the
 * server keys `offers.{position}.price|rrp`, where position follows `selected`. A modification
 * has its own «select all trims» checkbox.
 */
export function TrimOfferPicker({
    trims,
    options,
    characteristics,
    selected,
    onSelectedChange,
    prices,
    onPricesChange,
    withPrices,
    errors,
}: {
    trims: Trim[];
    options: OptionSection[];
    characteristics?: CharacteristicSection[];
    selected: string[];
    onSelectedChange: (value: string[]) => void;
    prices: OfferPrices;
    onPricesChange: (value: OfferPrices) => void;
    withPrices: boolean;
    errors: Record<string, string | undefined>;
}) {
    const id = useId();
    const all = trims.flatMap((trim) =>
        trim.equipments.map((equipment) => equipment.key),
    );
    const allSelected = all.length > 0 && selected.length === all.length;

    return (
        <div className="flex flex-col gap-4">
            {all.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/40 px-4 py-3">
                    <div className="flex items-center gap-2">
                        <Checkbox
                            id={`${id}-all`}
                            checked={
                                allSelected
                                    ? true
                                    : selected.length > 0
                                      ? 'indeterminate'
                                      : false
                            }
                            onCheckedChange={() =>
                                onSelectedChange(allSelected ? [] : all)
                            }
                        />
                        <Label htmlFor={`${id}-all`}>
                            Все модификации и комплектации
                        </Label>
                    </div>
                    <Badge variant="secondary" className="tabular-nums">
                        Выбрано {selected.length} из {all.length}
                    </Badge>
                </div>
            )}
            <InputError message={errors.offers} />
            <TrimsExplorer
                trims={trims}
                options={options}
                characteristics={characteristics}
                renderTrimLead={(trim) => {
                    const keys = trim.equipments.map(
                        (equipment) => equipment.key,
                    );
                    const picked = keys.filter((key) =>
                        selected.includes(key),
                    ).length;
                    const every = keys.length > 0 && picked === keys.length;

                    return (
                        <div className="flex items-center gap-2 pt-0.5">
                            <Checkbox
                                checked={
                                    every
                                        ? true
                                        : picked > 0
                                          ? 'indeterminate'
                                          : false
                                }
                                aria-label={`Выбрать все комплектации: ${trim.label}`}
                                onCheckedChange={() =>
                                    onSelectedChange(
                                        every
                                            ? selected.filter(
                                                  (key) => !keys.includes(key),
                                              )
                                            : [
                                                  ...new Set([
                                                      ...selected,
                                                      ...keys,
                                                  ]),
                                              ],
                                    )
                                }
                            />
                            <Badge variant="outline" className="tabular-nums">
                                {picked}/{keys.length}
                            </Badge>
                        </div>
                    );
                }}
                renderEquipmentLead={(equipment) => (
                    <Checkbox
                        checked={selected.includes(equipment.key)}
                        aria-label={`Выбрать комплектацию ${equipment.name}`}
                        onCheckedChange={(on) =>
                            onSelectedChange(
                                on === true
                                    ? [...selected, equipment.key]
                                    : selected.filter(
                                          (key) => key !== equipment.key,
                                      ),
                            )
                        }
                    />
                )}
                renderEquipment={(equipment) => (
                    <OfferInputs
                        equipmentKey={equipment.key}
                        name={equipment.name}
                        selected={selected}
                        prices={prices}
                        onPricesChange={onPricesChange}
                        withPrices={withPrices}
                        errors={errors}
                    />
                )}
            />
        </div>
    );
}

export function offerPayload(
    selected: string[],
    prices: OfferPrices,
    withPrices: boolean,
): { equipment: string; price: string; rrp: string }[] {
    return selected.map((equipment) => ({
        equipment,
        price: withPrices ? (prices[equipment]?.price ?? '') : '',
        rrp: withPrices ? (prices[equipment]?.rrp ?? '') : '',
    }));
}

function OfferInputs({
    equipmentKey,
    name,
    selected,
    prices,
    onPricesChange,
    withPrices,
    errors,
}: {
    equipmentKey: string;
    name: string;
    selected: string[];
    prices: OfferPrices;
    onPricesChange: (value: OfferPrices) => void;
    withPrices: boolean;
    errors: Record<string, string | undefined>;
}) {
    const index = selected.indexOf(equipmentKey);
    const checked = index !== -1;
    const value = prices[equipmentKey] ?? { price: '', rrp: '' };
    const priceError = checked ? errors[`offers.${index}.price`] : undefined;
    const rrpError = checked ? errors[`offers.${index}.rrp`] : undefined;
    const setPrice = (field: 'price' | 'rrp', next: string) =>
        onPricesChange({
            ...prices,
            [equipmentKey]: { ...value, [field]: next },
        });

    if (!checked || !withPrices) {
        return null;
    }

    return (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="grid gap-1">
                <Input
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Цена со скидкой, ₽"
                    aria-label={`Цена со скидкой: ${name}`}
                    aria-invalid={Boolean(priceError)}
                    value={value.price}
                    onChange={(event) => setPrice('price', event.target.value)}
                    className="h-8 sm:w-40"
                />
                <InputError message={priceError} />
            </div>
            <div className="grid gap-1">
                <Input
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Без скидки, ₽"
                    aria-label={`Цена без скидки: ${name}`}
                    aria-invalid={Boolean(rrpError)}
                    value={value.rrp}
                    onChange={(event) => setPrice('rrp', event.target.value)}
                    className="h-8 sm:w-36"
                />
                <InputError message={rrpError} />
            </div>
        </div>
    );
}
