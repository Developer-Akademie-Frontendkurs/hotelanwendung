import { escapeHtml } from '../../../shared/ui/html';

export type StaffRowView = {
    id: string;
    initials: string;
    fullName: string;
    email: string;
    roleLabel: string;
    isActive: boolean;
    createdAtLabel: string;
};

const HEADER_CELL_CLASSES = 'px-4 py-3 text-left font-semibold text-16 leading-[1.04]';
const CELL_CLASSES = 'px-4 py-3 text-16 leading-[1.04]';

export function getStaffTableHtml(rows: readonly StaffRowView[]): string {
    return /*html*/ `
        <div class="overflow-hidden rounded-[7px] border border-admin-border">
            <table class="w-full border-collapse">
                <caption class="sr-only">Mitarbeitende</caption>
                <thead class="bg-admin-surface">
                    <tr>
                        <th scope="col" class="${HEADER_CELL_CLASSES}">Name</th>
                        <th scope="col" class="${HEADER_CELL_CLASSES}">E-Mail</th>
                        <th scope="col" class="${HEADER_CELL_CLASSES}">Rolle</th>
                        <th scope="col" class="${HEADER_CELL_CLASSES}">Status</th>
                        <th scope="col" class="${HEADER_CELL_CLASSES}">Angelegt am</th>
                        <th scope="col" class="${HEADER_CELL_CLASSES}"><span class="sr-only">Aktionen</span></th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.map(getStaffRowHtml).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function getStaffRowHtml(row: StaffRowView): string {
    const rowClasses: string = row.isActive ? '' : 'text-admin-ink/50';
    const statusHtml: string = row.isActive
        ? /*html*/ `<span class="inline-flex items-center gap-2"><span class="w-2 h-2 rounded-full bg-green-600"></span>Aktiv</span>`
        : /*html*/ `<span class="inline-flex items-center gap-2"><span class="w-2 h-2 rounded-full bg-admin-ink/40"></span>Inaktiv</span>`;

    return /*html*/ `
        <tr class="border-t border-admin-border hover:bg-admin-surface/50 ${rowClasses}">
            <td class="${CELL_CLASSES}">
                <span class="flex items-center gap-3">
                    <span class="w-9 h-9 shrink-0 flex items-center justify-center rounded-full font-semibold text-14 text-admin-background ${row.isActive ? 'bg-admin-ink' : 'bg-admin-ink/40'}" aria-hidden="true">${escapeHtml(row.initials)}</span>
                    <span class="font-semibold">${escapeHtml(row.fullName)}</span>
                </span>
            </td>
            <td class="${CELL_CLASSES}">${escapeHtml(row.email)}</td>
            <td class="${CELL_CLASSES}">
                <span class="inline-block rounded-full bg-admin-surface border border-admin-border px-3 py-1 text-14">${escapeHtml(row.roleLabel)}</span>
            </td>
            <td class="${CELL_CLASSES}">${statusHtml}</td>
            <td class="${CELL_CLASSES}">${escapeHtml(row.createdAtLabel)}</td>
            <td class="${CELL_CLASSES} text-right">
                <button type="button" data-staff-edit="${escapeHtml(row.id)}" aria-label="${escapeHtml(row.fullName)} bearbeiten" class="cursor-pointer rounded-[6px] border border-admin-ink px-3 py-1 font-semibold text-14 text-admin-ink hover:bg-admin-surface disabled:cursor-wait disabled:opacity-50">Bearbeiten</button>
            </td>
        </tr>
    `;
}

export function getLoadingHtml(): string {
    return /*html*/ `<p class="text-16" role="status">Mitarbeitende werden geladen …</p>`;
}

export function getEmptyHtml(): string {
    return /*html*/ `<p class="text-16">Noch keine Mitarbeitenden angelegt.</p>`;
}

export function getErrorHtml(): string {
    return /*html*/ `
        <div class="flex items-center gap-4" role="alert">
            <p class="text-16">Die Mitarbeitenden konnten nicht geladen werden.</p>
            <button type="button" data-staff-retry class="cursor-pointer rounded-[6px] border border-admin-ink px-4 py-2 font-semibold text-16 hover:bg-admin-surface">Erneut versuchen</button>
        </div>
    `;
}
