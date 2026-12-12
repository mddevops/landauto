import { Head, Link } from '@inertiajs/react';
import { Car, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    autoCount,
    CollectionsPanel,
    collectionIcon,
} from '@/components/catalog/collections-panel';
import { VehiclesTable } from '@/components/catalog/vehicles-table';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes';
import { create, index } from '@/routes/workspace/vehicles';
import type { VehicleCard, VehicleCollection } from '@/types/catalog';

type IndexProps = {
    vehicles: VehicleCard[];
    collections: VehicleCollection[];
    sites: { public_id: string; name: string }[];
};

export default function WorkspaceVehicles({
    vehicles,
    collections,
    sites,
}: IndexProps) {
    const [collectionId, setCollectionId] = useState<string | null>(null);
    const current =
        collections.find((item) => item.public_id === collectionId) ?? null;

    const scoped = useMemo(
        () =>
            current === null
                ? vehicles
                : vehicles.filter((vehicle) =>
                      vehicle.collections.includes(current.public_id),
                  ),
        [vehicles, current],
    );
    const published = scoped.filter((vehicle) => vehicle.status).length;

    return (
        <>
            <Head title="Каталог автомобилей" />
            <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
                <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="space-y-1">
                        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                            Каталог автомобилей
                        </h1>
                        <p className="max-w-2xl text-sm text-muted-foreground">
                            Ваши автомобили с фото, комплектациями и ценами.
                            Отсюда их можно добавлять на любые сайты — на сайт
                            попадает копия.
                        </p>
                    </div>
                    <Button asChild>
                        <Link
                            href={create({
                                query: current
                                    ? { collection: current.public_id }
                                    : undefined,
                            })}
                        >
                            <Plus aria-hidden="true" />
                            Добавить автомобиль
                        </Link>
                    </Button>
                </header>

                <div className="grid items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
                    <CollectionsPanel
                        collections={collections}
                        totalCount={vehicles.length}
                        selected={collectionId}
                        onSelect={setCollectionId}
                    />

                    <section
                        aria-label="Автомобили"
                        className="flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground shadow-xs"
                    >
                        {vehicles.length === 0 ? (
                            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-10 text-center">
                                <Car
                                    className="size-8 text-muted-foreground"
                                    aria-hidden="true"
                                />
                                <p className="font-medium">
                                    В Каталоге пока нет автомобилей
                                </p>
                                <p className="max-w-md text-sm text-muted-foreground">
                                    Выберите марку, модель и кузов из каталога
                                    auto.ru, отметьте цвета, фото и комплектации
                                    с ценами.
                                </p>
                                <Button asChild>
                                    <Link href={create()}>
                                        <Plus aria-hidden="true" />
                                        Добавить автомобиль
                                    </Link>
                                </Button>
                            </div>
                        ) : (
                            <>
                                <div className="flex items-center gap-3">
                                    <span
                                        aria-hidden="true"
                                        className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-2xl leading-none"
                                    >
                                        {current ? (
                                            collectionIcon(current)
                                        ) : (
                                            <Car className="size-5" />
                                        )}
                                    </span>
                                    <div className="min-w-0">
                                        <h2 className="truncate text-xl font-semibold">
                                            {current?.name ?? 'Все автомобили'}
                                        </h2>
                                        <p className="text-sm text-muted-foreground">
                                            {autoCount(scoped.length)} ·
                                            опубликовано: {published}
                                        </p>
                                    </div>
                                </div>
                                <VehiclesTable
                                    key={collectionId ?? 'all'}
                                    vehicles={scoped}
                                    collections={collections}
                                    sites={sites}
                                    currentCollection={current}
                                />
                            </>
                        )}
                    </section>
                </div>
            </main>
        </>
    );
}

WorkspaceVehicles.layout = {
    breadcrumbs: [
        { title: 'Сайты', href: dashboard() },
        { title: 'Каталог автомобилей', href: index() },
    ],
};
