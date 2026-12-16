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
    offers: {
        equipment: string;
        price: string;
        trade_in: string;
        direct_benefit: string;
        rrp: string;
    }[];
    collections: string[];
};

export type SetData = ReturnType<typeof useForm<WizardForm>>['setData'];

export const DEFAULT_ANGLE: AngleValue = 'front_3_4_left';

export function toggle(list: string[], value: string, on: boolean): string[] {
    return on
        ? [...new Set([...list, value])]
        : list.filter((item) => item !== value);
}

/** Colours that have a real shot in the given direction. */
export function colorsForAngle(
    picked: Picked,
    angle: AngleValue,
): Picked['library']['colors'] {
    return picked.library.colors.filter((color) =>
        color.images.some((image) => image.angle === angle),
    );
}

/**
 * Gallery and colours for the preferred direction by default. Only colours with a
 * photo in that direction are selected — each angle has its own set of colours.
 */
export function photoDefaults(picked: Picked) {
    const angles = picked.library.colors.flatMap((color) =>
        color.images.map((image) => image.angle),
    );
    const primary_angle = angles.includes(DEFAULT_ANGLE)
        ? DEFAULT_ANGLE
        : (angles[0] ?? DEFAULT_ANGLE);

    return {
        colors: colorsForAngle(picked, primary_angle).map(
            (color) => color.public_id,
        ),
        gallery: picked.library.gallery.map((image) => image.public_id),
        primary_angle,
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

/** Photo for a colour in the chosen direction only — never fall back to another angle. */
export function colorShotUrl(
    color: Picked['library']['colors'][number],
    angle: AngleValue,
): string | null {
    return color.images.find((image) => image.angle === angle)?.url ?? null;
}

export const CUSTOM_COLOR_PREFIX = 'custom:';

export function customColorKey(id: string): string {
    return `${CUSTOM_COLOR_PREFIX}${id}`;
}

export function isCustomColorKey(key: string | null | undefined): boolean {
    return (
        key !== null && key !== undefined && key.startsWith(CUSTOM_COLOR_PREFIX)
    );
}

export function customColorIdFromKey(key: string): string {
    return key.slice(CUSTOM_COLOR_PREFIX.length);
}

/**
 * Resolve which colour drives the cover: preferred key (library public_id or
 * `custom:{id}`), else first selected library colour with a shot, else first
 * custom with a photo. Callers build object URLs for custom Files themselves —
 * they must not live in Inertia useForm (string-key setData cloneDeep drops File).
 */
export function resolvePreviewColor(
    picked: Picked,
    data: Pick<WizardForm, 'colors' | 'primary_angle'>,
    preferredColorId: string | null | undefined,
    customColors: CustomColor[],
):
    | { kind: 'library'; colorId: string; url: string }
    | { kind: 'custom'; colorId: string; file: File }
    | { kind: 'placeholder'; colorId: null; url: string } {
    if (preferredColorId && isCustomColorKey(preferredColorId)) {
        const custom = customColors.find(
            (color) => color.id === customColorIdFromKey(preferredColorId),
        );

        if (custom?.photo) {
            return {
                kind: 'custom',
                colorId: preferredColorId,
                file: custom.photo,
            };
        }
    }

    const preferredLibraryId =
        preferredColorId && !isCustomColorKey(preferredColorId)
            ? preferredColorId
            : null;

    const ordered = preferredLibraryId
        ? [
              ...picked.library.colors.filter(
                  (color) => color.public_id === preferredLibraryId,
              ),
              ...picked.library.colors.filter(
                  (color) => color.public_id !== preferredLibraryId,
              ),
          ]
        : picked.library.colors;

    for (const color of ordered) {
        if (!data.colors.includes(color.public_id)) {
            continue;
        }

        const url = colorShotUrl(color, data.primary_angle);

        if (url) {
            return { kind: 'library', colorId: color.public_id, url };
        }
    }

    if (!preferredColorId || isCustomColorKey(preferredColorId)) {
        const firstCustom = customColors.find((color) => color.photo !== null);

        if (firstCustom?.photo) {
            return {
                kind: 'custom',
                colorId: customColorKey(firstCustom.id),
                file: firstCustom.photo,
            };
        }
    }

    return {
        kind: 'placeholder',
        colorId: null,
        url: placeholderUrl(data.primary_angle),
    };
}

/** Cover preview URL for library colours / placeholders. Prefer resolvePreviewColor for custom. */
export function previewPhoto(
    picked: Picked,
    data: Pick<WizardForm, 'colors' | 'primary_angle'>,
    preferredColorId?: string | null,
    customColors: CustomColor[] = [],
): { url: string; real: boolean; colorId: string | null } {
    const resolved = resolvePreviewColor(
        picked,
        data,
        preferredColorId,
        customColors,
    );

    if (resolved.kind === 'library') {
        return { url: resolved.url, real: true, colorId: resolved.colorId };
    }

    if (resolved.kind === 'custom') {
        return {
            url: URL.createObjectURL(resolved.file),
            real: true,
            colorId: resolved.colorId,
        };
    }

    return { url: resolved.url, real: false, colorId: null };
}

/** Rubles typed by hand («1 850 000», «50000,5») as a number; empty/broken → null. */
export function parseRubles(value: string): number | null {
    const trimmed = value.trim();

    if (trimmed === '') {
        return null;
    }

    const number = Number(trimmed.replace(/\s/g, '').replace(',', '.'));

    return Number.isFinite(number) ? number : null;
}

export function formatRubles(value: number): string {
    return new Intl.NumberFormat('ru-RU').format(value);
}

/** РРЦ = цена продажи + трейд-ин + прямая выгода. */
export function computeRrp(
    price: string,
    tradeIn: string,
    directBenefit: string,
): string {
    const base = parseRubles(price);

    if (base === null) {
        return '';
    }

    return formatRubles(
        base + (parseRubles(tradeIn) ?? 0) + (parseRubles(directBenefit) ?? 0),
    );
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
