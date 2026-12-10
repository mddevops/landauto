import { Link, usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSplitLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { name } = usePage().props;

    return (
        <div className="grid min-h-svh lg:grid-cols-2">
            <div className="flex flex-col gap-4 p-6 md:p-10">
                <Link
                    href={home()}
                    className="flex w-fit items-center gap-2 font-medium"
                >
                    <AppLogoIcon className="size-8" />
                    <span className="truncate">{name}</span>
                </Link>
                <div className="flex flex-1 items-center justify-center">
                    <div className="w-full max-w-xs space-y-6">
                        <div className="flex flex-col items-start gap-2 text-left sm:items-center sm:text-center">
                            <h1 className="text-xl font-medium">{title}</h1>
                            {description ? (
                                <p className="text-sm text-balance text-muted-foreground">
                                    {description}
                                </p>
                            ) : null}
                        </div>
                        {children}
                    </div>
                </div>
            </div>
            <div
                className="relative hidden overflow-hidden bg-[#f0eef8] lg:block dark:bg-[#1b1429]"
                aria-hidden="true"
            >
                <img
                    src="/images/auth/login-light.webp"
                    alt=""
                    className="absolute inset-0 size-full object-cover object-center dark:hidden"
                />
                <img
                    src="/images/auth/login-dark.webp"
                    alt=""
                    className="absolute inset-0 hidden size-full object-cover object-center dark:block"
                />
            </div>
        </div>
    );
}
