import AbstractView from '../AbstractView';
import logoMark from '../../assets/img/admin/logo-mark.svg';
import iconDashboard from '../../assets/img/admin/icon-dashboard.svg';
import iconStaff from '../../assets/img/admin/icon-staff.svg';
import iconSearch from '../../assets/img/admin/icon-search.svg';
import switchImage from '../../assets/img/admin/switch.svg';
import iconNotifications from '../../assets/img/admin/icon-notifications.svg';
import iconSettings from '../../assets/img/admin/icon-settings.svg';
import iconLogout from '../../assets/img/admin/icon-logout.svg';
import avatarCircle from '../../assets/img/admin/avatar-circle.svg';
import { escapeHtml } from '../../shared/ui/html';
import { getInitials } from '../../shared/ui/initials';
import { isAdminSignedIn, signOut } from '../../shared/services/auth.service';
import { fetchCurrentStaffMember, type StaffMemberProfile } from '../../shared/services/staff.service';
import { navigate } from '../../router/navigation';

type NavigationItem = {
    path: string;
    label: string;
    icon: string;
    iconWidth: number;
    iconHeight: number;
    adminOnly: boolean;
};

const NAVIGATION_ITEMS: readonly NavigationItem[] = [
    { path: '/admin/dashboard', label: 'Dashboard', icon: iconDashboard, iconWidth: 14, iconHeight: 15, adminOnly: false },
    { path: '/admin/mitarbeitende', label: 'Mitarbeiterverwaltung', icon: iconStaff, iconWidth: 20, iconHeight: 16, adminOnly: true },
];

export class AdminLayout extends AbstractView {
    private readonly currentPath: string;
    private readonly pageTitle: string;
    private isDestroyed = false;

