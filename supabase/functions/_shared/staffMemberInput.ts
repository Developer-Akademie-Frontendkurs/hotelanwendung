/**
 * Input rules for creating and editing a staff member – shared by the Edge Function and the admin form.
 *
 * Pure TypeScript without imports: Deno (Edge Function) and Vite (frontend) both load it as is.
 * Creating: the server has the final say; the form only repeats the rules for early feedback.
 * Editing: a direct update under RLS, so only the form checks the names (E56).
 */

export const NAME_MAX_LENGTH = 100;
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 12;
// Supabase Auth (bcrypt) ignores everything beyond 72 bytes.
export const PASSWORD_MAX_BYTES = 72;

export type CreateStaffMemberInput = {
    firstName: string;
    lastName: string;
    email: string;
    role: string;
    password: string;
};

export type CreateStaffMemberField = keyof CreateStaffMemberInput;

export type StaffMemberInputResult = { ok: true; input: CreateStaffMemberInput } | { ok: false; fields: CreateStaffMemberField[] };

export type UpdateStaffMemberInput = {
    firstName: string;
    lastName: string;
    role: string;
    isActive: boolean;
};

export type UpdateStaffMemberField = keyof UpdateStaffMemberInput;

export type StaffMemberUpdateResult = { ok: true; input: UpdateStaffMemberInput } | { ok: false; fields: UpdateStaffMemberField[] };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trims names, lower-cases the email and reports every invalid field. The role is only checked for presence – whether it exists decides the database. */
export function validateStaffMemberInput(value: unknown): StaffMemberInputResult {
    const record: Record<string, unknown> = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
    const text = (key: CreateStaffMemberField): string => {
        const raw = record[key];
        return typeof raw === 'string' ? raw : '';
    };

    const input: CreateStaffMemberInput = {
        firstName: text('firstName').trim(),
        lastName: text('lastName').trim(),
        email: text('email').trim().toLowerCase(),
        role: text('role').trim(),
        // Never trimmed: spaces are valid password characters.
        password: text('password'),
    };

    const fields: CreateStaffMemberField[] = [];
    if (!isValidName(input.firstName)) fields.push('firstName');
    if (!isValidName(input.lastName)) fields.push('lastName');
    if (input.email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(input.email)) fields.push('email');
    if (input.role === '') fields.push('role');
    if (input.password.length < PASSWORD_MIN_LENGTH || new TextEncoder().encode(input.password).length > PASSWORD_MAX_BYTES) fields.push('password');
    // TODO: 1 oder 2 Frage zeichen Unterschied
    return fields.length === 0 ? { ok: true, input } : { ok: false, fields };
}

/** Same name rules as when creating; trims names and role. */
export function validateStaffMemberUpdate(value: UpdateStaffMemberInput): StaffMemberUpdateResult {
    const input: UpdateStaffMemberInput = normalizeUpdate(value);

    const fields: UpdateStaffMemberField[] = [];
    if (!isValidName(input.firstName)) fields.push('firstName');
    if (!isValidName(input.lastName)) fields.push('lastName');
    if (input.role === '') fields.push('role');

    return fields.length === 0 ? { ok: true, input } : { ok: false, fields };
}

/** Compares trimmed values – an update without changes would only move `updated_at`. */
export function hasStaffMemberChanges(initial: UpdateStaffMemberInput, current: UpdateStaffMemberInput): boolean {
    const before = normalizeUpdate(initial);
    const after = normalizeUpdate(current);
    return before.firstName !== after.firstName || before.lastName !== after.lastName || before.role !== after.role || before.isActive !== after.isActive;
}

function normalizeUpdate(value: UpdateStaffMemberInput): UpdateStaffMemberInput {
    return { firstName: value.firstName.trim(), lastName: value.lastName.trim(), role: value.role.trim(), isActive: value.isActive };
}

function isValidName(name: string): boolean {
    // TODO: Anschauen um zu verstehen
    return name.length > 0 && name.length <= NAME_MAX_LENGTH;
}
