import AbstractView from '../../AbstractView';
import { fetchStaffMembers, fetchStaffRoles, type StaffMemberListItem, type StaffRoleOption } from '../../../shared/services/staff.service';
import { getCurrentUserId } from '../../../shared/services/auth.service';
import type { ModalHandle } from '../../../shared/ui/modal';
import { buildStaffRows } from './staffList';
import { openCreateStaffMemberDialog } from './createStaffMemberDialog';
import { openEditStaffMemberDialog } from './editStaffMemberDialog';
import * as staffTemplate from './staff.template';
import * as staffFormTemplate from './staffForm.template';

const NOTICE_DURATION_MS = 6000;

export class AdminStaffView extends AbstractView {
    private isDestroyed = false;
    /** Create or edit dialog – only one is open at a time. */
    private dialog: ModalHandle | null = null;
    private staffMembers: StaffMemberListItem[] = [];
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
            if (!(event.target instanceof Element)) return;
            if (event.target.closest('[data-staff-retry]')) {
                void this.loadStaffMembers();
                return;
            }
            const editButton = event.target.closest<HTMLButtonElement>('button[data-staff-edit]');
            if (editButton) void this.openEditDialog(editButton);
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
        this.dialog?.close();
    }

    private async openCreateDialog(button: HTMLButtonElement): Promise<void> {
        const roles = await this.loadDialogData(button, fetchStaffRoles, 'Die Rollen konnten nicht geladen werden. Bitte erneut versuchen.');
        if (roles === null) return;

        this.dialog = openCreateStaffMemberDialog({
            roles,
            onCreated: (fullName: string): void => {
                this.onDialogDone(`${fullName} wurde angelegt.`);
            },
        });
    }

    private async openEditDialog(button: HTMLButtonElement): Promise<void> {
        const staffMember = this.staffMembers.find((member: StaffMemberListItem): boolean => member.id === button.dataset.staffEdit);
        if (!staffMember) return;

        const data = await this.loadDialogData(
            button,
            (): Promise<[StaffRoleOption[], string | null]> => Promise.all([fetchStaffRoles(), getCurrentUserId()]),
            'Der Dialog konnte nicht geöffnet werden. Bitte erneut versuchen.',
        );
        if (data === null) return;
        const [roles, currentUserId] = data;

        this.dialog = openEditStaffMemberDialog({
            staffMember,
            roles,
            isOwnRow: staffMember.id === currentUserId,
            onSaved: (fullName: string): void => {
                this.onDialogDone(`${fullName} wurde gespeichert.`);
            },
        });
    }

    /** Loads fresh on every open (roles never outdated), button disabled meanwhile. `null` on error or after `destroy()`. */
    private async loadDialogData<T>(button: HTMLButtonElement, load: () => Promise<T>, errorNotice: string): Promise<T | null> {
        button.disabled = true;
        let data: T;
        try {
            data = await load();
        } catch (error: unknown) {
            console.error(error);
            if (!this.isDestroyed) this.showNotice(errorNotice);
            return null;
        } finally {
            button.disabled = false;
        }
        if (this.isDestroyed) return null;

        this.showNotice('');
        return data;
    }

    private onDialogDone(notice: string): void {
        this.dialog = null;
        if (this.isDestroyed) return;
        this.showNotice(notice);
        void this.loadStaffMembers();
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
        this.staffMembers = staffMembers;
        this.renderList(staffMembers.length === 0 ? staffTemplate.getEmptyHtml() : staffTemplate.getStaffTableHtml(buildStaffRows(staffMembers)));
    }

    private renderList(html: string): void {
        const container = document.getElementById('staff-list');
        if (container) container.innerHTML = html;
    }
}
