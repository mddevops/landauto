import { Link } from '@inertiajs/react';
import { Car, Check, ImageOff, Images, Palette, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { FilterSelect, ALL } from '@/components/catalog/filter-select';
import { PickTable } from '@/components/catalog/pick-table';
import { ViewToggle, useViewMode } from '@/components/catalog/view-toggle';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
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

function Tile<T>({
    item,
    target,
    className,
    children,
    label,
}: {
    item: T;
    target: Target<T>;
    className?: string;
    children: ReactNode;
    label: string;
}) {
    const selected = target.selected?.(item) ?? false;
    const disabledReason = target.disabled?.(item) ?? null;
    const classes = cn(
        'group relative flex min-w-0 flex-col rounded-xl border bg-card text-left shadow-xs transition-colors outline-none hover:border-primary/40 hover:bg-accent/40 focus-visible:ring-[3px] focus-visible:ring-ring/50',
        selected && 'border-primary ring-1 ring-primary',
        disabledReason !== null && 'pointer-events-none opacity-50',
        className,
    );
    const check = selected ? (
        <span className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-3" aria-hidden="true" />
        </span>
    ) : null;

    if (target.href) {
        return (
            <Link
                href={target.href(item)}
                className={classes}
                aria-label={label}
            >
                {children}
                {check}
            </Link>
        );
    }

    return (
        <button
            type="button"
            className={classes}
            aria-label={disabledReason ?? label}
            aria-pressed={target.onSelect ? selected : undefined}
            disabled={disabledReason !== null}
            onClick={() => target.onSelect?.(item)}
        >
            {children}
            {check}
        </button>
    );
}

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

function normalize(value: string): string {
    return value.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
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

function SearchField({
    value,
    onChange,
    placeholder,
    label,
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    label: string;
}) {
    return (
        <div className="relative min-w-48 flex-1">
            <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
            />
            <Input
                type="search"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                placeholder={placeholder}
                aria-label={label}
                className="h-8 pl-9"
            />
        </div>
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
    const [query, setQuery] = useState('');
    const [country, setCountry] = useState(ALL);
    const [view, setView] = useViewMode('catalog-marks');
    const [scope, setScope] = useState<'popular' | 'all'>(
        marks.some((mark) => mark.popular) ? 'popular' : 'all',
    );
    const countries = useMemo(
        () =>
            [
                ...new Set(
                    marks
                        .map((mark) => mark.country)
                        .filter((value): value is string => Boolean(value)),
                ),
            ].sort((a, b) => a.localeCompare(b, 'ru')),
        [marks],
    );
    const visible = useMemo(() => {
        const needle = normalize(query);
        const byCountry = marks.filter(
            (mark) => country === ALL || mark.country === country,
        );

        if (needle !== '') {
            return byCountry.filter((mark) =>
                [mark.name, mark.name_ru ?? '', mark.url].some((value) =>
                    normalize(value).includes(needle),
                ),
            );
        }

        return scope === 'popular'
            ? byCountry.filter((mark) => mark.popular)
            : byCountry;
    }, [marks, query, scope, country]);

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
                <SearchField
                    value={query}
                    onChange={setQuery}
                    placeholder="Найти марку: Kia, Лада, Haval…"
                    label="Поиск марки"
                />
                {countries.length > 0 && (
                    <FilterSelect
                        label="Страна"
                        allLabel="Все страны"
                        value={country}
                        onChange={setCountry}
                        items={countries.map((value) => ({
                            value,
                            label: value,
                        }))}
                    />
                )}
                {query === '' && marks.some((mark) => mark.popular) && (
                    <ToggleGroup
                        type="single"
                        variant="outline"
                        size="sm"
                        value={scope}
                        onValueChange={(value) =>
                            value && setScope(value as 'popular' | 'all')
                        }
                        aria-label="Какие марки показать"
                    >
                        <ToggleGroupItem value="popular" className="px-3">
                            Популярные
                        </ToggleGroupItem>
                        <ToggleGroupItem value="all" className="px-3">
                            Все
                        </ToggleGroupItem>
                    </ToggleGroup>
                )}
                <ViewToggle value={view} onChange={setView} />
            </div>
            <p className="text-xs text-muted-foreground" aria-live="polite">
                Найдено марок: {visible.length}
            </p>

            {visible.length === 0 ? (
                <Empty>
                    Марка не найдена. Проверьте написание, страну или выберите
                    «Все».
                </Empty>
            ) : view === 'table' ? (
                <PickTable
                    rows={visible}
                    rowKey={(mark) => mark.url}
                    label={(mark) => mark.name}
                    href={target.href}
                    onSelect={target.onSelect}
                    selected={target.selected}
                    disabled={target.disabled}
                    columns={[
                        {
                            id: 'mark',
                            header: 'Марка',
                            cell: (mark) => (
                                <>
                                    <CatalogImage
                                        src={mark.logo}
                                        alt=""
                                        fallback="logo"
                                        className="size-9 shrink-0 object-contain dark:brightness-110"
                                    />
                                    <span className="truncate font-medium">
                                        {mark.name}
                                    </span>
                                </>
                            ),
                        },
                        {
                            id: 'country',
                            header: 'Страна',
                            cell: (mark) => (
                                <span className="text-muted-foreground">
                                    {mark.country ?? '—'}
                                </span>
                            ),
                        },
                        {
                            id: 'popular',
                            header: 'Популярность',
                            cell: (mark) =>
                                mark.popular ? (
                                    <Badge variant="secondary">
                                        Популярная
                                    </Badge>
                                ) : null,
                        },
                    ]}
                />
            ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                    {visible.map((mark) => (
                        <Tile
                            key={mark.url}
                            item={mark}
                            target={target}
                            label={mark.name}
                            className="items-center gap-2 p-3"
                        >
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
                        </Tile>
                    ))}
                </div>
            )}
        </div>
    );
}

export function ModelGrid({
    models,
    ...target
}: { models: CatalogModel[] } & Target<CatalogModel>) {
    const [query, setQuery] = useState('');
    const [year, setYear] = useState(ALL);
    const [view, setView] = useViewMode('catalog-models');
    const years = useMemo(
        () =>
            yearChoices(
                models.map((model) => ({
                    from: model.year_from,
                    to: model.year_to,
                })),
            ),
        [models],
    );
    const visible = useMemo(() => {
        const needle = normalize(query);

        return models.filter(
            (model) =>
                (needle === '' || normalize(model.name).includes(needle)) &&
                (year === ALL ||
                    inRange(
                        { from: model.year_from, to: model.year_to },
                        Number(year),
                    )),
        );
    }, [models, query, year]);

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
                <SearchField
                    value={query}
                    onChange={setQuery}
                    placeholder="Найти модель"
                    label="Поиск модели"
                />
                {years.length > 0 && (
                    <FilterSelect
                        label="Год выпуска"
                        allLabel="Любой год"
                        value={year}
                        onChange={setYear}
                        items={years.map((value) => ({
                            value: String(value),
                            label: String(value),
                        }))}
                    />
                )}
                <ViewToggle value={view} onChange={setView} />
            </div>
            <p className="text-xs text-muted-foreground" aria-live="polite">
                Найдено моделей: {visible.length}
            </p>
            {visible.length === 0 ? (
                <Empty>
                    {models.length === 0
                        ? 'У этой марки пока нет моделей в каталоге.'
                        : 'Модель не найдена. Измените поиск или год.'}
                </Empty>
            ) : view === 'table' ? (
                <PickTable
                    rows={visible}
                    rowKey={(model) => model.url}
                    label={(model) => model.name}
                    href={target.href}
                    onSelect={target.onSelect}
                    selected={target.selected}
                    disabled={target.disabled}
                    columns={[
                        {
                            id: 'model',
                            header: 'Модель',
                            cell: (model) => (
                                <>
                                    <Thumb
                                        src={model.image}
                                        className="h-10 w-16"
                                    />
                                    <span className="truncate font-medium">
                                        {model.name}
                                    </span>
                                </>
                            ),
                        },
                        {
                            id: 'years',
                            header: 'Годы выпуска',
                            cell: (model) => (
                                <span className="text-muted-foreground">
                                    {model.years ?? '—'}
                                </span>
                            ),
                        },
                    ]}
                />
            ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {visible.map((model) => (
                        <Tile
                            key={model.url}
                            item={model}
                            target={target}
                            label={model.name}
                            className="overflow-hidden"
                        >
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
                        </Tile>
                    ))}
                </div>
            )}
        </div>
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

export function GenerationList({
    generations,
    showMedia = false,
    ...target
}: {
    generations: CatalogGeneration[];
    showMedia?: boolean;
} & Target<CatalogSeriesItem>) {
    const [year, setYear] = useState(ALL);
    const [view, setView] = useViewMode('catalog-bodies');
    const years = useMemo(
        () =>
            yearChoices(
                generations.map((generation) => ({
                    from: generation.year_from,
                    to: generation.year_to,
                })),
            ),
        [generations],
    );
    const visible = useMemo(
        () =>
            generations.filter(
                (generation) =>
                    year === ALL ||
                    inRange(
                        { from: generation.year_from, to: generation.year_to },
                        Number(year),
                    ),
            ),
        [generations, year],
    );
    const rows = useMemo(
        () =>
            visible.flatMap((generation) =>
                generation.series.map((series) => ({ generation, series })),
            ),
        [visible],
    );

    if (generations.length === 0) {
        return <Empty>У этой модели пока нет поколений в каталоге.</Empty>;
    }

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
                {years.length > 0 && (
                    <FilterSelect
                        label="Год выпуска"
                        allLabel="Любой год"
                        value={year}
                        onChange={setYear}
                        items={years.map((value) => ({
                            value: String(value),
                            label: String(value),
                        }))}
                    />
                )}
                <p className="text-xs text-muted-foreground" aria-live="polite">
                    Найдено кузовов: {rows.length}
                </p>
                <div className="ml-auto">
                    <ViewToggle value={view} onChange={setView} />
                </div>
            </div>

            {rows.length === 0 ? (
                <Empty>
                    В выбранный год кузовов не выпускали. Выберите «Любой год».
                </Empty>
            ) : view === 'table' ? (
                <PickTable
                    rows={rows}
                    rowKey={(row) => row.series.ref}
                    label={(row) =>
                        `${row.generation.name}, ${row.series.name}`
                    }
                    href={
                        target.href
                            ? (row) => target.href!(row.series)
                            : undefined
                    }
                    onSelect={
                        target.onSelect
                            ? (row) => target.onSelect!(row.series)
                            : undefined
                    }
                    selected={
                        target.selected
                            ? (row) => target.selected!(row.series)
                            : undefined
                    }
                    disabled={
                        target.disabled
                            ? (row) => target.disabled!(row.series)
                            : undefined
                    }
                    columns={[
                        {
                            id: 'series',
                            header: 'Кузов',
                            cell: (row) => (
                                <>
                                    <Thumb
                                        src={row.series.image}
                                        className="h-10 w-16"
                                    />
                                    <span className="truncate font-medium">
                                        {row.series.name}
                                    </span>
                                </>
                            ),
                        },
                        {
                            id: 'generation',
                            header: 'Поколение',
                            cell: (row) => row.generation.name,
                        },
                        {
                            id: 'years',
                            header: 'Годы выпуска',
                            cell: (row) => (
                                <span className="text-muted-foreground">
                                    {row.generation.years ?? '—'}
                                </span>
                            ),
                        },
                        ...(showMedia
                            ? [
                                  {
                                      id: 'media',
                                      header: 'Фото',
                                      cell: (row: (typeof rows)[number]) => (
                                          <MediaBadges series={row.series} />
                                      ),
                                  },
                              ]
                            : []),
                    ]}
                />
            ) : (
                <div className="flex flex-col gap-6">
                    {visible.map((generation) => (
                        <section
                            key={generation.key}
                            aria-labelledby={`generation-${generation.key}`}
                            className="flex flex-col gap-3"
                        >
                            <div className="flex items-baseline gap-2">
                                <h3
                                    id={`generation-${generation.key}`}
                                    className="font-semibold"
                                >
                                    {generation.name}
                                </h3>
                                {generation.years && (
                                    <span className="text-sm text-muted-foreground">
                                        {generation.years}
                                    </span>
                                )}
                            </div>
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                                {generation.series.map((series) => (
                                    <Tile
                                        key={series.ref}
                                        item={series}
                                        target={target}
                                        label={`${generation.name}, ${series.name}`}
                                        className="overflow-hidden"
                                    >
                                        <CatalogImage
                                            src={series.image}
                                            alt=""
                                            className="aspect-[16/10] w-full rounded-t-xl rounded-b-none bg-muted object-cover"
                                        />
                                        <span className="flex flex-col gap-1.5 p-3">
                                            <span className="truncate font-medium">
                                                {series.name}
                                            </span>
                                            {showMedia && (
                                                <MediaBadges series={series} />
                                            )}
                                        </span>
                                    </Tile>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            )}
        </div>
    );
}

export { CatalogImage };
