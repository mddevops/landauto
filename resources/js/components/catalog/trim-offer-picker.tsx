import { useId } from 'react';
import { TrimsExplorer } from '@/components/catalog/trims-explorer';
import { computeRrp } from '@/components/catalog/wizard-form';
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

export type OfferPriceFields = {
    price: string;
    trade_in: string;
    direct_benefit: string;
};

export type OfferPrices = Record<string, OfferPriceFields>;

const emptyPrices = (): OfferPriceFields => ({
    price: '',
    trade_in: '',
    direct_benefit: '',
});

/**
 * Pick trims of a Series with optional prices. Errors use the server keys
 * `offers.{position}.price|trade_in|direct_benefit|rrp`, where position follows `selected`.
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
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/40 px-3 py-2.5">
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
                        <Label htmlFor={`${id}-all`} className="text-sm">
                            Все комплектации
                        </Label>
                    </div>
                    <Badge variant="secondary" className="tabular-nums">
                        {selected.length} / {all.length}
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
): {
    equipment: string;
    price: string;
    trade_in: string;
    direct_benefit: string;
    rrp: string;
}[] {
    return selected.map((equipment) => {
        const value = prices[equipment] ?? emptyPrices();
        const rrp = withPrices
            ? computeRrp(value.price, value.trade_in, value.direct_benefit)
            : '';

        return {
            equipment,
            price: withPrices ? value.price : '',
            trade_in: withPrices ? value.trade_in : '',
            direct_benefit: withPrices ? value.direct_benefit : '',
            rrp,
        };
    });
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
    const value = prices[equipmentKey] ?? emptyPrices();
    const rrp = computeRrp(value.price, value.trade_in, value.direct_benefit);
    const fieldError = (field: string) =>
        checked ? errors[`offers.${index}.${field}`] : undefined;

    const setField = (field: keyof OfferPriceFields, next: string) =>
        onPricesChange({
            ...prices,
            [equipmentKey]: { ...value, [field]: next },
        });

    if (!checked || !withPrices) {
        return null;
    }

    return (
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <PriceField
                label="Цена продажи"
                hint="Максимальная цена перепродажи с учетом всех выгод"
                ariaLabel={`Цена продажи: ${name}`}
                value={value.price}
                error={fieldError('price')}
                onChange={(next) => setField('price', next)}
            />
            <PriceField
                label="Трейд-ин"
                hint="Выгода при сдаче автомобиля в трейд-ин"
                ariaLabel={`Трейд-ин: ${name}`}
                value={value.trade_in}
                error={fieldError('trade_in')}
                onChange={(next) => setField('trade_in', next)}
            />
            <PriceField
                label="Прямая выгода"
                hint="Доп. скидки, покупка в кредит"
                ariaLabel={`Прямая выгода: ${name}`}
                value={value.direct_benefit}
                error={fieldError('direct_benefit')}
                onChange={(next) => setField('direct_benefit', next)}
            />
            <div className="grid gap-1">
                <Label className="text-xs text-muted-foreground">РРЦ</Label>
                <Input
                    readOnly
                    tabIndex={-1}
                    value={rrp}
                    placeholder="Автоматически"
                    aria-label={`РРЦ: ${name}`}
                    className="h-8 bg-muted/50"
                />
                <p className="text-[10px] leading-snug text-muted-foreground">
                    Цена + трейд-ин + прямая выгода
                </p>
                <InputError message={fieldError('rrp')} />
            </div>
        </div>
    );
}

function PriceField({
    label,
    hint,
    ariaLabel,
    value,
    error,
    onChange,
}: {
    label: string;
    hint: string;
    ariaLabel: string;
    value: string;
    error?: string;
    onChange: (value: string) => void;
}) {
    return (
        <div className="grid gap-1">
            <Label className="text-xs text-muted-foreground">{label}</Label>
            <Input
                inputMode="numeric"
                autoComplete="off"
                placeholder="₽"
                aria-label={ariaLabel}
                aria-invalid={Boolean(error)}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className="h-8"
            />
            <p className="text-[10px] leading-snug text-muted-foreground">
                {hint}
            </p>
            <InputError message={error} />
        </div>
    );
}
