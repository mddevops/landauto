import { Head } from '@inertiajs/react';
import { StockForm } from '@/components/stock/stock-form';
import type { StockFormOptions } from '@/components/stock/stock-form';
import type { OptionGroup } from '@/components/stock/stock-options-sheet';
import { dashboard } from '@/routes';
import { index, show as showRoute, update } from '@/routes/workspace/stock';

type Choice = { value: string; label: string };

type StockPhoto = {
    public_id: string;
    url: string;
    original_name: string;
};

type StockDetail = {
    public_id: string;
    title: string;
    condition: 'new' | 'used';
    status: string;
    photos: StockPhoto[];
};

type FormValues = Record<string, string | boolean | string[] | number | null>;

type Props = {
    vehicle: StockDetail;
    form: FormValues;
    condition: 'new' | 'used';
    options: StockFormOptions;
    option_groups: OptionGroup[];
    dealerships: string[];
    status_options: Choice[];
};

export default function ShowStockVehicle({
    vehicle,
    form,
    condition,
    options,
    option_groups,
    dealerships,
    status_options,
}: Props) {
    return (
        <>
            <Head title={vehicle.title} />
            <main className="flex min-w-0 flex-1 flex-col">
                <StockForm
                    key={vehicle.public_id}
                    condition={condition}
                    options={options}
                    optionGroups={option_groups}
                    dealerships={dealerships}
                    action={update(vehicle.public_id)}
                    cancelHref={index.url()}
                    edit={{
                        publicId: vehicle.public_id,
                        title: vehicle.title,
                        status: vehicle.status,
                        statusOptions: status_options,
                        photos: vehicle.photos,
                        initial: form,
                    }}
                />
            </main>
        </>
    );
}

ShowStockVehicle.layout = (props: Props) => ({
    breadcrumbs: [
        { title: 'Все сайты', href: dashboard() },
        { title: 'Склад', href: index() },
        {
            title: props.vehicle.title,
            href: showRoute(props.vehicle.public_id),
        },
    ],
});
