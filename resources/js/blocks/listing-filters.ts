import type { CatalogVehicle, VehicleFilterFacts } from '@/blocks/catalog';
import { STOCK_COLORS } from '@/components/stock/stock-colors';

export type { VehicleFilterFacts };

export type ListingVehicle = CatalogVehicle;

export type ListingFilterState = {
    /** Mark URL segment (`vehicle.mark.segment`). */
    mark: string | null;
    /** Model URL segment (`vehicle.model.segment`). */
    model: string | null;
    country: string | null;
    price_min: number | null;
    price_max: number | null;
    availability: string[];
    body: string | null;
    transmission: string | null;
    drive: string | null;
    engine: string | null;
    volume_min: number | null;
    volume_max: number | null;
    power_min: number | null;
    power_max: number | null;
    accel_min: number | null;
    accel_max: number | null;
    consumption_max: number | null;
    seats: number | null;
    clearance_min: number | null;
    trunk_min: number | null;
    color: string[];
    year_min: number | null;
    year_max: number | null;
    steering: string | null;
    mileage_min: number | null;
    mileage_max: number | null;
    owners: number | null;
};

export const EMPTY_FILTERS: ListingFilterState = {
    mark: null,
    model: null,
    country: null,
    price_min: null,
    price_max: null,
    availability: [],
    body: null,
    transmission: null,
    drive: null,
    engine: null,
    volume_min: null,
    volume_max: null,
    power_min: null,
    power_max: null,
    accel_min: null,
    accel_max: null,
    consumption_max: null,
    seats: null,
    clearance_min: null,
    trunk_min: null,
    color: [],
    year_min: null,
    year_max: null,
    steering: null,
    mileage_min: null,
    mileage_max: null,
    owners: null,
};

export const AVAILABILITY_OPTIONS = [
    { value: 'in_stock', label: 'В наличии' },
    { value: 'in_transit', label: 'В пути' },
    { value: 'on_order', label: 'Под заказ' },
] as const;

export const STEERING_OPTIONS = [
    { value: 'left', label: 'Левый руль' },
    { value: 'right', label: 'Правый руль' },
] as const;

const PALETTE_IDS = new Set(STOCK_COLORS.map((color) => color.id));

const INT_KEYS = [
    'price_min',
    'price_max',
    'volume_min',
    'volume_max',
    'power_min',
    'power_max',
    'accel_min',
    'accel_max',
    'consumption_max',
    'seats',
    'clearance_min',
    'trunk_min',
    'year_min',
    'year_max',
    'mileage_min',
    'mileage_max',
    'owners',
] as const;

const STRING_KEYS = [
    'mark',
    'model',
    'country',
    'body',
    'transmission',
    'drive',
    'engine',
    'steering',
] as const;

function parseIntParam(raw: string | null): number | null {
    if (raw === null || raw === '') {
        return null;
    }

    const value = Number(raw);

    return Number.isFinite(value) && value >= 0 ? Math.trunc(value) : null;
}

function parseFloatParam(raw: string | null): number | null {
    if (raw === null || raw === '') {
        return null;
    }

    const value = Number(String(raw).replace(',', '.'));

    return Number.isFinite(value) && value >= 0 ? value : null;
}

/** Read filter state from the current URL; invalid values are ignored. */
export function parseListingFilters(
    search: string = typeof window !== 'undefined'
        ? window.location.search
        : '',
): ListingFilterState {
    const params = new URLSearchParams(search);
    const next: ListingFilterState = { ...EMPTY_FILTERS };

    for (const key of STRING_KEYS) {
        const value = params.get(key);
        next[key] = value !== null && value !== '' ? value : null;
    }

    if (
        next.steering !== null &&
        next.steering !== 'left' &&
        next.steering !== 'right'
    ) {
        next.steering = null;
    }

    next.price_min = parseIntParam(params.get('price_min'));
    next.price_max = parseIntParam(params.get('price_max'));
    next.power_min = parseIntParam(params.get('power_min'));
    next.power_max = parseIntParam(params.get('power_max'));
    next.seats = parseIntParam(params.get('seats'));
    next.clearance_min = parseIntParam(params.get('clearance_min'));
    next.trunk_min = parseIntParam(params.get('trunk_min'));
    next.year_min = parseIntParam(params.get('year_min'));
    next.year_max = parseIntParam(params.get('year_max'));
    next.mileage_min = parseIntParam(params.get('mileage_min'));
    next.mileage_max = parseIntParam(params.get('mileage_max'));
    next.owners = parseIntParam(params.get('owners'));
    next.volume_min = parseFloatParam(params.get('volume_min'));
    next.volume_max = parseFloatParam(params.get('volume_max'));
    next.accel_min = parseFloatParam(params.get('accel_min'));
    next.accel_max = parseFloatParam(params.get('accel_max'));
    next.consumption_max = parseFloatParam(params.get('consumption_max'));

    next.availability = params
        .getAll('availability')
        .flatMap((value) => value.split(','))
        .map((value) => value.trim())
        .filter((value) =>
            AVAILABILITY_OPTIONS.some((option) => option.value === value),
        );

    next.color = params
        .getAll('color')
        .flatMap((value) => value.split(','))
        .map((value) => value.trim())
        .filter((value) => PALETTE_IDS.has(value));

    return next;
}

