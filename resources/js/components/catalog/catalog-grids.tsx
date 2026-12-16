import { Car, ImageOff, Images, Palette } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CatalogPickList } from '@/components/catalog/catalog-pick-list';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type {
    CatalogGeneration,
    CatalogMark,
    CatalogModel,
    CatalogSeriesItem,
} from '@/types/catalog';

type Target<T> = {
    href?: (item: T) => string;
    onSelect?: (item: T) => void;
    selected?: (item: T) => boolean;
    disabled?: (item: T) => string | null;
};

function CatalogImage({
    src,
    alt,
    className,
    fallback = 'car',
}: {
    src: string | null;
    alt: string;
    className?: string;
    fallback?: 'car' | 'logo';
}) {
    const [failed, setFailed] = useState(false);

    if (!src || failed) {
        return (
            <div
                className={cn(
                    'flex items-center justify-center rounded-lg bg-muted text-muted-foreground',
                    className,
                )}
                aria-hidden="true"
            >
                {fallback === 'logo' ? (
                    <Car className="size-6" />
                ) : (
                    <ImageOff className="size-6" />
                )}
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className={className}
        />
    );
}

type YearRange = { from: number | null; to: number | null };

/** Years of the ranges, newest first, for a «Год» filter. */
function yearChoices(ranges: YearRange[]): number[] {
    const now = new Date().getFullYear();
    const starts = ranges
        .map((range) => range.from)
        .filter((year): year is number => year !== null);

    if (starts.length === 0) {
        return [];
    }

    const min = Math.min(...starts);
    const max = Math.max(...ranges.map((range) => range.to ?? now));
    const years: number[] = [];

    for (let year = max; year >= min && years.length < 80; year--) {
        years.push(year);
    }

    return years;
}

function inRange(range: YearRange, year: number): boolean {
    return (
        (range.from ?? Number.NEGATIVE_INFINITY) <= year &&
        year <= (range.to ?? Number.POSITIVE_INFINITY)
    );
}

function Empty({ children }: { children: ReactNode }) {
    return (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            {children}
        </p>
    );
}

function Thumb({ src, className }: { src: string | null; className?: string }) {
    return (
        <CatalogImage
            src={src}
            alt=""
            className={cn(
                'shrink-0 rounded-md bg-muted object-cover',
                className,
            )}
        />
    );
}

export function MarkGrid({
    marks,
    ...target
}: { marks: CatalogMark[] } & Target<CatalogMark>) {
    const [countries, setCountries] = useState<string[]>([]);
    const countryOptions = useMemo(() => {
        const counts = new Map<string, number>();
        for (const mark of marks) {
            if (mark.country) {
                counts.set(mark.country, (counts.get(mark.country) ?? 0) + 1);
            }
        }
        return [...counts.entries()]
            .sort((a, b) => a[0].localeCompare(b[0], 'ru'))
            .map(([value, count]) => ({ value, label: value, count }));
    }, [marks]);
    const rows = useMemo(
        () =>
            marks.filter(
                (mark) =>
                    countries.length === 0 ||
                    (mark.country !== null && countries.includes(mark.country)),
            ),
        [marks, countries],
    );

    return (
        <CatalogPickList
            storageKey="marks"
            rows={rows}
            getRowId={(mark) => mark.url}
            searchColumns={['name', 'name_ru', 'country'] as const}
            label={(mark) => mark.name}
            selected={target.selected}
            disabled={target.disabled}
            onSelect={(mark) => target.onSelect?.(mark)}
            emptyText="Марка не найдена. Проверьте написание или страну."
            facets={
                countryOptions.length > 0
                    ? [
                          {
                              label: 'Страна',
                              searchable: true,
                              searchPlaceholder: 'Найти страну',
                              options: countryOptions,
                              selected: countries,
                              onChange: setCountries,
                          },
                      ]
                    : []
            }
            columns={[
                {
                    id: 'mark',
                    header: 'Марка',
                    size: 220,
                    cell: (mark) => (
                        <span className="flex min-w-0 items-center gap-3">
                            <CatalogImage
                                src={mark.logo}
                                alt=""
                                fallback="logo"
                                className="size-9 shrink-0 object-contain dark:brightness-110"
                            />
                            <span className="truncate font-medium">
                                {mark.name}
                            </span>
                        </span>
                    ),
                },
                {
                    id: 'country',
                    header: 'Страна',
                    size: 140,
                    cell: (mark) => (
                        <span className="text-muted-foreground">
                            {mark.country ?? '—'}
                        </span>
                    ),
                },
            ]}
            renderCard={(mark) => (
                <span className="flex flex-col items-center gap-2 p-3">
                    <CatalogImage
                        src={mark.logo}
                        alt=""
                        fallback="logo"
                        className="size-12 object-contain dark:brightness-110"
                    />
                    <span className="w-full truncate text-center text-sm font-medium">
                        {mark.name}
                    </span>
                    {mark.country && (
                        <span className="-mt-1 w-full truncate text-center text-xs text-muted-foreground">
                            {mark.country}
                        </span>
                    )}
                </span>
            )}
        />
    );
}

export function ModelGrid({
    models,
    ...target
}: { models: CatalogModel[] } & Target<CatalogModel>) {
    const [years, setYears] = useState<string[]>([]);
    const yearOptions = useMemo(() => {
        const values = yearChoices(
            models.map((model) => ({
                from: model.year_from,
                to: model.year_to,
            })),
        );
        return values.map((value) => ({
            value: String(value),
            label: String(value),
        }));
    }, [models]);
    const rows = useMemo(
        () =>
            models.filter(
                (model) =>
                    years.length === 0 ||
                    years.some((year) =>
                        inRange(
                            { from: model.year_from, to: model.year_to },
                            Number(year),
                        ),
                    ),
            ),
        [models, years],
    );

    return (
        <CatalogPickList
            storageKey="models"
            rows={rows}
            getRowId={(model) => model.url}
            searchColumns={['name', 'years'] as const}
            label={(model) => model.name}
            selected={target.selected}
            disabled={target.disabled}
            onSelect={(model) => target.onSelect?.(model)}
            emptyText={
                models.length === 0
                    ? 'У этой марки пока нет моделей в каталоге.'
                    : 'Модель не найдена. Измените поиск или год.'
            }
            facets={
                yearOptions.length > 0
                    ? [
                          {
                              label: 'Год',
                              options: yearOptions,
                              selected: years,
                              onChange: setYears,
                          },
                      ]
                    : []
            }
            columns={[
                {
                    id: 'model',
                    header: 'Модель',
                    size: 240,
                    cell: (model) => (
                        <span className="flex min-w-0 items-center gap-3">
                            <Thumb src={model.image} className="h-10 w-16" />
                            <span className="truncate font-medium">
                                {model.name}
                            </span>
                        </span>
                    ),
                },
                {
                    id: 'years',
                    header: 'Годы выпуска',
                    size: 140,
                    cell: (model) => (
                        <span className="text-muted-foreground">
                            {model.years ?? '—'}
                        </span>
                    ),
                },
            ]}
            renderCard={(model) => (
                <>
                    <CatalogImage
                        src={model.image}
                        alt=""
                        className="aspect-[16/10] w-full rounded-t-xl rounded-b-none bg-muted object-cover"
                    />
                    <span className="flex flex-col gap-0.5 p-3">
                        <span className="truncate font-medium">
                            {model.name}
                        </span>
                        {model.years && (
                            <span className="text-xs text-muted-foreground">
                                {model.years}
                            </span>
                        )}
                    </span>
                </>
            )}
        />
    );
}

function MediaBadges({ series }: { series: CatalogSeriesItem }) {
    return (
        <span className="flex flex-wrap gap-1">
            <Badge
                variant={series.colors_count ? 'secondary' : 'outline'}
                className="gap-1"
            >
                <Palette aria-hidden="true" />
                {series.colors_count
                    ? `Цветов: ${series.colors_count}`
                    : 'Нет цветов'}
            </Badge>
            {(series.gallery_count ?? 0) > 0 && (
                <Badge variant="secondary" className="gap-1">
                    <Images aria-hidden="true" />
                    {series.gallery_count}
                </Badge>
            )}
        </span>
    );
}

type BodyRow = {
    ref: string;
    name: string;
    generation_name: string;
    years: string | null;
    image: string | null;
    year_from: number | null;
    year_to: number | null;
    series: CatalogSeriesItem;
};

export function GenerationList({
    generations,
    showMedia = false,
    ...target
}: {
    generations: CatalogGeneration[];
    showMedia?: boolean;
} & Target<CatalogSeriesItem>) {
    const [years, setYears] = useState<string[]>([]);
    const yearOptions = useMemo(() => {
        const values = yearChoices(
            generations.map((generation) => ({
                from: generation.year_from,
                to: generation.year_to,
            })),
        );
        return values.map((value) => ({
            value: String(value),
            label: String(value),
        }));
    }, [generations]);

    const allRows = useMemo<BodyRow[]>(
        () =>
            generations.flatMap((generation) =>
                generation.series.map((series) => ({
                    ref: series.ref,
                    name: series.name,
                    generation_name: generation.name,
                    years: generation.years,
                    image: series.image,
                    year_from: generation.year_from,
                    year_to: generation.year_to,
                    series,
                })),
            ),
        [generations],
    );

    const rows = useMemo(
        () =>
            allRows.filter(
                (row) =>
                    years.length === 0 ||
                    years.some((year) =>
                        inRange(
                            { from: row.year_from, to: row.year_to },
                            Number(year),
                        ),
                    ),
            ),
        [allRows, years],
    );

    if (generations.length === 0) {
        return <Empty>У этой модели пока нет поколений в каталоге.</Empty>;
    }

    return (
        <CatalogPickList
            storageKey="bodies"
            rows={rows}
            getRowId={(row) => row.ref}
            searchColumns={['name', 'generation_name'] as const}
            label={(row) => `${row.generation_name}, ${row.name}`}
            selected={(row) => target.selected?.(row.series) ?? false}
            disabled={(row) => target.disabled?.(row.series) ?? null}
            onSelect={(row) => target.onSelect?.(row.series)}
            emptyText={
                years.length > 0
                    ? 'В выбранный год кузовов не выпускали. Сбросьте фильтр года.'
                    : 'Кузов не найден. Измените поиск или год.'
            }
            facets={
                yearOptions.length > 0
                    ? [
                          {
                              label: 'Год',
                              options: yearOptions,
                              selected: years,
                              onChange: setYears,
                          },
                      ]
                    : []
            }
            columns={[
                {
                    id: 'series',
                    header: 'Кузов',
                    size: 220,
                    cell: (row) => (
                        <span className="flex min-w-0 items-center gap-3">
                            <Thumb src={row.image} className="h-10 w-16" />
                            <span className="truncate font-medium">
                                {row.name}
                            </span>
                        </span>
                    ),
                },
                {
                    id: 'generation',
                    header: 'Поколение',
                    size: 160,
                    cell: (row) => row.generation_name,
                },
                {
                    id: 'years',
                    header: 'Годы выпуска',
                    size: 120,
                    cell: (row) => (
                        <span className="text-muted-foreground">
                            {row.years ?? '—'}
                        </span>
                    ),
                },
                ...(showMedia
                    ? [
                          {
                              id: 'media',
                              header: 'Фото',
                              size: 160,
                              cell: (row: BodyRow) => (
                                  <MediaBadges series={row.series} />
                              ),
                          },
                      ]
                    : []),
            ]}
            renderCard={(row) => (
                <>
                    <CatalogImage
                        src={row.image}
                        alt=""
                        className="aspect-[16/10] w-full rounded-t-xl rounded-b-none bg-muted object-cover"
                    />
                    <span className="flex flex-col gap-1.5 p-3">
                        <span className="truncate font-medium">{row.name}</span>
                        <span className="truncate text-xs text-muted-foreground">
                            {row.generation_name}
                            {row.years ? ` · ${row.years}` : ''}
                        </span>
                        {showMedia && <MediaBadges series={row.series} />}
                    </span>
                </>
            )}
        />
    );
}

export { CatalogImage };
