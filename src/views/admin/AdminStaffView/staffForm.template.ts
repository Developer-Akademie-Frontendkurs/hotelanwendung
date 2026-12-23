import { escapeHtml } from '../../../shared/ui/html';
import { PASSWORD_MIN_LENGTH } from '../../../../supabase/functions/_shared/staffMemberInput';

export type RoleOptionView = {
    value: string;
    label: string;
    selected: boolean;
};

export type EditFormView = {
    firstName: string;
    lastName: string;
    email: string;
    isActive: boolean;
    roles: readonly RoleOptionView[];
    /** Own row: role and status are locked (E54). */
    isOwnRow: boolean;
};

export const STAFF_DIALOG_CLASSES =
    'm-auto w-[calc(100%-2rem)] max-w-[35rem] rounded-[7px] border border-admin-border bg-admin-background p-0 font-lato text-admin-ink shadow-lg backdrop:bg-admin-ink/50';

const FIELD_CLASSES =
    'w-full min-w-0 rounded-[5px] border border-admin-border bg-admin-background px-3 py-2 text-16 text-admin-ink focus:outline-none focus:ring-2 focus:ring-admin-border aria-[invalid=true]:border-red-700 disabled:cursor-not-allowed disabled:opacity-60';

const PRIMARY_BUTTON_BASE_CLASSES = 'cursor-pointer rounded-[6px] bg-admin-ink px-4 py-2 font-semibold text-16 text-admin-background hover:opacity-90 disabled:opacity-50';

const PRIMARY_BUTTON_CLASSES = `${PRIMARY_BUTTON_BASE_CLASSES} disabled:cursor-wait`;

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

/** Submit stays disabled until something changed – the dialog enables it. */
export function getEditFormHtml(view: EditFormView): string {
    return /*html*/ `
        <form id="staff-edit-form" novalidate class="flex flex-col gap-5">
            <h2 id="staff-edit-title" class="font-bold text-24">Mitarbeiter:in bearbeiten</h2>

            <div class="flex gap-4">
                ${getInputFieldHtml('first-name', 'Vorname', 'text', { value: view.firstName })}
                ${getInputFieldHtml('last-name', 'Nachname', 'text', { value: view.lastName })}
            </div>
            <div class="flex flex-col gap-1">
                <span class="font-semibold text-16">E-Mail</span>
                <p class="text-16 break-all">${escapeHtml(view.email)}</p>
            </div>
            ${view.isOwnRow ? getOwnRowHintHtml() : ''}
            ${getRoleFieldHtml(view.roles, { disabled: view.isOwnRow })}
            ${getActiveFieldHtml(view.isActive, view.isOwnRow)}

            <p id="staff-edit-error" data-form-error role="alert" class="empty:hidden text-16 text-red-700"></p>

            <div class="flex justify-end gap-3">
                <button type="button" data-modal-close class="${SECONDARY_BUTTON_CLASSES}">Abbrechen</button>
                <button type="submit" id="staff-edit-submit" disabled class="${PRIMARY_BUTTON_BASE_CLASSES} disabled:cursor-not-allowed">Speichern</button>
            </div>
        </form>
    `;
}

function getOwnRowHintHtml(): string {
    return /*html*/ `
        <p class="rounded-[6px] border border-admin-border bg-admin-surface px-4 py-3 text-14">
            Die eigene Rolle und den eigenen Status kann nur eine andere Administratorin oder ein anderer Administrator ändern.
        </p>
    `;
}

function getActiveFieldHtml(isActive: boolean, disabled: boolean): string {
    return /*html*/ `
        <div class="flex flex-col gap-1">
            <label for="staff-is-active" class="flex items-center gap-3 font-semibold text-16 ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}">
                <input id="staff-is-active" name="is-active" type="checkbox"${isActive ? ' checked' : ''}${disabled ? ' disabled' : ''} aria-describedby="staff-is-active-hint" class="w-5 h-5 accent-admin-ink">
                Aktiv
            </label>
            <p id="staff-is-active-hint" class="text-14 text-admin-ink/70">Inaktive Mitarbeitende können sich nicht mehr anmelden.</p>
        </div>
    `;
}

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