export function listingFiltersActive(filters: ListingFilterState): boolean {
    return (
        filters.mark !== null ||
        filters.model !== null ||
        filters.country !== null ||
        filters.price_min !== null ||
        filters.price_max !== null ||
        filters.availability.length > 0 ||
        filters.body !== null ||
        filters.transmission !== null ||
        filters.drive !== null ||
        filters.engine !== null ||
        filters.volume_min !== null ||
        filters.volume_max !== null ||
        filters.power_min !== null ||
        filters.power_max !== null ||
        filters.accel_min !== null ||
        filters.accel_max !== null ||
        filters.consumption_max !== null ||
        filters.seats !== null ||
        filters.clearance_min !== null ||
        filters.trunk_min !== null ||
        filters.color.length > 0 ||
        filters.year_min !== null ||
        filters.year_max !== null ||
        filters.steering !== null ||
        filters.mileage_min !== null ||
        filters.mileage_max !== null ||
        filters.owners !== null
    );
}

/** Write filters into the URL without navigation; drops empty keys. */
export function writeListingFilters(filters: ListingFilterState): void {
    if (typeof window === 'undefined') {
        return;
    }

    const url = new URL(window.location.href);
    const params = url.searchParams;

    for (const key of [
        ...STRING_KEYS,
        ...INT_KEYS,
        'availability',
        'color',
    ] as const) {
        params.delete(key);
    }

    for (const key of STRING_KEYS) {
        const value = filters[key];

        if (value !== null && value !== '') {
            params.set(key, value);
        }
    }

    for (const key of INT_KEYS) {
        const value = filters[key];

        if (value !== null) {
            params.set(key, String(value));
        }
    }

    for (const value of filters.availability) {
        params.append('availability', value);
    }

    for (const value of filters.color) {
        params.append('color', value);
    }

    const search = params.toString();
    const next = `${url.pathname}${search ? `?${search}` : ''}${url.hash}`;
    window.history.replaceState(window.history.state, '', next);
}

function anyInRange(
    values: number[],
    min: number | null,
    max: number | null,
): boolean {
    if (min === null && max === null) {
        return true;
    }

    if (values.length === 0) {
        return false;
    }

    return values.some(
        (value) =>
            (min === null || value >= min) && (max === null || value <= max),
    );
}

function anyAtMost(values: number[], max: number | null): boolean {
    if (max === null) {
        return true;
    }

    return values.some((value) => value <= max);
}

function anyAtLeast(values: number[], min: number | null): boolean {
    if (min === null) {
        return true;
    }

    return values.some((value) => value >= min);
}

function yearsOverlap(
    from: number | null,
    to: number | null,
    min: number | null,
    max: number | null,
): boolean {
    if (min === null && max === null) {
        return true;
    }

    if (from === null && to === null) {
        return false;
    }

    const start = from ?? to ?? 0;
    const end = to ?? from ?? 0;

    return (max === null || start <= max) && (min === null || end >= min);
}

function emptyFacts(): VehicleFilterFacts {
    return {
        country: null,
        prices: [],
        availabilities: [],
        bodies: [],
        transmissions: [],
        drives: [],
        engines: [],
        volumes: [],
        powers: [],
        accelerations: [],
        consumptions: [],
        seats: [],
        clearances: [],
        trunks: [],
        color_ids: [],
        year_from: null,
        year_to: null,
        steering: null,
        mileage_km: null,
        owners_count: null,
    };
}

