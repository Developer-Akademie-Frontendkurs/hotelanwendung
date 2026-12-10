import AbstractView from '../../AbstractView';
import { fetchStaffMembers, type StaffMemberListItem } from '../../../shared/services/staff.service';
import { buildStaffRows } from './staffList';
import * as staffTemplate from './staff.template';

export class AdminStaffView extends AbstractView {
    private isDestroyed = false;

    constructor() {
        super();
        this.setTitle('Mitarbeiterverwaltung – Karawanken Hof');
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    async getHtml(): Promise<string> {
        // The heading row leaves room on the right for the upcoming "create" button.
        return /*html*/ `
            <section class="flex flex-col gap-6 px-[22px] pt-[10px] pb-10">
                <div class="flex items-center justify-between gap-4">
                    <h1 class="font-bold text-32">Mitarbeiterverwaltung</h1>
                </div>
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
        void this.loadStaffMembers();
    }

    destroy(): void {
        this.isDestroyed = true;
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
