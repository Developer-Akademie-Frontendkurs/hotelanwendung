import AbstractView from '../../AbstractView';
import { fetchStaffMembers, fetchStaffRoles, type StaffMemberListItem, type StaffRoleOption } from '../../../shared/services/staff.service';
import type { ModalHandle } from '../../../shared/ui/modal';
import { buildStaffRows } from './staffList';
import { openCreateStaffMemberDialog } from './createStaffMemberDialog';
import * as staffTemplate from './staff.template';
import * as staffFormTemplate from './staffForm.template';

const NOTICE_DURATION_MS = 6000;

export class AdminStaffView extends AbstractView {
    private isDestroyed = false;
    private createDialog: ModalHandle | null = null;
    private noticeTimeout: number | undefined;

    constructor() {
        super();
        this.setTitle('Mitarbeiterverwaltung – Karawanken Hof');
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    async getHtml(): Promise<string> {
        return /*html*/ `
            <section class="flex flex-col gap-6 px-[22px] pt-[10px] pb-10">
                <div class="flex items-center justify-between gap-4">
                    <h1 class="font-bold text-32">Mitarbeiterverwaltung</h1>
                    ${staffFormTemplate.getCreateButtonHtml()}
                </div>
                ${staffFormTemplate.getNoticeHtml()}
                <div id="staff-list"></div>
            </section>
        `;
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    async afterRender(): Promise<void> {
        document.getElementById('staff-list')?.addEventListener('click', (event: MouseEvent): void => {
            if (event.target instanceof Element && event.target.closest('[data-staff-retry]')) {
                void this.loadStaffMembers();
            }
        });
        document.getElementById('staff-create')?.addEventListener('click', (event: MouseEvent): void => {
            if (event.currentTarget instanceof HTMLButtonElement) void this.openCreateDialog(event.currentTarget);
        });
        void this.loadStaffMembers();
    }

    destroy(): void {
        this.isDestroyed = true;
        window.clearTimeout(this.noticeTimeout);
        // The dialog lives in <body>, outside #content – it would survive the page change.
        this.createDialog?.close();
    }

    /** Loads the roles fresh on every open, so the select never shows outdated ones. */
    private async openCreateDialog(button: HTMLButtonElement): Promise<void> {
        button.disabled = true;
        let roles: StaffRoleOption[];
        try {
            roles = await fetchStaffRoles();
        } catch (error: unknown) {
            console.error(error);
            if (!this.isDestroyed) this.showNotice('Die Rollen konnten nicht geladen werden. Bitte erneut versuchen.');
            return;
        } finally {
            button.disabled = false;
        }
        if (this.isDestroyed) return;

        this.showNotice('');
        this.createDialog = openCreateStaffMemberDialog({
            roles,
            onCreated: (fullName: string): void => {
                this.createDialog = null;
                if (this.isDestroyed) return;
                this.showNotice(`${fullName} wurde angelegt.`);
                void this.loadStaffMembers();
            },
        });
    }

    /** Set via `textContent`: the name comes from the form. */
    private showNotice(message: string): void {
        const notice = document.getElementById('staff-notice');
        if (!notice) return;
        notice.textContent = message;
        window.clearTimeout(this.noticeTimeout);
        if (message !== '')
            this.noticeTimeout = window.setTimeout((): void => {
                this.showNotice('');
            }, NOTICE_DURATION_MS);
    }

    private async loadStaffMembers(): Promise<void> {
        this.renderList(staffTemplate.getLoadingHtml());

        let staffMembers: StaffMemberListItem[];
        try {
            staffMembers = await fetchStaffMembers();
        } catch (error: unknown) {
            console.error(error);
            if (!this.isDestroyed) this.renderList(staffTemplate.getErrorHtml());
            return;
        }

        if (this.isDestroyed) return;
        this.renderList(staffMembers.length === 0 ? staffTemplate.getEmptyHtml() : staffTemplate.getStaffTableHtml(buildStaffRows(staffMembers)));
    }

    private renderList(html: string): void {
        const container = document.getElementById('staff-list');
        if (container) container.innerHTML = html;
    }
}