export function matchesListingFilters(
    vehicle: ListingVehicle,
    filters: ListingFilterState,
): boolean {
    if (!listingFiltersActive(filters)) {
        return true;
    }

    const facts = vehicle.filter ?? emptyFacts();
    const pricesRub = facts.prices.map((minor) => Math.round(minor / 100));

    if (filters.mark !== null && vehicle.mark.segment !== filters.mark) {
        return false;
    }

    if (filters.model !== null && vehicle.model.segment !== filters.model) {
        return false;
    }

    if (filters.country !== null && facts.country !== filters.country) {
        return false;
    }

    if (!anyInRange(pricesRub, filters.price_min, filters.price_max)) {
        return false;
    }

    if (
        filters.availability.length > 0 &&
        !filters.availability.some((value) =>
            facts.availabilities.includes(value),
        )
    ) {
        return false;
    }

    if (filters.body !== null && !facts.bodies.includes(filters.body)) {
        return false;
    }

    if (
        filters.transmission !== null &&
        !facts.transmissions.includes(filters.transmission)
    ) {
        return false;
    }

    if (filters.drive !== null && !facts.drives.includes(filters.drive)) {
        return false;
    }

    if (filters.engine !== null && !facts.engines.includes(filters.engine)) {
        return false;
    }

    if (!anyInRange(facts.volumes, filters.volume_min, filters.volume_max)) {
        return false;
    }

    if (!anyInRange(facts.powers, filters.power_min, filters.power_max)) {
        return false;
    }

    if (
        !anyInRange(facts.accelerations, filters.accel_min, filters.accel_max)
    ) {
        return false;
    }

    if (!anyAtMost(facts.consumptions, filters.consumption_max)) {
        return false;
    }

    if (filters.seats !== null && !facts.seats.includes(filters.seats)) {
        return false;
    }

    if (!anyAtLeast(facts.clearances, filters.clearance_min)) {
        return false;
    }

    if (!anyAtLeast(facts.trunks, filters.trunk_min)) {
        return false;
    }

    if (
        filters.color.length > 0 &&
        !filters.color.some((value) => facts.color_ids.includes(value))
    ) {
        return false;
    }

    if (
        !yearsOverlap(
            facts.year_from,
            facts.year_to,
            filters.year_min,
            filters.year_max,
        )
    ) {
        return false;
    }

    if (filters.steering !== null && facts.steering !== filters.steering) {
        return false;
    }

    if (
        (filters.mileage_min !== null || filters.mileage_max !== null) &&
        (facts.mileage_km === null ||
            (filters.mileage_min !== null &&
                facts.mileage_km < filters.mileage_min) ||
            (filters.mileage_max !== null &&
                facts.mileage_km > filters.mileage_max))
    ) {
        return false;
    }

    if (filters.owners !== null && facts.owners_count !== filters.owners) {
        return false;
    }

    return true;
}

export function applyListingFilters(
    vehicles: ListingVehicle[],
    filters: ListingFilterState,
): ListingVehicle[] {
    return vehicles.filter((vehicle) =>
        matchesListingFilters(vehicle, filters),
    );
}

/** Mark / model facets for listing selects (segment → display name). */
export function markModelFacets(vehicles: ListingVehicle[]): {
    marks: { value: string; label: string }[];
    models: { value: string; label: string; mark: string }[];
} {
    const marks = new Map<string, string>();
    const models = new Map<
        string,
        { value: string; label: string; mark: string }
    >();

    for (const vehicle of vehicles) {
        marks.set(vehicle.mark.segment, vehicle.mark.name);
        const key = `${vehicle.mark.segment}/${vehicle.model.segment}`;
        models.set(key, {
            value: vehicle.model.segment,
            label: vehicle.model.name,
            mark: vehicle.mark.segment,
        });
    }

    return {
        marks: [...marks.entries()]
            .map(([value, label]) => ({ value, label }))
            .sort((a, b) => a.label.localeCompare(b.label, 'ru')),
        models: [...models.values()].sort((a, b) =>
            a.label.localeCompare(b.label, 'ru'),
        ),
    };
}

export function facetValues(
    vehicles: ListingVehicle[],
    key: keyof Pick<
        VehicleFilterFacts,
        | 'country'
        | 'bodies'
        | 'transmissions'
        | 'drives'
        | 'engines'
        | 'seats'
        | 'color_ids'
    >,
): string[] {
    const values = new Set<string>();

    for (const vehicle of vehicles) {
        const facts = vehicle.filter ?? emptyFacts();

        if (key === 'country') {
            if (facts.country) {
                values.add(facts.country);
            }

            continue;
        }

        if (key === 'seats') {
            for (const seat of facts.seats) {
                values.add(String(seat));
            }

            continue;
        }

        for (const value of facts[key]) {
            values.add(value);
        }
    }

    return [...values].sort((a, b) => a.localeCompare(b, 'ru'));
}
