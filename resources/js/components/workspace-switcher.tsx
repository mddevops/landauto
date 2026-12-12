import { Link, router, usePage } from '@inertiajs/react';
import { Check, ChevronsUpDown, Plus, Settings } from 'lucide-react';
import { useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import WorkspaceContextController from '@/actions/App/Http/Controllers/WorkspaceContextController';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { edit as workspaceSettings } from '@/routes/workspace/settings';
import { create as createWorkspace } from '@/routes/workspaces';
import type { WorkspaceSummary } from '@/types';

export function WorkspaceSwitcher() {
    const { workspace } = usePage().props;
    const { isMobile, state } = useSidebar();
    const collapsed = !isMobile && state === 'collapsed';
    const [switchingTo, setSwitchingTo] = useState<string | null>(null);
    const current = workspace.current;

    if (!current) {
        return null;
    }

    const canManage = workspace.permissions.includes('edit_workspace');
    const scrollList = workspace.available.length > 10;

    const switchWorkspace = (selected: WorkspaceSummary) => {
        if (switchingTo || selected.public_id === current.public_id) {
            return;
        }

        setSwitchingTo(selected.public_id);
        router.post(
            WorkspaceContextController.update.url(selected.public_id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setSwitchingTo(null),
            },
        );
    };

    return (
        <SidebarMenu aria-label="Переключатель рабочих пространств">
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            tooltip="Сменить рабочее пространство"
                            aria-label={`Сменить рабочее пространство. Текущее: ${current.name}`}
                            aria-busy={switchingTo !== null}
                            disabled={switchingTo !== null}
                            className="group-data-[collapsible=icon]:justify-center"
                        >
                            <div className="flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden">
                                <AppLogoIcon
                                    className="size-8"
                                    aria-hidden="true"
                                />
                            </div>
                            <span className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                                <span className="truncate text-xs text-muted-foreground">
                                    Пространство
                                </span>
                                <span className="truncate font-medium">
                                    {current.name}
                                </span>
                            </span>
                            {switchingTo ? (
                                <Spinner className="ml-auto group-data-[collapsible=icon]:hidden" />
                            ) : (
                                <ChevronsUpDown
                                    className="ml-auto size-4 group-data-[collapsible=icon]:hidden"
                                    aria-hidden="true"
                                />
                            )}
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="flex w-(--radix-dropdown-menu-trigger-width) min-w-56 flex-col overflow-hidden rounded-lg p-0"
                        align="start"
                        side={collapsed ? 'right' : 'bottom'}
                    >
                        <div
                            className={cn(
                                'p-1',
                                scrollList && 'max-h-80 overflow-y-auto',
                            )}
                        >
                            {workspace.available.map((availableWorkspace) => {
                                const isCurrent =
                                    availableWorkspace.public_id ===
                                    current.public_id;

                                return (
                                    <DropdownMenuItem
                                        key={availableWorkspace.public_id}
                                        disabled={
                                            isCurrent || switchingTo !== null
                                        }
                                        onSelect={() =>
                                            switchWorkspace(availableWorkspace)
                                        }
                                        className={cn(
                                            isCurrent &&
                                                'font-semibold text-primary focus:text-primary',
                                        )}
                                        aria-current={
                                            isCurrent ? 'true' : undefined
                                        }
                                    >
                                        <span className="truncate">
                                            {availableWorkspace.name}
                                        </span>
                                        {isCurrent && (
                                            <Check
                                                className="ml-auto size-4 text-primary"
                                                aria-label="Выбрано"
                                            />
                                        )}
                                    </DropdownMenuItem>
                                );
                            })}
                        </div>
                        <div className="sticky bottom-0 border-t bg-popover p-1">
                            <DropdownMenuItem asChild>
                                <Link href={createWorkspace()}>
                                    <Plus aria-hidden="true" />
                                    Создать
                                </Link>
                            </DropdownMenuItem>
                            {canManage && (
                                <DropdownMenuItem asChild>
                                    <Link href={workspaceSettings()}>
                                        <Settings aria-hidden="true" />
                                        Редактировать
                                    </Link>
                                </DropdownMenuItem>
                            )}
                        </div>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
