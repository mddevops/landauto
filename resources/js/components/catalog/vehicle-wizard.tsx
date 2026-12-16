import { Link, router, useForm } from '@inertiajs/react';
import type { PendingVisit } from '@inertiajs/core';
import { ArrowLeft, ArrowRight, Check, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import {
    GenerationList,
    MarkGrid,
    ModelGrid,
} from '@/components/catalog/catalog-grids';
import {
    offerPayload,
    TrimOfferPicker,
} from '@/components/catalog/trim-offer-picker';
import type { OfferPrices } from '@/components/catalog/trim-offer-picker';
import {
    allEquipmentKeys,
    photoDefaults,
    resolvePreviewColor,
    seriesYears,
} from '@/components/catalog/wizard-form';
import type {
    CustomColor,
    Picked,
    WizardForm,
} from '@/components/catalog/wizard-form';
import {
    customColorsIncomplete,
    PhotoStep,
} from '@/components/catalog/wizard-photo-step';
import { StepShell } from '@/components/catalog/wizard-parts';
import { SummaryStep } from '@/components/catalog/wizard-summary-step';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import type { RouteDefinition } from '@/wayfinder';
import type { VehicleCollection, WizardProps } from '@/types/catalog';

const STEPS = [
    'Марка',
    'Модель',
    'Кузов',
    'Направление',
    'Комплектации',
    'Итог',
] as const;

type Query = { mark?: string; model?: string; series?: string };

const FIELD_STEP: [RegExp, number][] = [
    [/^series/, 2],
    [/^(colors|gallery|primary_angle|custom_colors)/, 3],
    [/^offers/, 4],
    [/^(custom_name|collections|year)/, 5],
];

const LEAVE_TOAST_ID = 'vehicle-wizard-leave';

/** Catalog browse / partial reload — stay on create, never ask to leave. */
function isWizardInternalVisit(visit: PendingVisit): boolean {
    if (visit.prefetch) {
        return true;
    }

    // Mark → model → body: router.get(..., { only, preserveState, replace })
    if (visit.preserveState && visit.only.length > 0) {
        return true;
    }

    const nextPath = visit.url.pathname;
    const currentPath = window.location.pathname;

    if (nextPath === currentPath) {
        return true;
    }

    return (
        nextPath.endsWith('/vehicles/create') &&
        currentPath.endsWith('/vehicles/create')
    );
}

function askLeaveConfirm(onConfirm: () => void): void {
    toast.warning('Все введённые данные будут потеряны', {
        id: LEAVE_TOAST_ID,
        description: 'Продолжить выход из мастера?',
        position: 'top-left',
        duration: Infinity,
        closeButton: true,
        action: {
            label: 'Да',
            onClick: onConfirm,
        },
        cancel: {
            label: 'Нет',
            onClick: () => undefined,
        },
    });
}

function resumeVisit(visit: PendingVisit): void {
    router.visit(visit.url, {
        method: visit.method,
        data: visit.data,
        replace: visit.replace,
        preserveScroll: visit.preserveScroll,
        preserveState: visit.preserveState,
        only: visit.only,
        except: visit.except,
        headers: visit.headers,
    });
}

function readQuery(): Query {
    const params = new URLSearchParams(window.location.search);

    return {
        mark: params.get('mark') ?? undefined,
        model: params.get('model') ?? undefined,
        series: params.get('series') ?? undefined,
    };
}

/** The newest production year of the body is preselected; the customer may change it on the last step. */
function defaultYear(picked: Picked): string {
    const years = seriesYears(picked.series);

    return years.length > 0 ? String(years[0]) : '';
}

const STEP_PROMPTS = [
    'Выберите марку',
    'Выберите модель',
    'Выберите кузов',
    'Выберите направление и цвета',
    'Выберите комплектации',
    'Проверьте и добавьте',
] as const;

/** Chosen catalog path plus the prompt for the current step under the H1. */
function selectionPath(
    wizard: WizardProps,
    query: Query,
    picked: Picked | null,
    step: number,
): string[] {
    const chosen: string[] = [];
    const mark =
        wizard.models?.mark ??
        wizard.marks.find((item) => item.url === query.mark) ??
        picked?.series.mark ??
        null;

    if (mark) {
        chosen.push(mark.name);
    }

    const model =
        wizard.generations?.model ??
        wizard.models?.items.find((item) => item.url === query.model) ??
        picked?.series.model ??
        null;

    if (model) {
        chosen.push(model.name);
    }

    if (picked) {
        const body = [picked.series.generation.name, picked.series.name]
            .filter(Boolean)
            .join(' ');
        chosen.push(body || picked.series.title);
    }

    const prompt = STEP_PROMPTS[step] ?? STEP_PROMPTS[STEP_PROMPTS.length - 1];

    if (step <= 2) {
        return [...chosen.slice(0, step), prompt];
    }

    return [...chosen, prompt];
}

function useObjectUrl(file: File | null): string | null {
    const url = useMemo(
        () => (file ? URL.createObjectURL(file) : null),
        [file],
    );

    useEffect(
        () => () => {
            if (url) {
                URL.revokeObjectURL(url);
            }
        },
        [url],
    );

    return url;
}

/**
 * Add-vehicle wizard (ADR-010) for the customer Catalog and Sites. Steps 1–3 browse the
 * catalog through partial reloads; photos, trims and prices are collected client-side and
 * sent once. The server validates every catalog reference again.
 */
export function VehicleWizard({
    wizard,
    action,
    cancelHref,
    destination,
    withPrices,
    withYear = false,
    taken = [],
    collections,
    preselectedCollection = null,
    heading,
    eyebrow,
}: {
    wizard: WizardProps;
    action: RouteDefinition<'post'>;
    cancelHref: string;
    destination: string;
    withPrices: boolean;
    /** Ask for the model year of the vehicle (customer Catalog). */
    withYear?: boolean;
    taken?: string[];
    collections?: VehicleCollection[];
    preselectedCollection?: string | null;
    heading?: string;
    eyebrow?: string;
}) {
    const initialQuery = useMemo(readQuery, []);
    const [query, setQuery] = useState<Query>(initialQuery);
    const [step, setStep] = useState(() =>
        wizard.picked ? 3 : initialQuery.model ? 2 : initialQuery.mark ? 1 : 0,
    );
    const [loading, setLoading] = useState(false);
    const [prices, setPrices] = useState<OfferPrices>({});
    const [selected, setSelected] = useState<string[]>(() =>
        wizard.picked ? allEquipmentKeys(wizard.picked) : [],
    );
    /**
     * Custom colour Files must stay outside Inertia useForm: string-key setData
     * cloneDeep's the whole form and drops File instances.
     */
    const [customColors, setCustomColors] = useState<CustomColor[]>([]);
    const bypassLeaveGuard = useRef(false);
    const form = useForm<WizardForm>({
        series: wizard.picked?.series.ref ?? '',
        year: wizard.picked ? defaultYear(wizard.picked) : '',
        custom_name: '',
        ...(wizard.picked
            ? photoDefaults(wizard.picked)
            : {
                  colors: [],
                  gallery: [],
                  primary_angle: 'front_3_4_left' as const,
                  custom_colors: [],
              }),
        offers: [],
        collections:
            preselectedCollection &&
            collections?.some((c) => c.public_id === preselectedCollection)
                ? [preselectedCollection]
                : [],
    });
    const picked = wizard.picked;
    const top = useRef<HTMLDivElement>(null);
    const path = selectionPath(wizard, query, picked, step);
    const hasProgressRef = useRef(false);

    const hasProgress =
        step > 0 ||
        customColors.length > 0 ||
        form.data.custom_name.trim() !== '' ||
        form.data.collections.length > 0 ||
        Object.keys(prices).length > 0;

    hasProgressRef.current = hasProgress;

    useEffect(() => {
        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            if (!hasProgressRef.current || bypassLeaveGuard.current) {
                return;
            }

            event.preventDefault();
        };

        window.addEventListener('beforeunload', onBeforeUnload);

        const removeBefore = router.on('before', (event) => {
            if (bypassLeaveGuard.current || !hasProgressRef.current) {
                return;
            }

            const visit = event.detail.visit;

            if (isWizardInternalVisit(visit)) {
                return;
            }

            // Async toast — block navigation until the user confirms.
            event.preventDefault();
            askLeaveConfirm(() => {
                bypassLeaveGuard.current = true;
                resumeVisit(visit);
            });
        });

        return () => {
            window.removeEventListener('beforeunload', onBeforeUnload);
            removeBefore();
            toast.dismiss(LEAVE_TOAST_ID);
        };
    }, []);

    const go = (next: number) => {
        setStep(next);
        top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const browse = (
        next: Query,
        only: string[],
        nextStep: number,
        onPicked?: (picked: Picked) => void,
    ) => {
        setLoading(true);
        setQuery(next);
        router.get(window.location.pathname, next, {
            only,
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onSuccess: (page) => {
                const value = (page.props as unknown as WizardProps).picked;

                if (onPicked && value) {
                    onPicked(value);
                }

                go(nextStep);
            },
            onFinish: () => setLoading(false),
        });
    };

    const pickSeries = (ref: string) => {
        if (ref === picked?.series.ref) {
            go(3);

            return;
        }

        browse(
            { ...query, series: ref },
            ['picked', 'options', 'characteristics'],
            3,
            (value) => {
                form.setData((data) => ({
                    ...data,
                    series: value.series.ref,
                    year: defaultYear(value),
                    ...photoDefaults(value),
                }));
                setCustomColors([]);
                setSelected(allEquipmentKeys(value));
                setPrices({});
            },
        );
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        bypassLeaveGuard.current = true;
        form.transform((data) => {
            const { year, custom_colors: _ignored, ...rest } = data;

            return {
                ...rest,
                ...(withYear && year !== '' ? { year } : {}),
                custom_colors: customColors.map(
                    ({ name, hex, position, photo }) => ({
                        name,
                        hex,
                        position,
                        photo,
                    }),
                ),
                offers: offerPayload(selected, prices, withPrices),
            };
        });
        form.submit(action, {
            forceFormData: true,
            onError: (errors) => {
                bypassLeaveGuard.current = false;
                const first = Object.keys(errors)[0] ?? '';
                const target = FIELD_STEP.find(([pattern]) =>
                    pattern.test(first),
                );

                if (target) {
                    go(target[1]);
                }
            },
            onCancel: () => {
                bypassLeaveGuard.current = false;
            },
        });
    };

    const canOpen = (index: number): boolean =>
        index === 0 ||
        (index === 1 && wizard.models !== null && query.mark !== undefined) ||
        (index === 2 &&
            wizard.generations !== null &&
            query.model !== undefined) ||
        (index >= 3 && picked !== null);

    const photoCount =
        form.data.colors.length +
        form.data.gallery.length +
        customColors.length;
    const customIncomplete = step === 3 && customColorsIncomplete(customColors);
    const angleLabel =
        wizard.angles.find((angle) => angle.value === form.data.primary_angle)
            ?.label ?? '';
    const resolvedPreview = picked
        ? resolvePreviewColor(picked, form.data, null, customColors)
        : null;
    const customPreviewFile =
        resolvedPreview?.kind === 'custom' ? resolvedPreview.file : null;
    const customPreviewUrl = useObjectUrl(customPreviewFile);
    const preview =
        resolvedPreview === null
            ? null
            : resolvedPreview.kind === 'custom'
              ? customPreviewUrl
                  ? {
                        url: customPreviewUrl,
                        real: true as const,
                    }
                  : null
              : {
                    url: resolvedPreview.url,
                    real: resolvedPreview.kind === 'library',
                };

    return (
        <form onSubmit={submit} className="flex min-w-0 flex-1 flex-col">
            <div ref={top} className="scroll-mt-4" />
            {(heading || eyebrow) && (
                <header className="space-y-1 px-4 pt-4 sm:px-6 sm:pt-6">
                    {eyebrow && (
                        <p className="truncate text-sm text-muted-foreground">
                            {eyebrow}
                        </p>
                    )}
                    {heading && (
                        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                            {heading}
                        </h1>
                    )}
                    <p
                        className="flex flex-wrap items-center gap-1 pt-1 text-sm text-muted-foreground"
                        aria-label="Шаг выбора"
                    >
                        {path.map((part, index) => (
                            <span
                                key={`${part}-${index}`}
                                className="inline-flex items-center gap-1"
                            >
                                {index > 0 && (
                                    <ChevronRight
                                        className="size-3.5 shrink-0 opacity-60"
                                        aria-hidden="true"
                                    />
                                )}
                                <span
                                    className={cn(
                                        index === path.length - 1 &&
                                            'font-medium text-foreground',
                                    )}
                                >
                                    {part}
                                </span>
                            </span>
                        ))}
                    </p>
                </header>
            )}
            <Stepper step={step} canOpen={canOpen} onOpen={go} />

            <div className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
                {step === 0 && (
                    <MarkGrid
                        marks={wizard.marks}
                        selected={(mark) => mark.url === query.mark}
                        onSelect={(mark) =>
                            mark.url === query.mark && wizard.models
                                ? go(1)
                                : browse({ mark: mark.url }, ['models'], 1)
                        }
                    />
                )}

                {step === 1 && wizard.models && (
                    <ModelGrid
                        models={wizard.models.items}
                        selected={(model) => model.url === query.model}
                        onSelect={(model) =>
                            model.url === query.model && wizard.generations
                                ? go(2)
                                : browse(
                                      {
                                          mark: query.mark,
                                          model: model.url,
                                      },
                                      ['generations'],
                                      2,
                                  )
                        }
                    />
                )}

                {step === 2 && wizard.generations && (
                    <div className="flex flex-col gap-3">
                        <GenerationList
                            generations={wizard.generations.items}
                            showMedia
                            selected={(series) =>
                                series.ref === picked?.series.ref
                            }
                            disabled={(series) =>
                                taken.includes(series.ref)
                                    ? `${series.name} — уже есть на сайте`
                                    : null
                            }
                            onSelect={(series) => pickSeries(series.ref)}
                        />
                        {taken.length > 0 && (
                            <p className="mx-auto max-w-4xl text-xs text-muted-foreground">
                                Кузова, которые уже есть на сайте, недоступны
                                для выбора.
                            </p>
                        )}
                    </div>
                )}

                {step === 3 && picked && (
                    <PhotoStep
                        picked={picked}
                        angles={wizard.angles}
                        data={form.data}
                        setData={form.setData}
                        customColors={customColors}
                        onCustomColorsChange={setCustomColors}
                        errors={form.errors as Record<string, string>}
                    />
                )}

                {step === 4 && picked && (
                    <StepShell
                        title="Комплектации и цены"
                        description={
                            withPrices
                                ? 'По умолчанию выбраны все. Уберите лишние и укажите цены — иначе будет «Цена по запросу».'
                                : 'По умолчанию выбраны все. Уберите лишние. Цены укажет сотрудник с правом на цены.'
                        }
                    >
                        <TrimOfferPicker
                            trims={picked.trims}
                            options={wizard.options}
                            characteristics={wizard.characteristics}
                            selected={selected}
                            onSelectedChange={setSelected}
                            prices={prices}
                            onPricesChange={setPrices}
                            withPrices={withPrices}
                            errors={form.errors as Record<string, string>}
                        />
                    </StepShell>
                )}

                {step === 5 && picked && (
                    <SummaryStep
                        picked={picked}
                        data={form.data}
                        setData={form.setData}
                        customColors={customColors}
                        errors={form.errors as Record<string, string>}
                        selected={selected}
                        prices={prices}
                        withPrices={withPrices}
                        withYear={withYear}
                        collections={collections}
                        destination={destination}
                        angleLabel={angleLabel}
                        photoCount={photoCount}
                    />
                )}
            </div>

            <footer className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
                {picked ? (
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        {preview && (
                            <span className="hidden h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted sm:flex">
                                <img
                                    src={preview.url}
                                    alt=""
                                    className="size-full object-contain"
                                />
                            </span>
                        )}
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                                {picked.series.title}
                                {withYear && form.data.year !== ''
                                    ? `, ${form.data.year}`
                                    : ''}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                                {customIncomplete
                                    ? 'У своих цветов нужны название и фото.'
                                    : `Фото: ${photoCount} · Комплектаций: ${selected.length}`}
                            </p>
                        </div>
                    </div>
                ) : (
                    <p className="flex-1 text-sm text-muted-foreground">
                        Шаг {step + 1} из {STEPS.length}
                        {path.length > 0 ? ` · ${path.join(' · ')}` : ''}
                    </p>
                )}
                <div className="flex gap-2">
                    {step === 0 ? (
                        <Button type="button" variant="outline" asChild>
                            <Link
                                href={cancelHref}
                                onClick={(event) => {
                                    if (!hasProgress) {
                                        bypassLeaveGuard.current = true;

                                        return;
                                    }

                                    event.preventDefault();
                                    askLeaveConfirm(() => {
                                        bypassLeaveGuard.current = true;
                                        router.visit(cancelHref);
                                    });
                                }}
                            >
                                Отмена
                            </Link>
                        </Button>
                    ) : (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => go(step - 1)}
                        >
                            <ArrowLeft aria-hidden="true" />
                            Назад
                        </Button>
                    )}
                    {step < STEPS.length - 1 ? (
                        <Button
                            key="next"
                            type="button"
                            disabled={
                                !canOpen(step + 1) ||
                                loading ||
                                customIncomplete
                            }
                            onClick={() => go(step + 1)}
                        >
                            {loading && <Spinner />}
                            Далее
                            <ArrowRight aria-hidden="true" />
                        </Button>
                    ) : (
                        <Button
                            key="submit"
                            type="submit"
                            disabled={form.processing || !picked}
                        >
                            {form.processing ? (
                                <Spinner />
                            ) : (
                                <Check aria-hidden="true" />
                            )}
                            Добавить
                        </Button>
                    )}
                </div>
            </footer>
        </form>
    );
}

