import { Link, router, useForm } from '@inertiajs/react';
import { Archive, ArchiveRestore, Car, ListChecks } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import InputError from '@/components/input-error';
import { STOCK_COLORS } from '@/components/stock/stock-colors';
import {
    StockCombobox,
    StockField,
    StockSelect,
} from '@/components/stock/stock-fields';
import type { StockOption } from '@/components/stock/stock-fields';
import {
    StockOptionsSheet,
    standardOptions,
    type OptionGroup,
} from '@/components/stock/stock-options-sheet';
import {
    STOCK_PHOTO_MAX_FILES_SHOW,
    STOCK_PHOTO_MAX_FILES_WIZARD,
    StockPhotoUpload,
    StockSavedPhotoGrid,
} from '@/components/stock/stock-photo-upload';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
    archive as archiveRoute,
    restore as restoreRoute,
} from '@/routes/workspace/stock';
import * as catalogRoutes from '@/routes/workspace/stock/catalog';
import * as photoRoutes from '@/routes/workspace/stock/photos';
import type {
    CatalogMark,
    CatalogModel,
    OptionSection,
    Trim,
} from '@/types/catalog';
import type { RouteDefinition } from '@/wayfinder';

type Choice = { value: string; label: string };

export type StockFormOptions = {
    availabilities: Choice[];
    steerings: Choice[];
    condition_grades: Choice[];
    pts_types: Choice[];
    withdrawal_reasons: Choice[];
};

type Condition = 'new' | 'used';
type TabId = 'stock' | 'car' | 'media';

type BodyItem = {
    ref: string;
    name: string;
    generation: {
        key: string;
        name: string;
        years: string | null;
        year_from: number | null;
        year_to: number | null;
    };
};

type MarksPayload = { popular: CatalogMark[]; all: CatalogMark[] };

type FormData = {
    condition: Condition;
    mark: string;
    model: string;
    generation: string;
    series: string;
    modification: string;
    equipment: string;
    year: string;
    body_name: string;
    color_id: string;
    color_name: string;
    color_swatch_hex: string;
    steering: string;
    options: string[];
    mileage_km: string;
    owners_count: string;
    condition_grade: string;
    vin: string;
    registration_number: string;
    body_number: string;
    pts_document_type: string;
    pts_number: string;
    sts_number: string;
    on_warranty: boolean;
    is_certified: boolean;
    not_customs_cleared: boolean;
    no_mileage_in_ru: boolean;
    registered_in_ru: boolean;
    vat_available: boolean;
    price: string;
    trade_in_benefit: string;
    direct_benefit: string;
    received_at: string;
    availability: string;
    inner_id: string;
    dealership_name: string;
    key_number: string;
    parking_place: string;
    internal_note: string;
    is_withdrawn: boolean;
    withdrawn_at: string;
    withdrawn_reason: string;
    withdrawn_note: string;
    source_url: string;
    location_address: string;
    description: string;
    video_url: string;
    panorama_url: string;
    photos_later: boolean;
    uploads: File[];
    status: string;
};

type SavedPhoto = {
    public_id: string;
    url: string;
    original_name: string;
};

export type StockFormEdit = {
    publicId: string;
    title: string;
    status: string;
    statusOptions: Choice[];
    photos: SavedPhoto[];
    initial: Partial<FormData> & Record<string, unknown>;
};

const OWNERS: Choice[] = [
    { value: '1', label: 'Один владелец' },
    { value: '2', label: 'Два владельца' },
    { value: '3', label: 'Три владельца' },
    { value: '4', label: 'Четыре и более' },
];

const BOOLEAN_KEYS = [
    'on_warranty',
    'is_certified',
    'not_customs_cleared',
    'no_mileage_in_ru',
    'registered_in_ru',
    'vat_available',
    'is_withdrawn',
    'photos_later',
] as const;

const MEDIA_ERROR = /^(uploads|video_url|panorama_url|photos_later)/;
const STOCK_ERROR =
    /^(price|trade_in_benefit|direct_benefit|received_at|availability|inner_id|dealership_name|key_number|parking_place|internal_note|is_withdrawn|withdrawn_|status)/;

const WAREHOUSE_STATUSES: Choice[] = [
    { value: 'in_warehouse', label: 'На складе' },
    { value: 'withdrawn', label: 'Выбыл' },
];

/** Rubles typed by hand («1 850 000», «50000,5») as a number; empty or broken input counts as 0. */
function rubles(value: string): number {
    const number = Number(value.replace(/\s/g, '').replace(',', '.'));

    return Number.isFinite(number) ? number : 0;
}

/** Current local time for a datetime-local input. */
function nowLocal(): string {
    const date = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function getJson<T>(url: string): Promise<T | null> {
    try {
        const response = await fetch(url, {
            headers: { Accept: 'application/json' },
            credentials: 'same-origin',
        });

        return response.ok ? ((await response.json()) as T) : null;
    } catch {
        return null;
    }
}

function spec(trim: Trim | null, label: string): string {
    return trim?.specs.find((item) => item.label === label)?.value ?? '';
}

function generationLabel(body: BodyItem['generation']): string {
    return body.years ? `${body.name}, ${body.years}` : body.name;
}

function emptyForm(condition: Condition): FormData {
    return {
        condition,
        mark: '',
        model: '',
        generation: '',
        series: '',
        modification: '',
        equipment: '',
        year: '',
        body_name: '',
        color_id: '',
        color_name: '',
        color_swatch_hex: '',
        steering: 'left',
        options: [],
        mileage_km: '',
        owners_count: '',
        condition_grade: '',
        vin: '',
        registration_number: '',
        body_number: '',
        pts_document_type: '',
        pts_number: '',
        sts_number: '',
        on_warranty: false,
        is_certified: false,
        not_customs_cleared: false,
        no_mileage_in_ru: false,
        registered_in_ru: condition === 'used',
        vat_available: false,
        price: '',
        trade_in_benefit: '',
        direct_benefit: '',
        received_at: nowLocal(),
        availability: 'in_stock',
        inner_id: '',
        dealership_name: '',
        key_number: '',
        parking_place: '',
        internal_note: '',
        is_withdrawn: false,
        withdrawn_at: '',
        withdrawn_reason: '',
        withdrawn_note: '',
        source_url: '',
        location_address: '',
        description: '',
        video_url: '',
        panorama_url: '',
        photos_later: false,
        uploads: [],
        status: 'ready',
    };
}

function mergeEditForm(
    condition: Condition,
    initial: StockFormEdit['initial'],
): FormData {
    const base = emptyForm(condition);
    const next: FormData = { ...base };

    for (const key of Object.keys(base) as (keyof FormData)[]) {
        if (
            key === 'uploads' ||
            key === 'photos_later' ||
            key === 'condition'
        ) {
            continue;
        }

        if (
            key in initial &&
            initial[key] !== undefined &&
            initial[key] !== null
        ) {
            (next as Record<string, unknown>)[key] = initial[key];
        }
    }

    next.photos_later = false;
    next.uploads = [];
    next.condition = condition;
    next.status =
        typeof initial.status === 'string' && initial.status !== ''
            ? initial.status
            : 'ready';

    return next;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="rounded-xl border bg-card p-5 shadow-xs sm:p-6">
            <h2 className="mb-5 text-lg font-semibold tracking-tight">
                {title}
            </h2>
            {children}
        </section>
    );
}

