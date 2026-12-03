/** Display-ready automotive view models from the backend binding registry (P3-012, ADR-010). */
export type VehicleSpec = { label: string; value: string };

export type VehicleMediaImage = {
    public_id: string;
    angle: string;
    label: string;
    url: string;
    width: number;
    height: number;
};

export type VehicleMediaSet = {
    public_id: string;
    name: string;
    swatch_hex: string | null;
    images: VehicleMediaImage[];
};

export type VehicleGalleryImage = {
    public_id: string;
    url: string;
    width: number;
    height: number;
};

export type VehicleOptionAvailability = 'standard' | 'optional';

export type VehicleOffer = {
    public_id: string;
    modification: { name: string; summary: string; specs: VehicleSpec[] };
    equipment: { name: string };
    /** `null` means «Цена по запросу». */
    price_label: string | null;
    rrp_label: string | null;
    availability_label: string | null;
    badge: string | null;
    benefits: { label: string; amount_label: string }[];
    characteristics: { group: string; items: VehicleSpec[] }[];
    options: {
        group: string;
        items: { name: string; availability: VehicleOptionAvailability }[];
    }[];
};

export type LabeledValue = { value: string; label: string };

/**
 * Public card binding: all safe fields for blocks to pick from.
 * `kind: stock` adds the concrete-unit fields; warehouse CRM never appears here.
 */
export type VehicleBinding = {
    public_id: string;
    /** catalog = Site family page; stock = one Ready Stock unit (Used / Specials). */
    kind?: 'catalog' | 'stock';
    mark: string;
    model: string;
    generation: string;
    years?: string | null;
    series: string;
    title: string;
    country?: string | null;
    description?: string | null;
    price_from_label: string | null;
    benefit_up_to_label: string | null;
    condition?: LabeledValue;
    year?: number;
    body?: string | null;
    color?: {
        name: string;
        hex: string | null;
        palette_id: string | null;
    };
    mileage_km?: number | null;
    owners_count?: number | null;
    vin?: string | null;
    registration_number?: string | null;
    body_number?: string | null;
    steering?: LabeledValue;
    condition_grade?: LabeledValue | null;
    availability?: LabeledValue;
    is_certified?: boolean;
    registered_in_ru?: boolean;
    no_mileage_in_ru?: boolean;
    vat_available?: boolean;
    on_warranty?: boolean;
    not_customs_cleared?: boolean;
    trade_in_benefit_label?: string | null;
    direct_benefit_label?: string | null;
    rrp_label?: string | null;
    location_address?: string | null;
    source_url?: string | null;
    video_url?: string | null;
    panorama_url?: string | null;
    selected_options?: string[];
    purchased_year?: number | null;
    purchased_month?: number | null;
    media: {
        source: 'site' | 'stock' | null;
        primary_angle?: string | null;
        sets: VehicleMediaSet[];
        gallery?: VehicleGalleryImage[];
    };
    offers: VehicleOffer[];
};

export const PRICE_ON_REQUEST = 'Цена по запросу';

export function vehicleFullTitle(vehicle: VehicleBinding): string {
    return `${vehicle.title} ${vehicle.generation} ${vehicle.series}`;
}

function formatKm(value: number): string {
    return `${new Intl.NumberFormat('ru-RU').format(value)} км`;
}

/** Hand-filled Ready Stock facts for listing cards and the item gallery. */
export function stockUnitFacts(
    vehicle: VehicleBinding,
): { label: string; value: string }[] {
    if (vehicle.kind !== 'stock') {
        return [];
    }

    const facts: { label: string; value: string }[] = [];

    if (vehicle.mark) {
        facts.push({ label: 'Марка', value: vehicle.mark });
    }

    if (vehicle.model) {
        facts.push({ label: 'Модель', value: vehicle.model });
    }

    const complectation = vehicle.offers[0]?.equipment.name;
    if (complectation) {
        facts.push({ label: 'Комплектация', value: complectation });
    }

    if (vehicle.mileage_km !== null && vehicle.mileage_km !== undefined) {
        facts.push({ label: 'Пробег', value: formatKm(vehicle.mileage_km) });
    }

    if (vehicle.owners_count !== null && vehicle.owners_count !== undefined) {
        facts.push({
            label: 'Владельцев',
            value: String(vehicle.owners_count),
        });
    }

    if (vehicle.color?.name) {
        facts.push({ label: 'Цвет', value: vehicle.color.name });
    }

    return facts;
}

/** Image of the primary angle in a colour, else its first image. */
export function primaryImage(
    vehicle: VehicleBinding,
    set: VehicleMediaSet | undefined,
): VehicleMediaImage | undefined {
    if (!set) {
        return undefined;
    }

    const preferred = vehicle.media.primary_angle;
    if (preferred) {
        const match = set.images.find((image) => image.angle === preferred);
        if (match) {
            return match;
        }
    }

    return set.images[0];
}
