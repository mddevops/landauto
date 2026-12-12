import type { useForm } from '@inertiajs/react';
import { placeholderUrl } from '@/components/catalog/direction-shot';
import type { AngleValue, WizardProps } from '@/types/catalog';

export type Picked = NonNullable<WizardProps['picked']>;

/** Own colour of the vehicle: a name, a swatch, one photo and the wished place among colours. */
export type CustomColor = {
    id: string;
    name: string;
    hex: string;
    position: string;
    photo: File | null;
};

export type WizardForm = {
    series: string;
    year: string;
    custom_name: string;
    colors: string[];
    gallery: string[];
    primary_angle: AngleValue;
    custom_colors: CustomColor[];
    offers: { equipment: string; price: string; rrp: string }[];
    collections: string[];
};

export type SetData = ReturnType<typeof useForm<WizardForm>>['setData'];

export const DEFAULT_ANGLE: AngleValue = 'front_3_4_left';

export function toggle(list: string[], value: string, on: boolean): string[] {
    return on
        ? [...new Set([...list, value])]
        : list.filter((item) => item !== value);
}

/** Every colour and gallery photo of the library is taken by default, the customer unticks. */
export function photoDefaults(picked: Picked) {
    const angles = picked.library.colors.flatMap((color) =>
        color.images.map((image) => image.angle),
    );

    return {
        colors: picked.library.colors.map((color) => color.public_id),
        gallery: picked.library.gallery.map((image) => image.public_id),
        primary_angle: angles.includes(DEFAULT_ANGLE)
            ? DEFAULT_ANGLE
            : (angles[0] ?? DEFAULT_ANGLE),
        custom_colors: [] as CustomColor[],
    };
}

/** Every trim of the Series is taken by default, the customer unticks. */
export function allEquipmentKeys(picked: Picked): string[] {
    return picked.trims.flatMap((trim) =>
        trim.equipments.map((equipment) => equipment.key),
    );
}

/**
 * Model years the body was produced in, newest first. A body without production years has no
 * year choice.
 */
export function seriesYears(series: Picked['series']): number[] {
    const now = new Date().getFullYear();
    const from = series.generation.year_from ?? null;
    const to = series.generation.year_to ?? (from === null ? null : now);

    if (from === null || to === null) {
        return to === null ? [] : [to];
    }

    const years: number[] = [];

    for (let year = Math.max(to, from); year >= from; year--) {
        years.push(year);
    }

    return years;
}

/** The first photo the new vehicle will show in the list: first selected colour, else a stand-in. */
export function previewPhoto(
    picked: Picked,
    data: Pick<WizardForm, 'colors' | 'primary_angle'>,
): { url: string; real: boolean } {
    for (const color of picked.library.colors) {
        if (!data.colors.includes(color.public_id)) {
            continue;
        }

        const shot =
            color.images.find((image) => image.angle === data.primary_angle) ??
            color.images[0];

        if (shot) {
            return { url: shot.url, real: true };
        }
    }

    return { url: placeholderUrl(data.primary_angle), real: false };
}

export function colorCode(hex: string | null): string {
    return hex ? hex.toUpperCase() : 'Код не указан';
}

export function plural(
    count: number,
    forms: [one: string, few: string, many: string],
): string {
    const mod10 = count % 10;
    const mod100 = count % 100;

    if (mod10 === 1 && mod100 !== 11) {
        return forms[0];
    }

    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return forms[1];
    }

    return forms[2];
}
