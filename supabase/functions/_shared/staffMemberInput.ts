/**
 * Input rules for creating a staff member – shared by the Edge Function and the admin form.
 *
 * Pure TypeScript without imports: Deno (Edge Function) and Vite (frontend) both load it as is.
 * The server has the final say; the form only repeats the rules for early feedback.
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

    return fields.length === 0 ? { ok: true, input } : { ok: false, fields };
}

function isValidName(name: string): boolean {
    return name.length > 0 && name.length <= NAME_MAX_LENGTH;
}
