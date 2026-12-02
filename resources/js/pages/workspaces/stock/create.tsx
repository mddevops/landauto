import { Head } from '@inertiajs/react';
import { StockForm } from '@/components/stock/stock-form';
import type { StockFormOptions } from '@/components/stock/stock-form';
import type { OptionGroup } from '@/components/stock/stock-options-sheet';
import { dashboard } from '@/routes';
import { index, store } from '@/routes/workspace/stock';

type Props = {
    condition: 'new' | 'used';
    options: StockFormOptions;
    option_groups: OptionGroup[];
    dealerships: string[];
};

export default function CreateStockVehicle({
    condition,
    options,
    option_groups,
    dealerships,
}: Props) {
    return (
        <>
            <Head
                title={
                    condition === 'new'
                        ? 'Добавить новый авто'
                        : 'Добавить авто с пробегом'
                }
            />
            <main className="flex min-w-0 flex-1 flex-col">
                <StockForm
                    key={condition}
                    condition={condition}
                    options={options}
                    optionGroups={option_groups}
                    dealerships={dealerships}
                    action={store()}
                    cancelHref={index.url()}
                />
            </main>
        </>
    );
}

CreateStockVehicle.layout = {
    breadcrumbs: [
        { title: 'Все сайты', href: dashboard() },
        { title: 'Склад', href: index() },
        { title: 'Добавить', href: '#' },
    ],
};
