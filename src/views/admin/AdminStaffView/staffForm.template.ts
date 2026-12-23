import { escapeHtml } from '../../../shared/ui/html';
import { PASSWORD_MIN_LENGTH } from '../../../../supabase/functions/_shared/staffMemberInput';

export type RoleOptionView = {
    value: string;
    label: string;
    selected: boolean;
};

export const STAFF_DIALOG_CLASSES =
    'm-auto w-[calc(100%-2rem)] max-w-[35rem] rounded-[7px] border border-admin-border bg-admin-background p-0 font-lato text-admin-ink shadow-lg backdrop:bg-admin-ink/50';

const FIELD_CLASSES =
    'w-full min-w-0 rounded-[5px] border border-admin-border bg-admin-background px-3 py-2 text-16 text-admin-ink focus:outline-none focus:ring-2 focus:ring-admin-border aria-[invalid=true]:border-red-700';

const PRIMARY_BUTTON_CLASSES =
    'cursor-pointer rounded-[6px] bg-admin-ink px-4 py-2 font-semibold text-16 text-admin-background hover:opacity-90 disabled:cursor-wait disabled:opacity-50';

const SECONDARY_BUTTON_CLASSES = 'cursor-pointer rounded-[6px] border border-admin-ink px-4 py-2 font-semibold text-16 hover:bg-admin-surface';

export function getCreateButtonHtml(): string {
    return /*html*/ `
        <button type="button" id="staff-create" class="${PRIMARY_BUTTON_CLASSES} flex items-center gap-2">
            <span aria-hidden="true" class="text-20 leading-none">+</span>
            Mitarbeiter:in anlegen
        </button>
    `;
}

/** Text is set via `textContent` – the element only reserves the place. */
export function getNoticeHtml(): string {
    return /*html*/ `<p id="staff-notice" role="status" class="empty:hidden rounded-[6px] border border-admin-border bg-admin-surface px-4 py-3 text-16"></p>`;
}

export function getCreateFormHtml(roles: readonly RoleOptionView[]): string {
    return /*html*/ `
        <form id="staff-create-form" novalidate class="flex flex-col gap-5">
            <h2 id="staff-create-title" class="font-bold text-24">Mitarbeiter:in anlegen</h2>

            <div class="flex gap-4">
                ${getInputFieldHtml('first-name', 'Vorname', 'text')}
                ${getInputFieldHtml('last-name', 'Nachname', 'text')}
            </div>
            ${getInputFieldHtml('email', 'E-Mail', 'email')}
            ${getRoleFieldHtml(roles)}
            ${getPasswordFieldHtml()}

            <p id="staff-create-error" data-form-error role="alert" class="empty:hidden text-16 text-red-700"></p>

            <div class="flex justify-end gap-3">
                <button type="button" data-modal-close class="${SECONDARY_BUTTON_CLASSES}">Abbrechen</button>
                <button type="submit" id="staff-create-submit" class="${PRIMARY_BUTTON_CLASSES}">Anlegen</button>
            </div>
        </form>
    `;
}

type FieldOptions = {
    value?: string;
    disabled?: boolean;
};

// autocomplete="off": the form describes another person, the browser would suggest the admin's own data.
function getInputFieldHtml(name: string, label: string, type: string, { value = '', disabled = false }: FieldOptions = {}): string {
    return /*html*/ `
        <div class="flex flex-1 flex-col gap-1">
            <label for="staff-${name}" class="font-semibold text-16">${escapeHtml(label)}</label>
            <input id="staff-${name}" name="${name}" type="${type}" value="${escapeHtml(value)}"${disabled ? ' disabled' : ''} autocomplete="off" aria-required="true" aria-describedby="staff-${name}-error" class="${FIELD_CLASSES}">
            ${getFieldErrorHtml(name)}
        </div>
    `;
}

function getRoleFieldHtml(roles: readonly RoleOptionView[], { disabled = false }: Pick<FieldOptions, 'disabled'> = {}): string {
    const optionsHtml = roles
        .map((role: RoleOptionView): string => /*html*/ `<option value="${escapeHtml(role.value)}"${role.selected ? ' selected' : ''}>${escapeHtml(role.label)}</option>`)
        .join('');

    return /*html*/ `
        <div class="flex flex-col gap-1">
            <label for="staff-role" class="font-semibold text-16">Rolle</label>
            <select id="staff-role" name="role"${disabled ? ' disabled' : ''} aria-required="true" aria-describedby="staff-role-error" class="${FIELD_CLASSES} cursor-pointer">${optionsHtml}</select>
            ${getFieldErrorHtml('role')}
        </div>
    `;
}

function getPasswordFieldHtml(): string {
    return /*html*/ `
        <div class="flex flex-col gap-1">
            <label for="staff-password" class="font-semibold text-16">Startpasswort</label>
            <div class="flex gap-2">
                <input id="staff-password" name="password" type="password" autocomplete="new-password" aria-required="true" aria-describedby="staff-password-hint staff-password-error" class="${FIELD_CLASSES}">
                <button type="button" data-password-toggle aria-controls="staff-password" aria-pressed="false" class="${SECONDARY_BUTTON_CLASSES} shrink-0">Anzeigen</button>
            </div>
            <p id="staff-password-hint" class="text-14 text-admin-ink/70">Mindestens ${String(PASSWORD_MIN_LENGTH)} Zeichen. Bitte persönlich an die neue Person weitergeben.</p>
            ${getFieldErrorHtml('password')}
        </div>
    `;
}

function getFieldErrorHtml(name: string): string {
    return /*html*/ `<p id="staff-${name}-error" class="empty:hidden text-14 text-red-700"></p>`;
}