function Stepper({
    step,
    canOpen,
    onOpen,
}: {
    step: number;
    canOpen: (index: number) => boolean;
    onOpen: (index: number) => void;
}) {
    return (
        <nav aria-label="Шаги мастера" className="border-b px-4 py-3 sm:px-6">
            <ol className="flex gap-1 overflow-x-auto">
                {STEPS.map((label, index) => {
                    const done = index < step;
                    const current = index === step;

                    return (
                        <li
                            key={label}
                            className="flex shrink-0 items-center gap-1"
                        >
                            <button
                                type="button"
                                disabled={!canOpen(index)}
                                aria-current={current ? 'step' : undefined}
                                onClick={() => onOpen(index)}
                                className={cn(
                                    'flex items-center gap-2 rounded-full px-2.5 py-1.5 text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50',
                                    current
                                        ? 'bg-primary/10 font-medium text-foreground'
                                        : 'text-muted-foreground hover:bg-accent',
                                )}
                            >
                                <span
                                    className={cn(
                                        'flex size-6 items-center justify-center rounded-full border text-xs',
                                        current &&
                                            'border-primary bg-primary text-primary-foreground',
                                        done && 'border-primary text-primary',
                                    )}
                                >
                                    {done ? (
                                        <Check
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        index + 1
                                    )}
                                </span>
                                {label}
                            </button>
                            {index < STEPS.length - 1 && (
                                <span
                                    className="h-px w-4 bg-border"
                                    aria-hidden="true"
                                />
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
