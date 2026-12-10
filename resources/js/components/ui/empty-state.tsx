import { Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { createElement } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type EmptyStateAction = {
    label: string;
    onClick?: () => void;
    href?: string;
};

type EmptyStateProps = {
    title: string;
    description: string;
    icons?: LucideIcon[];
    action?: EmptyStateAction;
    className?: string;
};

export function EmptyState({
    title,
    description,
    icons = [],
    action,
    className,
}: EmptyStateProps) {
    return (
        <div
            className={cn(
                'border-border bg-background text-center hover:border-border/80',
                'w-full max-w-[620px] rounded-xl border-2 border-dashed p-14',
                'group transition duration-500 hover:bg-muted/50 hover:duration-200',
                className,
            )}
        >
            <div className="isolate flex justify-center">
                {icons.length === 3 ? (
                    <>
                        <div className="relative top-1.5 left-2.5 grid size-12 -rotate-6 place-items-center rounded-xl bg-background shadow-lg ring-1 ring-border transition duration-500 group-hover:-translate-x-5 group-hover:-translate-y-0.5 group-hover:-rotate-12 group-hover:duration-200">
                            {createElement(icons[0], {
                                className: 'size-6 text-muted-foreground',
                                'aria-hidden': true,
                            })}
                        </div>
                        <div className="relative z-10 grid size-12 place-items-center rounded-xl bg-background shadow-lg ring-1 ring-border transition duration-500 group-hover:-translate-y-0.5 group-hover:duration-200">
                            {createElement(icons[1], {
                                className: 'size-6 text-muted-foreground',
                                'aria-hidden': true,
                            })}
                        </div>
                        <div className="relative top-1.5 right-2.5 grid size-12 rotate-6 place-items-center rounded-xl bg-background shadow-lg ring-1 ring-border transition duration-500 group-hover:translate-x-5 group-hover:-translate-y-0.5 group-hover:rotate-12 group-hover:duration-200">
                            {createElement(icons[2], {
                                className: 'size-6 text-muted-foreground',
                                'aria-hidden': true,
                            })}
                        </div>
                    </>
                ) : (
                    <div className="grid size-12 place-items-center rounded-xl bg-background shadow-lg ring-1 ring-border transition duration-500 group-hover:-translate-y-0.5 group-hover:duration-200">
                        {icons[0]
                            ? createElement(icons[0], {
                                  className: 'size-6 text-muted-foreground',
                                  'aria-hidden': true,
                              })
                            : null}
                    </div>
                )}
            </div>
            <h2 className="mt-6 font-medium text-foreground">{title}</h2>
            <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">
                {description}
            </p>
            {action ? (
                action.href ? (
                    <Button
                        asChild
                        variant="outline"
                        className="mt-4 shadow-sm active:shadow-none"
                    >
                        <Link href={action.href}>{action.label}</Link>
                    </Button>
                ) : (
                    <Button
                        type="button"
                        onClick={action.onClick}
                        variant="outline"
                        className="mt-4 shadow-sm active:shadow-none"
                    >
                        {action.label}
                    </Button>
                )
            ) : null}
        </div>
    );
}