function CheckRow({
    id,
    label,
    checked,
    onChange,
}: {
    id: string;
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}) {
    return (
        <div className="flex items-center gap-2">
            <Checkbox
                id={id}
                checked={checked}
                onCheckedChange={(value) => onChange(value === true)}
            />
            <Label htmlFor={id} className="font-normal">
                {label}
            </Label>
        </div>
    );
}

export function StockForm({
    condition,
    options,
    optionGroups,
    dealerships,
    action,
    cancelHref,
    edit,
}: {
    condition: Condition;
    options: StockFormOptions;
    optionGroups: OptionGroup[];
    dealerships: string[];
    action: RouteDefinition<'post'> | RouteDefinition<'patch'>;
    cancelHref: string;
    edit?: StockFormEdit;
}) {
    const id = useId();
    const isUsed = condition === 'used';
    const isEdit = edit !== undefined;
    const form = useForm<FormData>(
        edit ? mergeEditForm(condition, edit.initial) : emptyForm(condition),
    );
    const [tab, setTab] = useState<TabId>('stock');
    const [clientErrors, setClientErrors] = useState<Record<string, string>>(
        {},
    );
    const [marks, setMarks] = useState<MarksPayload | null>(null);
    const [models, setModels] = useState<CatalogModel[]>([]);
    const [years, setYears] = useState<number[]>([]);
    const [bodies, setBodies] = useState<BodyItem[]>([]);
    const [trims, setTrims] = useState<Trim[]>([]);
    const [optionSections, setOptionSections] = useState<OptionSection[]>([]);
    const [busy, setBusy] = useState<Record<string, boolean>>({
        marks: true,
    });
    const [optionsOpen, setOptionsOpen] = useState(false);
    const [uploadResetKey, setUploadResetKey] = useState(0);
    const [pendingUploads, setPendingUploads] = useState<File[]>([]);
    const [photoUploading, setPhotoUploading] = useState(false);
    const requestToken = useRef<Record<string, number>>({});

    const setError = (key: string, message?: string) =>
        setClientErrors((current) => {
            const next = { ...current };

            if (message) {
                next[key] = message;
            } else {
                delete next[key];
            }

            return next;
        });

    const errors: Record<string, string> = {
        ...form.errors,
        ...clientErrors,
    };
    const err = (key: string) => errors[key];

    /** Runs a catalog request; a newer request for the same slot wins. */
    const load = async <T,>(
        slot: string,
        url: string,
        apply: (payload: T | null) => void,
    ) => {
        const token = (requestToken.current[slot] ?? 0) + 1;
        requestToken.current[slot] = token;
        setBusy((current) => ({ ...current, [slot]: true }));

        const payload = await getJson<T>(url);

        if (requestToken.current[slot] !== token) {
            return;
        }

        apply(payload);
        setBusy((current) => ({ ...current, [slot]: false }));
    };

    useEffect(() => {
        let alive = true;

        void getJson<MarksPayload>(catalogRoutes.marks.url()).then(
            (payload) => {
                if (alive) {
                    setMarks(payload);
                    setBusy((current) => ({ ...current, marks: false }));
                }
            },
        );

        return () => {
            alive = false;
        };
    }, []);

    // Edit: hydrate catalog cascade lists without clearing the saved selection.
    useEffect(() => {
        if (!edit) {
            return;
        }

        const { mark, model, year, series, equipment } = form.data;

        if (mark) {
            void load<{ items: CatalogModel[] }>(
                'models',
                catalogRoutes.models.url({ query: { mark } }),
                (payload) => setModels(payload?.items ?? []),
            );
        }

        if (mark && model) {
            void load<{ items: number[] }>(
                'years',
                catalogRoutes.years.url({ query: { mark, model } }),
                (payload) => setYears(payload?.items ?? []),
            );
        }

        if (mark && model && year) {
            void load<{ items: BodyItem[] }>(
                'bodies',
                catalogRoutes.bodies.url({
                    query: { mark, model, year },
                }),
                (payload) => setBodies(payload?.items ?? []),
            );
        }

        if (series) {
            void load<{ trims: Trim[] }>(
                'series',
                catalogRoutes.series.url({ query: { series } }),
                (payload) => setTrims(payload?.trims ?? []),
            );
        }

        if (series && equipment) {
            void load<{ items: OptionSection[] }>(
                'options',
                catalogRoutes.options.url({
                    query: { series, equipment },
                }),
                (payload) => setOptionSections(payload?.items ?? []),
            );
        }
        // Intentionally once per vehicle; form.data is the edit initial snapshot.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [edit?.publicId]);

    const patch = (values: Partial<FormData>) => {
        const keys = Object.keys(values);

        form.setData((data) => ({ ...data, ...values }));
        setClientErrors((current) =>
            keys.some((key) => key in current)
                ? Object.fromEntries(
                      Object.entries(current).filter(
                          ([key]) => !keys.includes(key),
                      ),
                  )
                : current,
        );

        if (keys.some((key) => key in form.errors)) {
            form.clearErrors(...(keys as (keyof FormData)[]));
        }
    };

    // Options ticked from the catalog Equipment are replaced when the Equipment
    // changes; hand-picked ones stay.
    const autoOptions = useRef<string[]>([]);
    const swapAutoOptions = (next: string[]) => {
        const previous = new Set(autoOptions.current);

        autoOptions.current = next;
        form.setData((data) => ({
            ...data,
            options: [
                ...new Set([
                    ...data.options.filter((name) => !previous.has(name)),
                    ...next,
                ]),
            ],
        }));
    };

    const clearFrom = (
        level:
            | 'model'
            | 'year'
            | 'generation'
            | 'series'
            | 'modification'
            | 'equipment',
    ) => {
        const order = [
            'model',
            'year',
            'generation',
            'series',
            'modification',
            'equipment',
        ] as const;
        const reset: Partial<FormData> = {};

        for (const key of order.slice(order.indexOf(level))) {
            if (key === 'series') {
                reset.series = '';
                reset.body_name = '';
            } else if (key === 'equipment') {
                reset.equipment = '';
            } else {
                reset[key] = '';
            }
        }

        patch(reset);

        if (order.indexOf(level) <= order.indexOf('model')) {
            setYears([]);
        }

        if (order.indexOf(level) <= order.indexOf('year')) {
            setBodies([]);
        }

        if (order.indexOf(level) <= order.indexOf('series')) {
            setTrims([]);
        }

        if (order.indexOf(level) <= order.indexOf('equipment')) {
            swapAutoOptions([]);
            setOptionSections([]);
        }
    };

    const pickEquipment = (series: string, key: string) => {
        patch({ equipment: key });
        swapAutoOptions([]);
        setOptionSections([]);

        void load<{ items: OptionSection[] }>(
            'options',
            catalogRoutes.options.url({
                query: { series, equipment: key },
            }),
            (payload) => {
                const sections = payload?.items ?? [];

                setOptionSections(sections);
                swapAutoOptions(standardOptions(optionGroups, sections));
            },
        );
    };

    const pickModification = (series: string, list: Trim[], key: string) => {
        patch({ modification: key });
        clearFrom('equipment');

        const trim = list.find((item) => item.key === key);

        if (trim && trim.equipments.length === 1) {
            pickEquipment(series, trim.equipments[0].key);
        }
    };

    const pickSeries = (ref: string, name: string) => {
        patch({ series: ref, body_name: name });
        clearFrom('modification');
        setError('series');

        void load<{ trims: Trim[] }>(
            'series',
            catalogRoutes.series.url({ query: { series: ref } }),
            (payload) => {
                const list = payload?.trims ?? [];

                setTrims(list);

                if (list.length === 1) {
                    pickModification(ref, list, list[0].key);
                }
            },
        );
    };

    const pickGeneration = (key: string, list: BodyItem[] = bodies) => {
        patch({ generation: key });
        clearFrom('series');

        const inGeneration = list.filter((item) => item.generation.key === key);

        if (inGeneration.length === 1) {
            pickSeries(inGeneration[0].ref, inGeneration[0].name);
        }
    };

    const pickYear = (value: string) => {
        patch({ year: value });
        clearFrom('generation');
        setError('year');

        void load<{ items: BodyItem[] }>(
            'bodies',
            catalogRoutes.bodies.url({
                query: {
                    mark: form.data.mark,
                    model: form.data.model,
                    year: value,
                },
            }),
            (payload) => {
                const list = payload?.items ?? [];
                const keys = [
                    ...new Set(list.map((item) => item.generation.key)),
                ];

                setBodies(list);

                if (keys.length === 1) {
                    pickGeneration(keys[0], list);
                }
            },
        );
    };

    const pickModel = (url: string) => {
        patch({ model: url });
        clearFrom('year');
        setError('model');

        void load<{ items: number[] }>(
            'years',
            catalogRoutes.years.url({
                query: { mark: form.data.mark, model: url },
            }),
            (payload) => setYears(payload?.items ?? []),
        );
    };

    const pickMark = (url: string) => {
        patch({ mark: url });
        clearFrom('model');
        setModels([]);
        setError('mark');

        void load<{ items: CatalogModel[] }>(
            'models',
            catalogRoutes.models.url({ query: { mark: url } }),
            (payload) => setModels(payload?.items ?? []),
        );
    };

    const markOptions = useMemo<StockOption[]>(() => {
        const toOption = (mark: CatalogMark, group: string): StockOption => ({
            value: mark.url,
            label: mark.name,
            group,
            hint: mark.name_ru ?? undefined,
            leading: mark.logo ? (
                <img
                    src={mark.logo}
                    alt=""
                    className="size-5 shrink-0 object-contain"
                />
            ) : undefined,
        });

        return [
            ...(marks?.popular ?? []).map((mark) =>
                toOption(mark, 'Популярные'),
            ),
            ...(marks?.all ?? []).map((mark) => toOption(mark, 'Все марки')),
        ];
    }, [marks]);

    const generationOptions = useMemo<StockOption[]>(() => {
        const seen = new Map<string, StockOption>();

        for (const body of bodies) {
            if (!seen.has(body.generation.key)) {
                seen.set(body.generation.key, {
                    value: body.generation.key,
                    label: generationLabel(body.generation),
                });
            }
        }

        return [...seen.values()];
    }, [bodies]);

    const bodyOptions = bodies
        .filter((item) => item.generation.key === form.data.generation)
        .map((item) => ({ value: item.ref, label: item.name }));
    const trim =
        trims.find((item) => item.key === form.data.modification) ?? null;
    const equipments = trim?.equipments ?? [];
    const markName = marks?.all.find(
        (item) => item.url === form.data.mark,
    )?.name;
    const modelName = models.find((item) => item.url === form.data.model)?.name;

    const summary = [
        form.data.year ? `'${form.data.year}` : null,
        form.data.body_name || null,
        [spec(trim, 'Коробка передач'), spec(trim, 'Привод')]
            .filter(Boolean)
            .join(', ') || null,
        [
            spec(trim, 'Двигатель'),
            spec(trim, 'Объём двигателя'),
            spec(trim, 'Мощность'),
        ]
            .filter(Boolean)
            .join(', ') || null,
    ]
        .filter(Boolean)
        .join(' / ');

    const validate = (): {
        tab: TabId;
        errors: Record<string, string>;
    } | null => {
        const found: Record<string, string> = {};
        const need = (key: string, value: string, message: string) => {
            if (value.trim() === '') {
                found[key] = message;
            }
        };

        need('mark', form.data.mark, 'Выберите марку.');
        need('model', form.data.model, 'Выберите модель.');
        need('year', form.data.year, 'Укажите год выпуска.');
        need('series', form.data.series, 'Выберите поколение и кузов.');
        need('modification', form.data.modification, 'Выберите модификацию.');
        need('color_name', form.data.color_name, 'Укажите цвет.');

        if (isUsed) {
            need('mileage_km', form.data.mileage_km, 'Укажите пробег.');
            need(
                'owners_count',
                form.data.owners_count,
                'Укажите количество владельцев.',
            );
            need(
                'condition_grade',
                form.data.condition_grade,
                'Укажите состояние автомобиля.',
            );
        }

        return Object.keys(found).length === 0
            ? null
            : { tab: 'car', errors: found };
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        const problem = validate();

        setClientErrors(problem?.errors ?? {});

        if (problem) {
            setTab(problem.tab);

            return;
        }

        form.transform((data) => {
            const {
                mark,
                model,
                generation,
                uploads,
                photos_later,
                status,
                ...rest
            } = data;
            void mark;
            void model;
            void generation;

            const payload: Record<string, unknown> = isEdit
                ? { ...rest, status }
                : { ...rest, uploads, photos_later };

            for (const key of BOOLEAN_KEYS) {
                if (isEdit && key === 'photos_later') {
                    continue;
                }

                payload[key] = data[key] ? 1 : 0;
            }

            return payload as unknown as FormData;
        });
        form.submit(action, {
            forceFormData: !isEdit,
            onError: (serverErrors) => {
                const first = Object.keys(serverErrors)[0] ?? '';

                setTab(
                    MEDIA_ERROR.test(first)
                        ? 'media'
                        : STOCK_ERROR.test(first)
                          ? 'stock'
                          : 'car',
                );
            },
        });
    };

    const uploadPendingPhotos = () => {
        if (!edit || pendingUploads.length === 0) {
            return;
        }

        setPhotoUploading(true);
        router.post(
            photoRoutes.store.url(edit.publicId),
            { uploads: pendingUploads },
            {
                forceFormData: true,
                preserveScroll: true,
                onFinish: () => setPhotoUploading(false),
                onSuccess: () => {
                    setPendingUploads([]);
                    setUploadResetKey((key) => key + 1);
                },
            },
        );
    };

    const colorOptions = STOCK_COLORS.map<StockOption>((color) => ({
        value: color.id,
        label: color.name,
        leading: (
            <span
                aria-hidden
                className="size-4 shrink-0 rounded-full border"
                style={{ background: color.gradient ?? color.hex }}
            />
        ),
    }));

    const tabHasError = (id: TabId): boolean =>
        Object.keys(errors).some((key) =>
            id === 'media'
                ? MEDIA_ERROR.test(key)
                : id === 'stock'
                  ? STOCK_ERROR.test(key)
                  : !MEDIA_ERROR.test(key) && !STOCK_ERROR.test(key),
        );

    const carTitle =
        edit?.title ||
        (markName
            ? `${markName} ${modelName ?? ''}`.trim()
            : isUsed
              ? 'Автомобиль с пробегом'
              : 'Новый автомобиль');
    const catalogLocked = isEdit;

    return (
        <form onSubmit={submit} className="flex min-w-0 flex-1 flex-col">
            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-xs sm:p-5">
                    <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                            <Car className="size-5" />
                        </span>
                        <div className="min-w-0">
                            <h1 className="truncate text-xl font-semibold tracking-tight">
                                {carTitle}
                            </h1>
                            <p className="truncate text-sm text-muted-foreground">
                                {summary ||
                                    (isEdit
                                        ? 'Редактирование автомобиля на складе'
                                        : 'Выберите марку, модель и модификацию')}
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {edit &&
                            (form.data.status === 'archived' ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        router.post(restoreRoute(edit.publicId))
                                    }
                                >
                                    <ArchiveRestore className="size-4" />
                                    Восстановить
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        router.post(archiveRoute(edit.publicId))
                                    }
                                >
                                    <Archive className="size-4" />В архив
                                </Button>
                            ))}
                        <p className="text-lg font-semibold">
                            {form.data.price
                                ? `${form.data.price.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`
                                : ''}
                        </p>
                    </div>
                </div>

                <Tabs
                    value={tab}
                    onValueChange={(value) => setTab(value as TabId)}
                >
                    <TabsList>
                        <TabsTrigger value="stock">
                            Склад
                            {tabHasError('stock') && (
                                <span className="ml-1 size-1.5 rounded-full bg-destructive" />
                            )}
                        </TabsTrigger>
                        <TabsTrigger value="car">
                            Автомобиль
                            {tabHasError('car') && (
                                <span className="ml-1 size-1.5 rounded-full bg-destructive" />
                            )}
                        </TabsTrigger>
                        <TabsTrigger value="media">
                            Фото и видео
                            {tabHasError('media') && (
                                <span className="ml-1 size-1.5 rounded-full bg-destructive" />
                            )}
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="stock" className="mt-4">
                        <div className="grid max-w-4xl gap-x-6 gap-y-4 sm:grid-cols-2">
                            {edit && (
                                <StockSelect
                                    id={`${id}-status`}
                                    label="Статус публикации"
                                    required
                                    value={form.data.status}
                                    options={edit.statusOptions}
                                    onChange={(value) =>
                                        patch({ status: value })
                                    }
                                    error={err('status')}
                                />
                            )}
                            <StockSelect
                                id={`${id}-availability`}
                                label="Наличие"
                                required
                                value={form.data.availability}
                                options={options.availabilities}
                                onChange={(value) =>
                                    patch({ availability: value })
                                }
                                error={err('availability')}
                            />
                            <StockSelect
                                id={`${id}-warehouse-status`}
                                label="Статус склада"
                                value={
                                    form.data.is_withdrawn
                                        ? 'withdrawn'
                                        : 'in_warehouse'
                                }
                                options={WAREHOUSE_STATUSES}
                                onChange={(value) =>
                                    patch(
                                        value === 'withdrawn'
                                            ? { is_withdrawn: true }
                                            : {
                                                  is_withdrawn: false,
                                                  withdrawn_at: '',
                                                  withdrawn_reason: '',
                                                  withdrawn_note: '',
                                              },
                                    )
                                }
                                error={err('is_withdrawn')}
                            />

                            {form.data.is_withdrawn && (
                                <>
                                    <StockField
                                        id={`${id}-withdrawn-at`}
                                        label="Дата выбытия"
                                        error={err('withdrawn_at')}
                                    >
                                        <Input
                                            id={`${id}-withdrawn-at`}
                                            type="datetime-local"
                                            value={form.data.withdrawn_at}
                                            onChange={(event) =>
                                                patch({
                                                    withdrawn_at:
                                                        event.target.value,
                                                })
                                            }
                                            aria-invalid={Boolean(
                                                err('withdrawn_at'),
                                            )}
                                        />
                                    </StockField>
                                    <StockSelect
                                        id={`${id}-withdrawn-reason`}
                                        label="Причина выбытия"
                                        value={form.data.withdrawn_reason}
                                        options={options.withdrawal_reasons}
                                        placeholder="Причина не указана"
                                        onChange={(value) =>
                                            patch({ withdrawn_reason: value })
                                        }
                                        error={err('withdrawn_reason')}
                                    />
                                    <StockField
                                        id={`${id}-withdrawn-note`}
                                        label="Комментарий к выбытию"
                                        className="sm:col-span-2"
                                        error={err('withdrawn_note')}
                                    >
                                        <Textarea
                                            id={`${id}-withdrawn-note`}
                                            rows={3}
                                            value={form.data.withdrawn_note}
                                            onChange={(event) =>
                                                patch({
                                                    withdrawn_note:
                                                        event.target.value,
                                                })
                                            }
                                        />
                                    </StockField>
                                </>
                            )}

                            <StockField
                                id={`${id}-received`}
                                label="Дата приёма"
                                error={err('received_at')}
                            >
                                <Input
                                    id={`${id}-received`}
                                    type="datetime-local"
                                    value={form.data.received_at}
                                    onChange={(event) =>
                                        patch({
                                            received_at: event.target.value,
                                        })
                                    }
                                    aria-invalid={Boolean(err('received_at'))}
                                />
                            </StockField>
                            <StockField
                                id={`${id}-price`}
                                label="Цена продажи, ₽"
                                error={err('price')}
                                hint="Максимальная цена перепродажи с учетом всех выгод"
                            >
                                <Input
                                    id={`${id}-price`}
                                    inputMode="numeric"
                                    value={form.data.price}
                                    onChange={(event) =>
                                        patch({ price: event.target.value })
                                    }
                                    placeholder="1 850 000"
                                    aria-invalid={Boolean(err('price'))}
                                />
                            </StockField>
                            <StockField
                                id={`${id}-trade-in`}
                                label="Трейд-ин, ₽"
                                error={err('trade_in_benefit')}
                                hint="Выгода при сдаче автомобиля в трейд-ин"
                            >
                                <Input
                                    id={`${id}-trade-in`}
                                    inputMode="numeric"
                                    value={form.data.trade_in_benefit}
                                    onChange={(event) =>
                                        patch({
                                            trade_in_benefit:
                                                event.target.value,
                                        })
                                    }
                                    placeholder="0"
                                    aria-invalid={Boolean(
                                        err('trade_in_benefit'),
                                    )}
                                />
                            </StockField>
                            <StockField
                                id={`${id}-direct-benefit`}
                                label="Прямая выгода, ₽"
                                error={err('direct_benefit')}
                            >
                                <Input
                                    id={`${id}-direct-benefit`}
                                    inputMode="numeric"
                                    value={form.data.direct_benefit}
                                    onChange={(event) =>
                                        patch({
                                            direct_benefit: event.target.value,
                                        })
                                    }
                                    placeholder="0"
                                    aria-invalid={Boolean(
                                        err('direct_benefit'),
                                    )}
                                />
                            </StockField>
                            <StockField
                                id={`${id}-rrp`}
                                label="РРЦ, ₽"
                                hint="Рекомендованная розничная цена: цена + трейд-ин + прямая выгода. Считается автоматически."
                            >
                                <Input
                                    id={`${id}-rrp`}
                                    readOnly
                                    tabIndex={-1}
                                    className="bg-muted/50"
                                    value={
                                        form.data.price.trim() === ''
                                            ? ''
                                            : (
                                                  rubles(form.data.price) +
                                                  rubles(
                                                      form.data
                                                          .trade_in_benefit,
                                                  ) +
                                                  rubles(
                                                      form.data.direct_benefit,
                                                  )
                                              ).toLocaleString('ru-RU', {
                                                  maximumFractionDigits: 2,
                                              })
                                    }
                                />
                            </StockField>

                            <StockField
                                id={`${id}-dealership`}
                                label="Автосалон"
                                error={err('dealership_name')}
                            >
                                <Input
                                    id={`${id}-dealership`}
                                    list={`${id}-dealerships`}
                                    value={form.data.dealership_name}
                                    onChange={(event) =>
                                        patch({
                                            dealership_name: event.target.value,
                                        })
                                    }
                                    placeholder="Название автосалона"
                                    autoComplete="off"
                                    aria-invalid={Boolean(
                                        err('dealership_name'),
                                    )}
                                />
                                <datalist id={`${id}-dealerships`}>
                                    {dealerships.map((name) => (
                                        <option key={name} value={name} />
                                    ))}
                                </datalist>
                            </StockField>
                            <StockField
                                id={`${id}-inner`}
                                label="№ на складе"
                                error={err('inner_id')}
                                hint="Если оставить пустым, платформа назначит номер сама."
                            >
                                <Input
                                    id={`${id}-inner`}
                                    value={form.data.inner_id}
                                    onChange={(event) =>
                                        patch({ inner_id: event.target.value })
                                    }
                                    aria-invalid={Boolean(err('inner_id'))}
                                />
                            </StockField>
                            <StockField
                                id={`${id}-key`}
                                label="№ ключа"
                                error={err('key_number')}
                            >
                                <Input
                                    id={`${id}-key`}
                                    value={form.data.key_number}
                                    onChange={(event) =>
                                        patch({
                                            key_number: event.target.value,
                                        })
                                    }
                                    placeholder="Укажите значение"
                                    aria-invalid={Boolean(err('key_number'))}
                                />
                            </StockField>
                            <StockField
                                id={`${id}-parking`}
                                label="Машиноместо"
                                error={err('parking_place')}
                            >
                                <Input
                                    id={`${id}-parking`}
                                    value={form.data.parking_place}
                                    onChange={(event) =>
                                        patch({
                                            parking_place: event.target.value,
                                        })
                                    }
                                    placeholder="Укажите значение"
                                    aria-invalid={Boolean(err('parking_place'))}
                                />
                            </StockField>

                            <StockField
                                id={`${id}-internal-note`}
                                label="Дополнительная информация"
                                className="sm:col-span-2"
                                error={err('internal_note')}
                                hint="Внутренние комментарии: на сайте не публикуются."
                            >
                                <Textarea
                                    id={`${id}-internal-note`}
                                    rows={4}
                                    value={form.data.internal_note}
                                    onChange={(event) =>
                                        patch({
                                            internal_note: event.target.value,
                                        })
                                    }
                                    placeholder="Введите текст"
                                />
                            </StockField>
                        </div>
                    </TabsContent>
                    <TabsContent value="car" className="mt-4 space-y-5">
                        <Section title="Автомобиль">
                            <div className="grid gap-x-6 gap-y-4 lg:grid-cols-3">
                                <div className="grid content-start gap-4">
                                    {isUsed && (
                                        <>
                                            <StockField
                                                id={`${id}-reg`}
                                                label="Гос. номер"
                                                error={err(
                                                    'registration_number',
                                                )}
                                            >
                                                <Input
                                                    id={`${id}-reg`}
                                                    value={
                                                        form.data
                                                            .registration_number
                                                    }
                                                    onChange={(event) =>
                                                        patch({
                                                            registration_number:
                                                                event.target.value.toUpperCase(),
                                                        })
                                                    }
                                                    placeholder="А123ВС77"
                                                />
                                            </StockField>
                                            <StockField
                                                id={`${id}-vin`}
                                                label="VIN"
                                                error={err('vin')}
                                            >
                                                <Input
                                                    id={`${id}-vin`}
                                                    value={form.data.vin}
                                                    maxLength={17}
                                                    onChange={(event) =>
                                                        patch({
                                                            vin: event.target.value.toUpperCase(),
                                                        })
                                                    }
                                                    aria-invalid={Boolean(
                                                        err('vin'),
                                                    )}
                                                />
                                            </StockField>
                                            <StockField
                                                id={`${id}-body-number`}
                                                label="Номер кузова"
                                                error={err('body_number')}
                                            >
                                                <Input
                                                    id={`${id}-body-number`}
                                                    value={
                                                        form.data.body_number
                                                    }
                                                    onChange={(event) =>
                                                        patch({
                                                            body_number:
                                                                event.target.value.toUpperCase(),
                                                        })
                                                    }
                                                />
                                            </StockField>
                                        </>
                                    )}
                                    <StockCombobox
                                        id={`${id}-mark`}
                                        label="Марка"
                                        required
                                        value={form.data.mark}
                                        options={markOptions}
                                        onChange={pickMark}
                                        disabled={catalogLocked}
                                        loading={busy.marks}
                                        searchPlaceholder="Поиск марки"
                                        error={err('mark')}
                                    />
                                    <StockCombobox
                                        id={`${id}-model`}
                                        label="Модель"
                                        required
                                        value={form.data.model}
                                        options={models.map((model) => ({
                                            value: model.url,
                                            label: model.name,
                                            hint: model.years ?? undefined,
                                        }))}
                                        onChange={pickModel}
                                        disabled={
                                            catalogLocked || !form.data.mark
                                        }
                                        loading={busy.models}
                                        searchPlaceholder="Поиск модели"
                                        error={err('model')}
                                    />
                                    <div
                                        className={
                                            isUsed
                                                ? 'grid grid-cols-2 gap-3'
                                                : 'grid'
                                        }
                                    >
                                        <StockCombobox
                                            id={`${id}-year`}
                                            label="Год выпуска"
                                            required
                                            value={form.data.year}
                                            options={years.map((year) => ({
                                                value: String(year),
                                                label: String(year),
                                            }))}
                                            onChange={pickYear}
                                            disabled={
                                                catalogLocked ||
                                                !form.data.model
                                            }
                                            loading={busy.years}
                                            searchable={false}
                                            error={err('year')}
                                        />
                                        {isUsed && (
                                            <StockField
                                                id={`${id}-mileage`}
                                                label="Пробег, км"
                                                required
                                                error={err('mileage_km')}
                                            >
                                                <Input
                                                    id={`${id}-mileage`}
                                                    inputMode="numeric"
                                                    value={form.data.mileage_km}
                                                    onChange={(event) =>
                                                        patch({
                                                            mileage_km:
                                                                event.target.value.replace(
                                                                    /\D/g,
                                                                    '',
                                                                ),
                                                        })
                                                    }
                                                    aria-invalid={Boolean(
                                                        err('mileage_km'),
                                                    )}
                                                />
                                            </StockField>
                                        )}
                                    </div>
                                    <StockCombobox
                                        id={`${id}-generation`}
                                        label="Поколение"
                                        required
                                        value={form.data.generation}
                                        options={generationOptions}
                                        onChange={(key) => pickGeneration(key)}
                                        disabled={
                                            catalogLocked || !form.data.year
                                        }
                                        loading={busy.bodies}
                                        searchable={false}
                                        error={err('series')}
                                    />
                                    <StockCombobox
                                        id={`${id}-body`}
                                        label="Кузов"
                                        required
                                        value={form.data.series}
                                        options={bodyOptions}
                                        onChange={(ref) =>
                                            pickSeries(
                                                ref,
                                                bodyOptions.find(
                                                    (item) =>
                                                        item.value === ref,
                                                )?.label ?? '',
                                            )
                                        }
                                        disabled={
                                            catalogLocked ||
                                            !form.data.generation
                                        }
                                        searchable={false}
                                    />
                                </div>

                                <div className="grid content-start gap-4">
                                    <StockCombobox
                                        id={`${id}-modification`}
                                        label="Модификация"
                                        required
                                        value={form.data.modification}
                                        options={trims.map((item) => ({
                                            value: item.key,
                                            label: item.label,
                                            hint: item.summary,
                                        }))}
                                        onChange={(key) =>
                                            pickModification(
                                                form.data.series,
                                                trims,
                                                key,
                                            )
                                        }
                                        disabled={!form.data.series}
                                        loading={busy.series}
                                        error={err('modification')}
                                    />
                                    <div className="grid grid-cols-2 gap-3">
                                        <StockField
                                            id={`${id}-gearbox`}
                                            label="КПП"
                                        >
                                            <Input
                                                id={`${id}-gearbox`}
                                                disabled
                                                value={spec(
                                                    trim,
                                                    'Коробка передач',
                                                )}
                                            />
                                        </StockField>
                                        <StockField
                                            id={`${id}-drive`}
                                            label="Привод"
                                        >
                                            <Input
                                                id={`${id}-drive`}
                                                disabled
                                                value={spec(trim, 'Привод')}
                                            />
                                        </StockField>
                                    </div>
                                    <div className="grid grid-cols-3 gap-3">
                                        <StockField
                                            id={`${id}-engine`}
                                            label="Двигатель"
                                        >
                                            <Input
                                                id={`${id}-engine`}
                                                disabled
                                                value={spec(trim, 'Двигатель')}
                                            />
                                        </StockField>
                                        <StockField
                                            id={`${id}-volume`}
                                            label="Объём"
                                        >
                                            <Input
                                                id={`${id}-volume`}
                                                disabled
                                                value={spec(
                                                    trim,
                                                    'Объём двигателя',
                                                )}
                                            />
                                        </StockField>
                                        <StockField
                                            id={`${id}-power`}
                                            label="Мощность"
                                        >
                                            <Input
                                                id={`${id}-power`}
                                                disabled
                                                value={spec(trim, 'Мощность')}
                                            />
                                        </StockField>
                                    </div>
                                    <StockCombobox
                                        id={`${id}-equipment`}
                                        label="Комплектация"
                                        value={form.data.equipment}
                                        options={equipments.map((item) => ({
                                            value: item.key,
                                            label: item.name,
                                            hint: item.options_count
                                                ? `${item.options_count} опций`
                                                : undefined,
                                        }))}
                                        onChange={(key) =>
                                            pickEquipment(form.data.series, key)
                                        }
                                        disabled={!form.data.modification}
                                        searchable={false}
                                        error={err('equipment')}
                                    />
                                    <StockField
                                        id={`${id}-options`}
                                        label="Опции"
                                        error={err('options')}
                                    >
                                        <Button
                                            id={`${id}-options`}
                                            type="button"
                                            variant="outline"
                                            onClick={() => setOptionsOpen(true)}
                                            className="w-full justify-between font-normal"
                                        >
                                            <span>
                                                Выбрано опций:{' '}
                                                {form.data.options.length}
                                            </span>
                                            {busy.options ? (
                                                <Spinner className="size-4" />
                                            ) : (
                                                <ListChecks className="size-4 opacity-60" />
                                            )}
                                        </Button>
                                    </StockField>
                                    <div className="grid grid-cols-2 gap-3">
                                        <StockCombobox
                                            id={`${id}-color`}
                                            label="Цвет"
                                            required
                                            value={form.data.color_id}
                                            options={colorOptions}
                                            onChange={(value) => {
                                                const color = STOCK_COLORS.find(
                                                    (item) => item.id === value,
                                                );

                                                patch({
                                                    color_id: value,
                                                    color_name:
                                                        color?.name ?? '',
                                                    color_swatch_hex:
                                                        color?.hex ?? '',
                                                });
                                                setError('color_name');
                                            }}
                                            searchable={false}
                                            error={err('color_name')}
                                        />
                                        <StockSelect
                                            id={`${id}-steering`}
                                            label="Руль"
                                            value={form.data.steering}
                                            options={options.steerings}
                                            onChange={(value) =>
                                                patch({ steering: value })
                                            }
                                        />
                                    </div>
                                    {isUsed && (
                                        <StockSelect
                                            id={`${id}-grade`}
                                            label="Состояние автомобиля"
                                            required
                                            value={form.data.condition_grade}
                                            options={options.condition_grades}
                                            onChange={(value) => {
                                                patch({
                                                    condition_grade: value,
                                                });
                                                setError('condition_grade');
                                            }}
                                            error={err('condition_grade')}
                                        />
                                    )}
                                    <div className="grid gap-2.5 pt-1">
                                        <CheckRow
                                            id={`${id}-certified`}
                                            label="Сертифицирован"
                                            checked={form.data.is_certified}
                                            onChange={(value) =>
                                                patch({ is_certified: value })
                                            }
                                        />
                                        <CheckRow
                                            id={`${id}-warranty`}
                                            label="На гарантии"
                                            checked={form.data.on_warranty}
                                            onChange={(value) =>
                                                patch({ on_warranty: value })
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="grid content-start gap-4">
                                    {isUsed && (
                                        <StockSelect
                                            id={`${id}-owners`}
                                            label="Количество владельцев"
                                            required
                                            value={form.data.owners_count}
                                            options={OWNERS}
                                            onChange={(value) => {
                                                patch({ owners_count: value });
                                                setError('owners_count');
                                            }}
                                            error={err('owners_count')}
                                        />
                                    )}
                                    {isUsed && (
                                        <StockField
                                            id={`${id}-sts`}
                                            label="СТС"
                                            error={err('sts_number')}
                                        >
                                            <Input
                                                id={`${id}-sts`}
                                                value={form.data.sts_number}
                                                onChange={(event) =>
                                                    patch({
                                                        sts_number:
                                                            event.target.value,
                                                    })
                                                }
                                            />
                                        </StockField>
                                    )}
                                    <StockSelect
                                        id={`${id}-pts-type`}
                                        label="Тип ПТС"
                                        value={form.data.pts_document_type}
                                        options={options.pts_types}
                                        onChange={(value) =>
                                            patch({ pts_document_type: value })
                                        }
                                        error={err('pts_document_type')}
                                    />
                                    <StockField
                                        id={`${id}-pts`}
                                        label="Номер ПТС"
                                        error={err('pts_number')}
                                    >
                                        <Input
                                            id={`${id}-pts`}
                                            value={form.data.pts_number}
                                            onChange={(event) =>
                                                patch({
                                                    pts_number:
                                                        event.target.value,
                                                })
                                            }
                                        />
                                    </StockField>
                                    <div className="grid gap-2.5 pt-1">
                                        <CheckRow
                                            id={`${id}-customs`}
                                            label="Не растаможен"
                                            checked={
                                                form.data.not_customs_cleared
                                            }
                                            onChange={(value) =>
                                                patch({
                                                    not_customs_cleared: value,
                                                })
                                            }
                                        />
                                        {isUsed && (
                                            <>
                                                <CheckRow
                                                    id={`${id}-no-mileage`}
                                                    label="Без пробега по РФ"
                                                    checked={
                                                        form.data
                                                            .no_mileage_in_ru
                                                    }
                                                    onChange={(value) =>
                                                        patch({
                                                            no_mileage_in_ru:
                                                                value,
                                                        })
                                                    }
                                                />
                                                <CheckRow
                                                    id={`${id}-registered`}
                                                    label="Стоит на учёте в РФ"
                                                    checked={
                                                        form.data
                                                            .registered_in_ru
                                                    }
                                                    onChange={(value) =>
                                                        patch({
                                                            registered_in_ru:
                                                                value,
                                                        })
                                                    }
                                                />
                                            </>
                                        )}
                                        <CheckRow
                                            id={`${id}-vat`}
                                            label="Доступно для покупки с НДС"
                                            checked={form.data.vat_available}
                                            onChange={(value) =>
                                                patch({ vat_available: value })
                                            }
                                        />
                                    </div>
                                </div>
                            </div>
                        </Section>

                        <Section title="Ссылка на объявление и адрес авто">
                            <div className="grid gap-4 md:grid-cols-2">
                                <StockField
                                    id={`${id}-source`}
                                    label="Ссылка на авто на своём сайте"
                                    error={err('source_url')}
                                >
                                    <Input
                                        id={`${id}-source`}
                                        type="url"
                                        placeholder="https://"
                                        value={form.data.source_url}
                                        onChange={(event) =>
                                            patch({
                                                source_url: event.target.value,
                                            })
                                        }
                                        aria-invalid={Boolean(
                                            err('source_url'),
                                        )}
                                    />
                                </StockField>
                                <StockField
                                    id={`${id}-address`}
                                    label="Адрес нахождения авто"
                                    error={err('location_address')}
                                >
                                    <Input
                                        id={`${id}-address`}
                                        value={form.data.location_address}
                                        onChange={(event) =>
                                            patch({
                                                location_address:
                                                    event.target.value,
                                            })
                                        }
                                    />
                                </StockField>
                            </div>
                        </Section>

                        <Section title="Описание">
                            <Textarea
                                id={`${id}-description`}
                                rows={7}
                                value={form.data.description}
                                onChange={(event) =>
                                    patch({ description: event.target.value })
                                }
                                placeholder="Состояние, комплектация, история обслуживания…"
                                aria-label="Описание"
                            />
                            <InputError message={err('description')} />
                        </Section>
                    </TabsContent>

                    <TabsContent value="media" className="mt-4 space-y-5">
                        <Section title="Фото">
                            <div className="space-y-4">
                                {edit && (
                                    <StockSavedPhotoGrid
                                        photos={edit.photos}
                                        onReorder={(orderedIds) =>
                                            router.put(
                                                photoRoutes.reorder.url(
                                                    edit.publicId,
                                                ),
                                                { photos: orderedIds },
                                                { preserveScroll: true },
                                            )
                                        }
                                        onRemove={(photoId) =>
                                            router.delete(
                                                photoRoutes.destroy.url({
                                                    vehicle: edit.publicId,
                                                    photo: photoId,
                                                }),
                                                { preserveScroll: true },
                                            )
                                        }
                                    />
                                )}
                                {isEdit ? (
                                    <>
                                        <StockPhotoUpload
                                            maxFiles={
                                                STOCK_PHOTO_MAX_FILES_SHOW
                                            }
                                            resetKey={uploadResetKey}
                                            onChange={setPendingUploads}
                                        />
                                        <InputError message={err('uploads')} />
                                        <Button
                                            type="button"
                                            disabled={
                                                pendingUploads.length === 0 ||
                                                photoUploading
                                            }
                                            onClick={uploadPendingPhotos}
                                        >
                                            {photoUploading && (
                                                <Spinner className="size-4" />
                                            )}
                                            Загрузить фото
                                        </Button>
                                    </>
                                ) : (
                                    <>
                                        <StockPhotoUpload
                                            maxFiles={
                                                STOCK_PHOTO_MAX_FILES_WIZARD
                                            }
                                            onChange={(uploads) =>
                                                patch({ uploads })
                                            }
                                        />
                                        <InputError message={err('uploads')} />
                                        <CheckRow
                                            id={`${id}-later`}
                                            label="Загрузить фото позже (сохранить как черновик)"
                                            checked={form.data.photos_later}
                                            onChange={(value) =>
                                                patch({ photos_later: value })
                                            }
                                        />
                                    </>
                                )}
                            </div>
                        </Section>
                        <Section title="Видео и панорама">
                            <div className="grid gap-4 md:grid-cols-2">
                                <StockField
                                    id={`${id}-video`}
                                    label="Ссылка на видео"
                                    error={err('video_url')}
                                >
                                    <Input
                                        id={`${id}-video`}
                                        type="url"
                                        placeholder="https://"
                                        value={form.data.video_url}
                                        onChange={(event) =>
                                            patch({
                                                video_url: event.target.value,
                                            })
                                        }
                                        aria-invalid={Boolean(err('video_url'))}
                                    />
                                </StockField>
                                <StockField
                                    id={`${id}-panorama`}
                                    label="Ссылка на панораму 360°"
                                    error={err('panorama_url')}
                                >
                                    <Input
                                        id={`${id}-panorama`}
                                        type="url"
                                        placeholder="https://"
                                        value={form.data.panorama_url}
                                        onChange={(event) =>
                                            patch({
                                                panorama_url:
                                                    event.target.value,
                                            })
                                        }
                                        aria-invalid={Boolean(
                                            err('panorama_url'),
                                        )}
                                    />
                                </StockField>
                            </div>
                        </Section>
                    </TabsContent>
                </Tabs>
            </div>

            <div className="sticky bottom-0 z-10 border-t bg-background/95 backdrop-blur">
                <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
                    <Button type="button" variant="ghost" asChild>
                        <Link href={cancelHref}>Отмена</Link>
                    </Button>
                    <Button type="submit" disabled={form.processing}>
                        {form.processing && <Spinner className="size-4" />}
                        Сохранить
                    </Button>
                </div>
            </div>

            <StockOptionsSheet
                open={optionsOpen}
                onOpenChange={setOptionsOpen}
                groups={optionGroups}
                sections={optionSections}
                selected={form.data.options}
                onChange={(selected) => patch({ options: selected })}
                loading={busy.options}
            />
        </form>
    );
}
