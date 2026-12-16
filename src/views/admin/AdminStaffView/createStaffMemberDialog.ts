import { createStaffMember, type CreateStaffMemberResult, type StaffRoleOption } from '../../../shared/services/staff.service';
import { openModal, type ModalHandle } from '../../../shared/ui/modal';
import { validateStaffMemberInput, type CreateStaffMemberField, type CreateStaffMemberInput } from '../../../../supabase/functions/_shared/staffMemberInput';
import { CREATE_STAFF_MEMBER_ERROR_TEXTS, STAFF_MEMBER_FIELD_ERROR_TEXTS } from './messages';
import * as staffFormTemplate from './staffForm.template';

const DEFAULT_ROLE = 'staff';

const FIELD_NAMES: Record<CreateStaffMemberField, string> = {
    firstName: 'first-name',
    lastName: 'last-name',
    email: 'email',
    role: 'role',
    password: 'password',
};

export type CreateStaffMemberDialogOptions = {
    roles: readonly StaffRoleOption[];
    /** Called after the staff member exists – also when the dialog was closed in the meantime. */
    onCreated: (fullName: string) => void;
};

/** Opens the create form as modal dialog. The returned handle closes it (e.g. on navigation). */
export function openCreateStaffMemberDialog(options: CreateStaffMemberDialogOptions): ModalHandle {
    let isOpen = true;
    const modal = openModal({
        labelledBy: 'staff-create-title',
        className: staffFormTemplate.STAFF_DIALOG_CLASSES,
        html: staffFormTemplate.getCreateFormHtml(buildRoleOptions(options.roles)),
        onClose: (): void => {
            isOpen = false;
        },
    });

    const form = modal.dialog.querySelector<HTMLFormElement>('#staff-create-form');
    if (!form) return modal;

    form.addEventListener('submit', (event: SubmitEvent): void => {
        event.preventDefault();
        void submit();
    });
    // Editing a field removes its error; the form-level error stays until the next submit.
    form.addEventListener('input', (event: Event): void => {
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) setFieldError(event.target, null);
    });
    form.querySelector('[data-password-toggle]')?.addEventListener('click', (event: Event): void => {
        if (event.currentTarget instanceof HTMLButtonElement) togglePassword(form, event.currentTarget);
    });
    form.querySelector<HTMLInputElement>('#staff-first-name')?.focus();

    async function submit(): Promise<void> {
        if (!form) return;
        const validation = validateStaffMemberInput(readInput(form));
        if (!validation.ok) {
            showErrors(form, validation.fields, CREATE_STAFF_MEMBER_ERROR_TEXTS.ungueltige_eingabe);
            return;
        }

        const { input } = validation;
        showErrors(form, [], '');
        setSubmitting(form, true);

        let result: CreateStaffMemberResult;
        try {
            result = await createStaffMember(input);
        } catch (error: unknown) {
            console.error(error);
            if (isOpen) {
                setSubmitting(form, false);
                showErrors(form, [], CREATE_STAFF_MEMBER_ERROR_TEXTS.serverfehler);
            }
            return;
        }

        if (result.ok) {
            options.onCreated(`${input.firstName} ${input.lastName}`);
            if (isOpen) modal.close();
            return;
        }

        if (!isOpen) return;
        setSubmitting(form, false);
        if (result.code === 'email_vergeben') {
            showErrors(form, ['email'], '', { email: CREATE_STAFF_MEMBER_ERROR_TEXTS.email_vergeben });
        } else {
            showErrors(form, result.fields, CREATE_STAFF_MEMBER_ERROR_TEXTS[result.code]);
        }
    }

    return modal;
}

function buildRoleOptions(roles: readonly StaffRoleOption[]): staffFormTemplate.RoleOptionView[] {
    const selectedRole = roles.some((role: StaffRoleOption): boolean => role.code === DEFAULT_ROLE) ? DEFAULT_ROLE : roles[0]?.code;
    return roles.map((role: StaffRoleOption): staffFormTemplate.RoleOptionView => ({ value: role.code, label: role.label, selected: role.code === selectedRole }));
}

function readInput(form: HTMLFormElement): Record<keyof CreateStaffMemberInput, string> {
    const data = new FormData(form);
    const text = (field: CreateStaffMemberField): string => {
        const value = data.get(FIELD_NAMES[field]);
        return typeof value === 'string' ? value : '';
    };
    return { firstName: text('firstName'), lastName: text('lastName'), email: text('email'), role: text('role'), password: text('password') };
}

/** Marks exactly `invalidFields`, clears all others and focuses the first invalid one. */
function showErrors(
    form: HTMLFormElement,
    invalidFields: readonly CreateStaffMemberField[],
    formMessage: string,
    overrides: Partial<Record<CreateStaffMemberField, string>> = {},
): void {
    for (const [field, name] of Object.entries(FIELD_NAMES) as [CreateStaffMemberField, string][]) {
        const element = form.elements.namedItem(name);
        if (!(element instanceof HTMLElement)) continue;
        setFieldError(element, invalidFields.includes(field) ? (overrides[field] ?? STAFF_MEMBER_FIELD_ERROR_TEXTS[field]) : null);
    }

    const formError = form.querySelector('#staff-create-error');
    if (formError) formError.textContent = formMessage;

    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

function setFieldError(field: HTMLElement, message: string | null): void {
    const errorElement = document.getElementById(`${field.id}-error`);
    if (errorElement) errorElement.textContent = message ?? '';
    if (message === null) {
        field.removeAttribute('aria-invalid');
    } else {
        field.setAttribute('aria-invalid', 'true');
    }
}

function setSubmitting(form: HTMLFormElement, isSubmitting: boolean): void {
    const submitButton = form.querySelector<HTMLButtonElement>('#staff-create-submit');
    if (!submitButton) return;
    submitButton.disabled = isSubmitting;
    submitButton.textContent = isSubmitting ? 'Wird angelegt …' : 'Anlegen';
}

function togglePassword(form: HTMLFormElement, toggle: HTMLButtonElement): void {
    const password = form.querySelector<HTMLInputElement>('#staff-password');
    if (!password) return;
    const isVisible = password.type === 'text';
    password.type = isVisible ? 'password' : 'text';
    toggle.textContent = isVisible ? 'Anzeigen' : 'Verbergen';
    toggle.setAttribute('aria-pressed', String(!isVisible));
}