    constructor(currentPath: string, pageTitle: string) {
        super();
        this.currentPath = currentPath;
        this.pageTitle = pageTitle;
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    async getHtml(): Promise<string> {
        return /*html*/ `
            <div class="min-h-screen bg-admin-background font-lato text-admin-ink">
                <div class="max-w-480 min-h-screen mx-auto flex">
                    ${this.getSidebarHtml()}
                    <div class="flex-1 min-w-0 flex flex-col">
                        ${this.getHeaderHtml()}
                        <div id="content" class="flex-1 rounded-tl-[7px]"></div>
                    </div>
                </div>
            </div>
        `;
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    async afterRender(): Promise<void> {
        document.getElementById('admin-logout')?.addEventListener('click', (): void => {
            void this.handleLogout();
        });
        void this.renderStaffMember();
        void this.revealAdminItems();
    }

    destroy(): void {
        this.isDestroyed = true;
    }

    private getSidebarHtml(): string {
        return /*html*/ `
            <aside class="sticky top-0 h-screen w-[317px] shrink-0 flex flex-col justify-between overflow-y-auto px-4 py-3 bg-admin-surface border-2 border-admin-border">
                <div class="flex flex-col gap-6">
                    <a href="/admin/dashboard" data-link class="flex items-center gap-4">
                        <img src="${logoMark}" alt="" width="36" height="62">
                        <span class="flex flex-col">
                            <span class="font-bold text-24 leading-[0.8]">Karawanken Hof</span>
                            <span class="text-16 leading-[1.04]">Buchungstool</span>
                        </span>
                    </a>

                    <nav aria-labelledby="admin-menu-label" class="flex flex-col gap-3">
                        <p id="admin-menu-label" class="text-16 leading-[1.04]">HAUPTMENÜ</p>
                        <ul class="flex flex-col gap-[2px]">
                            ${NAVIGATION_ITEMS.map((item: NavigationItem): string => this.getNavigationItemHtml(item)).join('')}
                        </ul>
                    </nav>
                </div>

                <div class="flex flex-col gap-3">
                    <div class="flex items-center gap-3">
                        <div class="relative shrink-0 w-[55px] h-[55px]">
                            <img src="${avatarCircle}" alt="" width="55" height="55">
                            <span id="admin-user-initials" class="absolute inset-0 flex items-center justify-center font-semibold text-24 text-admin-background" aria-hidden="true"></span>
                        </div>
                        <div class="flex-1 min-w-0 flex flex-col gap-2">
                            <p id="admin-user-name" class="truncate font-bold text-24 leading-[0.8]"></p>
                            <p id="admin-user-email" class="truncate text-16 leading-[1.04]"></p>
                        </div>
                    </div>
                    <a href="/" data-link class="self-start text-14 text-admin-ink/70 hover:text-admin-ink hover:underline">Zur Website ↗</a>
                </div>
            </aside>
        `;
    }

    private getNavigationItemHtml(item: NavigationItem): string {
        const isActive: boolean = this.currentPath.startsWith(item.path);
        const activeClasses: string = isActive ? 'bg-admin-border' : 'hover:bg-admin-border/50';

        return /*html*/ `
            <li${item.adminOnly ? ' data-admin-only hidden' : ''}>
                <a href="${item.path}" data-link class="flex items-center gap-3 p-2 rounded-[6px] font-semibold text-20 leading-[1.04] ${activeClasses}"${isActive ? ' aria-current="page"' : ''}>
                    <span class="w-5 shrink-0 flex justify-center">
                        <img src="${item.icon}" alt="" width="${String(item.iconWidth)}" height="${String(item.iconHeight)}">
                    </span>
                    ${item.label}
                </a>
            </li>
        `;
    }

    private getHeaderHtml(): string {
        return /*html*/ `
            <header class="flex items-center justify-between px-6 py-4">
                <p class="text-16 leading-[1.04]">${escapeHtml(this.pageTitle)}</p>
                <div class="w-[459px] flex items-center justify-between">
                    <label class="w-[221px] flex items-center gap-3 p-2 rounded-[5px] bg-admin-surface focus-within:ring-2 focus-within:ring-admin-border">
                        <img src="${iconSearch}" alt="" width="18" height="18">
                        <span class="sr-only">Suchen</span>
                        <input type="search" placeholder="Suchen..." class="flex-1 min-w-0 bg-transparent text-16 leading-[1.04] text-admin-ink placeholder:text-admin-ink focus:outline-none">
                    </label>
                    <img src="${switchImage}" alt="" width="49" height="26">
                    <div class="flex items-center gap-[31px]">
                        <img src="${iconNotifications}" alt="" width="20" height="25">
                        <img src="${iconSettings}" alt="" width="25" height="25">
                        <button id="admin-logout" type="button" class="cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-admin-ink" title="Abmelden">
                            <img src="${iconLogout}" alt="Abmelden" width="25" height="25">
                        </button>
                    </div>
                </div>
            </header>
        `;
    }

    private async renderStaffMember(): Promise<void> {
        let staffMember: StaffMemberProfile | null;
        try {
            staffMember = await fetchCurrentStaffMember();
        } catch (error: unknown) {
            console.error(error);
            return;
        }
        if (!staffMember || this.isDestroyed) return;

        this.setText('admin-user-initials', getInitials(staffMember.first_name, staffMember.last_name));
        this.setText('admin-user-name', `${staffMember.first_name} ${staffMember.last_name}`);
        this.setText('admin-user-email', staffMember.email);
    }

    /** Admin-only items start hidden; the router guards the routes themselves. */
    private async revealAdminItems(): Promise<void> {
        let isAdmin: boolean;
        try {
            isAdmin = await isAdminSignedIn();
        } catch (error: unknown) {
            console.error(error);
            return;
        }
        if (!isAdmin || this.isDestroyed) return;

        document.querySelectorAll<HTMLElement>('[data-admin-only]').forEach((element: HTMLElement): void => {
            element.hidden = false;
        });
    }

    private setText(id: string, text: string): void {
        const element = document.getElementById(id);
        if (element) element.textContent = text;
    }

    private async handleLogout(): Promise<void> {
        try {
            await signOut();
        } catch (error: unknown) {
            console.error(error);
        }
        navigate('/admin/login');
    }
}
