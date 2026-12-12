import type { ReactNode } from 'react';

export function StepShell({
    title,
    description,
    aside,
    children,
}: {
    title: string;
    description: string;
    aside?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section
            className="flex flex-col gap-5"
            aria-labelledby="wizard-step-title"
        >
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1">
                    <h2
                        id="wizard-step-title"
                        className="text-xl font-semibold tracking-tight"
                    >
                        {title}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        {description}
                    </p>
                </div>
                {aside}
            </div>
            {children}
        </section>
    );
}

/** Titled block of a wizard step (photos, own colours, gallery…). */
export function Block({
    id,
    title,
    description,
    icon,
    action,
    children,
}: {
    id: string;
    title: string;
    description?: string;
    icon?: ReactNode;
    action?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section
            className="flex flex-col gap-3"
            aria-labelledby={`${id}-title`}
        >
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                    <h3
                        id={`${id}-title`}
                        className="flex items-center gap-2 font-medium"
                    >
                        {icon}
                        {title}
                    </h3>
                    {description && (
                        <p className="text-sm text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
                {action}
            </div>
            {children}
        </section>
    );
}
