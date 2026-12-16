import { Head } from '@inertiajs/react';
import { VehicleWizard } from '@/components/catalog/vehicle-wizard';
import { dashboard } from '@/routes';
import { index, store } from '@/routes/sites/vehicles';
import type { WizardProps } from '@/types/catalog';

type CreateVehicleProps = WizardProps & {
    site: { public_id: string; name: string };
    taken: string[];
    can: { editPrices: boolean };
};

export default function CreateVehicle({
    site,
    taken,
    can,
    ...wizard
}: CreateVehicleProps) {
    return (
        <>
            <Head title={`Добавить автомобиль — ${site.name}`} />
            <main className="flex min-w-0 flex-1 flex-col">
                <VehicleWizard
                    wizard={wizard}
                    action={store(site.public_id)}
                    cancelHref={index.url(site.public_id)}
                    destination={`на сайт «${site.name}»`}
                    withPrices={can.editPrices}
                    taken={taken}
                    eyebrow={site.name}
                    heading="Добавить автомобиль"
                />
            </main>
        </>
    );
}

CreateVehicle.layout = {
    breadcrumbs: [{ title: 'Сайты', href: dashboard() }],
};
