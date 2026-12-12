import { Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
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
    previewPhoto,
    seriesYears,
} from '@/components/catalog/wizard-form';
import type { Picked, WizardForm } from '@/components/catalog/wizard-form';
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
                setSelected(allEquipmentKeys(value));
                setPrices({});
            },
        );
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.transform((data) => {
            const { year, custom_colors: customColors, ...rest } = data;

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
                const first = Object.keys(errors)[0] ?? '';
                const target = FIELD_STEP.find(([pattern]) =>
                    pattern.test(first),
                );

                if (target) {
                    go(target[1]);
                }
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
        form.data.custom_colors.length;
    const customIncomplete =
        step === 3 && customColorsIncomplete(form.data.custom_colors);
    const angleLabel =
        wizard.angles.find((angle) => angle.value === form.data.primary_angle)
            ?.label ?? '';
    const preview = picked ? previewPhoto(picked, form.data) : null;

    return (
        <form onSubmit={submit} className="flex min-w-0 flex-1 flex-col">
            <div ref={top} className="scroll-mt-4" />
            <Stepper step={step} canOpen={canOpen} onOpen={go} />

            <div className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
                {step === 0 && (
                    <StepShell
                        title="Выберите марку"
                        description="Начните вводить название, отфильтруйте по стране или выберите из популярных."
                    >
                        <MarkGrid
                            marks={wizard.marks}
                            selected={(mark) => mark.url === query.mark}
                            onSelect={(mark) =>
                                mark.url === query.mark && wizard.models
                                    ? go(1)
                                    : browse({ mark: mark.url }, ['models'], 1)
                            }
                        />
                    </StepShell>
                )}

                {step === 1 && wizard.models && (
                    <StepShell
                        title={`Модель ${wizard.models.mark.name}`}
                        description="Выберите модель. Можно отфильтровать по году выпуска."
                    >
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
                    </StepShell>
                )}

                {step === 2 && wizard.generations && (
                    <StepShell
                        title={`Поколение и кузов ${wizard.generations.model.name}`}
                        description="Значки показывают, сколько цветов и фото уже есть в медиатеке."
                    >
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
                            <p className="text-xs text-muted-foreground">
                                Кузова, которые уже есть на сайте, недоступны
                                для выбора.
                            </p>
                        )}
                    </StepShell>
                )}

                {step === 3 && picked && (
                    <PhotoStep
                        picked={picked}
                        angles={wizard.angles}
                        data={form.data}
                        setData={form.setData}
                        errors={form.errors as Record<string, string>}
                    />
                )}

                {step === 4 && picked && (
                    <StepShell
                        title="Комплектации и цены"
                        description={
                            withPrices
                                ? 'По умолчанию выбраны все комплектации. Уберите лишние и при желании укажите цены — иначе будет «Цена по запросу».'
                                : 'По умолчанию выбраны все комплектации. Уберите лишние. Цены укажет сотрудник с правом на цены.'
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
                    </p>
                )}
                <div className="flex gap-2">
                    {step === 0 ? (
                        <Button type="button" variant="outline" asChild>
                            <Link href={cancelHref}>Отмена</Link>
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
