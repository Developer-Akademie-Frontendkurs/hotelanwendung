import { updateStaffMember, type StaffMemberListItem, type StaffRoleOption, type UpdateStaffMemberResult } from '../../../shared/services/staff.service';
import { openModal, type ModalHandle } from '../../../shared/ui/modal';
import {
    hasStaffMemberChanges,
    validateStaffMemberUpdate,
    type UpdateStaffMemberField,
    type UpdateStaffMemberInput,
} from '../../../../supabase/functions/_shared/staffMemberInput';
import { STAFF_MEMBER_FIELD_ERROR_TEXTS, UPDATE_STAFF_MEMBER_ERROR_TEXTS, UPDATE_STAFF_MEMBER_FAILED_TEXT } from './messages';
import { setFieldError, setSubmitting, showErrors, type StaffFormFields } from './staffFormHelpers';
import * as staffFormTemplate from './staffForm.template';

/** The checkbox is never invalid, so it has no error text. */
type EditField = Exclude<UpdateStaffMemberField, 'isActive'>;

const FIELDS: StaffFormFields<EditField> = {
    names: { firstName: 'first-name', lastName: 'last-name', role: 'role' },
    errorTexts: { firstName: STAFF_MEMBER_FIELD_ERROR_TEXTS.firstName, lastName: STAFF_MEMBER_FIELD_ERROR_TEXTS.lastName, role: STAFF_MEMBER_FIELD_ERROR_TEXTS.role },
};

const SUBMIT_LABELS = { idle: 'Speichern', busy: 'Wird gespeichert …' };

export type EditStaffMemberDialogOptions = {
    staffMember: StaffMemberListItem;
    roles: readonly StaffRoleOption[];
    isOwnRow: boolean;
    /** Called after the update is saved – also when the dialog was closed in the meantime. */
    onSaved: (fullName: string) => void;
};

/** Opens the edit form as modal dialog. The returned handle closes it (e.g. on navigation). */
export function openEditStaffMemberDialog(options: EditStaffMemberDialogOptions): ModalHandle {
    const { staffMember } = options;
    const initial: UpdateStaffMemberInput = { firstName: staffMember.firstName, lastName: staffMember.lastName, role: staffMember.role, isActive: staffMember.isActive };

    let isOpen = true;
    const modal = openModal({
        labelledBy: 'staff-edit-title',
        className: staffFormTemplate.STAFF_DIALOG_CLASSES,
        html: staffFormTemplate.getEditFormHtml({
            firstName: staffMember.firstName,
            lastName: staffMember.lastName,
            email: staffMember.email,
            isActive: staffMember.isActive,
            roles: buildRoleOptions(options.roles, staffMember.role),
            isOwnRow: options.isOwnRow,
        }),
        onClose: (): void => {
            isOpen = false;
        },
    });

    const form = modal.dialog.querySelector<HTMLFormElement>('#staff-edit-form');
    if (!form) return modal;
    const submitButton = form.querySelector<HTMLButtonElement>('#staff-edit-submit');

    form.addEventListener('submit', (event: SubmitEvent): void => {
        event.preventDefault();
        void submit();
    });
    // Editing a field removes its error and decides whether there is anything to save.
    form.addEventListener('input', (event: Event): void => {
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) setFieldError(event.target, null);
        if (submitButton) submitButton.disabled = !hasStaffMemberChanges(initial, readInput(form));
    });
    form.querySelector<HTMLInputElement>('#staff-first-name')?.focus();

    async function submit(): Promise<void> {
        if (!form) return;
        const current = readInput(form);
        if (!hasStaffMemberChanges(initial, current)) return;

        const validation = validateStaffMemberUpdate(current);
        if (!validation.ok) {
            showErrors(form, FIELDS, toEditFields(validation.fields), UPDATE_STAFF_MEMBER_ERROR_TEXTS.ungueltige_eingabe);
            return;
        }

        const { input } = validation;
        showErrors(form, FIELDS, [], '');
        setSubmitting(form, true, SUBMIT_LABELS);

        let result: UpdateStaffMemberResult;
        try {
            result = await updateStaffMember(staffMember.id, input);
        } catch (error: unknown) {
            console.error(error);
            if (isOpen) {
                setSubmitting(form, false, SUBMIT_LABELS);
                showErrors(form, FIELDS, [], UPDATE_STAFF_MEMBER_FAILED_TEXT);
            }
            return;
        }

        if (result.ok) {
            options.onSaved(`${input.firstName} ${input.lastName}`);
            if (isOpen) modal.close();
            return;
        }

        if (!isOpen) return;
        setSubmitting(form, false, SUBMIT_LABELS);
        showErrors(form, FIELDS, toEditFields(result.fields), UPDATE_STAFF_MEMBER_ERROR_TEXTS[result.code]);
    }

    return modal;
}

function buildRoleOptions(roles: readonly StaffRoleOption[], currentRole: string): staffFormTemplate.RoleOptionView[] {
    return roles.map((role: StaffRoleOption): staffFormTemplate.RoleOptionView => ({ value: role.code, label: role.label, selected: role.code === currentRole }));
}

/** Reads the elements directly: `FormData` skips disabled fields (own row). */
function readInput(form: HTMLFormElement): UpdateStaffMemberInput {
    const value = (name: string): string => {
        const element = form.elements.namedItem(name);
        return element instanceof HTMLInputElement || element instanceof HTMLSelectElement ? element.value : '';
    };
    const isActive = form.elements.namedItem('is-active');
    return {
        firstName: value(FIELDS.names.firstName),
        lastName: value(FIELDS.names.lastName),
        role: value(FIELDS.names.role),
        isActive: isActive instanceof HTMLInputElement && isActive.checked,
    };
}

function toEditFields(fields: readonly UpdateStaffMemberField[]): EditField[] {
    return fields.filter((field: UpdateStaffMemberField): field is EditField => field !== 'isActive');
}
