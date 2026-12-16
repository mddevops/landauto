import { Head } from '@inertiajs/react';
import { VehicleWizard } from '@/components/catalog/vehicle-wizard';
import { dashboard } from '@/routes';
import { index, store } from '@/routes/workspace/vehicles';
import type { VehicleCollection, WizardProps } from '@/types/catalog';

type CreateWorkspaceVehicleProps = WizardProps & {
    collections: VehicleCollection[];
    preselectedCollection: string | null;
};

export default function CreateWorkspaceVehicle({
    collections,
    preselectedCollection,
    ...wizard
}: CreateWorkspaceVehicleProps) {
    return (
        <>
            <Head title="Добавить в Каталог" />
            <main className="flex min-w-0 flex-1 flex-col">
                <VehicleWizard
                    wizard={wizard}
                    action={store()}
                    cancelHref={index.url()}
                    destination="в ваш Каталог; на сайты его можно скопировать потом"
                    withPrices
                    withYear
                    collections={collections}
                    preselectedCollection={preselectedCollection}
                    heading="Добавить автомобиль"
                />
            </main>
        </>
    );
}

CreateWorkspaceVehicle.layout = {
    breadcrumbs: [
        { title: 'Сайты', href: dashboard() },
        { title: 'Каталог автомобилей', href: index() },
    ],
};
