import { createStaffMember, type CreateStaffMemberResult, type StaffRoleOption } from '../../../shared/services/staff.service';
import { openModal, type ModalHandle } from '../../../shared/ui/modal';
import { validateStaffMemberInput, type CreateStaffMemberField, type CreateStaffMemberInput } from '../../../../supabase/functions/_shared/staffMemberInput';
import { CREATE_STAFF_MEMBER_ERROR_TEXTS, STAFF_MEMBER_FIELD_ERROR_TEXTS } from './messages';
import { setFieldError, setSubmitting, showErrors, type StaffFormFields } from './staffFormHelpers';
import * as staffFormTemplate from './staffForm.template';

const DEFAULT_ROLE = 'staff';

const FIELDS: StaffFormFields<CreateStaffMemberField> = {
    names: { firstName: 'first-name', lastName: 'last-name', email: 'email', role: 'role', password: 'password' },
    errorTexts: STAFF_MEMBER_FIELD_ERROR_TEXTS,
};

const SUBMIT_LABELS = { idle: 'Anlegen', busy: 'Wird angelegt …' };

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
            showErrors(form, FIELDS, validation.fields, CREATE_STAFF_MEMBER_ERROR_TEXTS.ungueltige_eingabe);
            return;
        }

        const { input } = validation;
        showErrors(form, FIELDS, [], '');
        setSubmitting(form, true, SUBMIT_LABELS);

        let result: CreateStaffMemberResult;
        try {
            result = await createStaffMember(input);
        } catch (error: unknown) {
            console.error(error);
            if (isOpen) {
                setSubmitting(form, false, SUBMIT_LABELS);
                showErrors(form, FIELDS, [], CREATE_STAFF_MEMBER_ERROR_TEXTS.serverfehler);
            }
            return;
        }

        if (result.ok) {
            options.onCreated(`${input.firstName} ${input.lastName}`);
            if (isOpen) modal.close();
            return;
        }

        if (!isOpen) return;
        setSubmitting(form, false, SUBMIT_LABELS);
        if (result.code === 'email_vergeben') {
            showErrors(form, FIELDS, ['email'], '', { email: CREATE_STAFF_MEMBER_ERROR_TEXTS.email_vergeben });
        } else {
            showErrors(form, FIELDS, result.fields, CREATE_STAFF_MEMBER_ERROR_TEXTS[result.code]);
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
        const value = data.get(FIELDS.names[field]);
        return typeof value === 'string' ? value : '';
    };
    return { firstName: text('firstName'), lastName: text('lastName'), email: text('email'), role: text('role'), password: text('password') };
}

function togglePassword(form: HTMLFormElement, toggle: HTMLButtonElement): void {
    const password = form.querySelector<HTMLInputElement>('#staff-password');
    if (!password) return;
    const isVisible = password.type === 'text';
    password.type = isVisible ? 'password' : 'text';
    toggle.textContent = isVisible ? 'Anzeigen' : 'Verbergen';
    toggle.setAttribute('aria-pressed', String(!isVisible));
}
