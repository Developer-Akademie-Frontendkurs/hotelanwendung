/**
 * Staff members: reading via RLS (own row, admins all rows), creating via the Edge Function
 * `create-staff-member` and editing via a direct update – both only for admins.
 */

import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { getCurrentUserId } from './auth.service';
import type { Tables } from '../types/database.types';
import type { CreateStaffMemberField, CreateStaffMemberInput, UpdateStaffMemberField, UpdateStaffMemberInput } from '../../../supabase/functions/_shared/staffMemberInput';
import { isCreateStaffMemberErrorCode, type CreateStaffMemberErrorCode } from '../../../supabase/functions/_shared/createStaffMemberResponse';

const INPUT_FIELDS: readonly CreateStaffMemberField[] = ['firstName', 'lastName', 'email', 'role', 'password'];

/** Raised by the trigger `guard_staff_member_admins` (E54). */
const ADMIN_GUARD_CODES = ['eigene_admin_rechte', 'letzter_admin'] as const;

// Postgres: foreign key violation – here an unknown role code.
const FOREIGN_KEY_VIOLATION = '23503';

export type StaffMemberProfile = Pick<Tables<'staff_members'>, 'first_name' | 'last_name' | 'email'>;

export type StaffRoleOption = Pick<Tables<'staff_roles'>, 'code' | 'label'>;

/** Every code except `serverfehler` – that one is thrown. */
export type CreateStaffMemberRejectionCode = Exclude<CreateStaffMemberErrorCode, 'serverfehler'>;

export type CreateStaffMemberResult = { ok: true; id: string } | { ok: false; code: CreateStaffMemberRejectionCode; fields: CreateStaffMemberField[] };

export type AdminGuardCode = (typeof ADMIN_GUARD_CODES)[number];

/** `nicht_gefunden`: the update hit no row – deleted or hidden by RLS. Everything else is thrown. */
export type UpdateStaffMemberRejectionCode = AdminGuardCode | 'nicht_gefunden' | 'ungueltige_eingabe';

export type UpdateStaffMemberResult = { ok: true } | { ok: false; code: UpdateStaffMemberRejectionCode; fields: UpdateStaffMemberField[] };

export type StaffMemberListItem = {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: string;
    roleLabel: string;
    isActive: boolean;
    createdAt: string;
};

/** The signed-in staff member – `null` without session or staff row. */
export async function fetchCurrentStaffMember(): Promise<StaffMemberProfile | null> {
    const userId = await getCurrentUserId();
    if (userId === null) return null;

    const { data, error } = await supabase.from('staff_members').select('first_name, last_name, email').eq('id', userId).maybeSingle();
    if (error) throw new Error(`staff_members konnte nicht geladen werden: ${error.message}`);
    return data;
}

/** All staff members visible to the caller (admins: everyone), unsorted. */
export async function fetchStaffMembers(): Promise<StaffMemberListItem[]> {
    const { data, error } = await supabase.from('staff_members').select('id, first_name, last_name, email, is_active, created_at, role, staff_roles(label)');
    if (error) throw new Error(`staff_members konnte nicht geladen werden: ${error.message}`);

    return data.map(
        (row): StaffMemberListItem => ({
            id: row.id,
            firstName: row.first_name,
            lastName: row.last_name,
            email: row.email,
            role: row.role,
            roleLabel: row.staff_roles.label,
            isActive: row.is_active,
            createdAt: row.created_at,
        }),
    );
}

/** All roles for the role select, sorted by label. */
export async function fetchStaffRoles(): Promise<StaffRoleOption[]> {
    const { data, error } = await supabase.from('staff_roles').select('code, label').order('label');
    if (error) throw new Error(`staff_roles konnte nicht geladen werden: ${error.message}`);
    return data;
}

/**
 * Calls the Edge Function with the signed-in user's session.
 *
 * Answers of the function (invalid input, email taken, no session/permission) come back as
 * `{ ok: false, code, fields }`. Network errors, `serverfehler` and unreadable answers are thrown.
 */
export async function createStaffMember(input: CreateStaffMemberInput): Promise<CreateStaffMemberResult> {
    // `error` is typed `any` by functions-js – read as `unknown` and narrowed below.
    const response: { data: unknown; error: unknown } = await supabase.functions.invoke<unknown>('create-staff-member', { body: input });
    const { data, error } = response;

    if (error !== null) {
        if (!(error instanceof FunctionsHttpError)) throw new Error(`create-staff-member nicht erreichbar: ${error instanceof Error ? error.message : 'unbekannter Fehler'}`);
        const rejection = parseRejection(await readJson(error.context));
        if (rejection === null) throw new Error('create-staff-member ist fehlgeschlagen.');
        return rejection;
    }

    if (!isRecord(data) || typeof data.id !== 'string') throw new Error('create-staff-member hat eine unerwartete Antwort geliefert.');
    return { ok: true, id: data.id };
}

/** Saves names, role and status. Trigger and foreign key rejections come back as result, everything else is thrown. */
export async function updateStaffMember(id: string, input: UpdateStaffMemberInput): Promise<UpdateStaffMemberResult> {
    const { data, error } = await supabase
        .from('staff_members')
        .update({ first_name: input.firstName, last_name: input.lastName, role: input.role, is_active: input.isActive })
        .eq('id', id)
        .select('id');

    if (error) {
        const rejection = parseUpdateError(error);
        if (rejection === null) throw new Error(`staff_members konnte nicht gespeichert werden: ${error.message}`);
        return rejection;
    }

    // RLS does not fail, it hides the row: without `select` this would look like a success.
    if (data.length === 0) return { ok: false, code: 'nicht_gefunden', fields: [] };
    return { ok: true };
}

/** `null` for every error that is not an expected rejection. */
export function parseUpdateError(error: { code: string; message: string }): Extract<UpdateStaffMemberResult, { ok: false }> | null {
    if (error.code === FOREIGN_KEY_VIOLATION) return { ok: false, code: 'ungueltige_eingabe', fields: ['role'] };
    if (isAdminGuardCode(error.message)) return { ok: false, code: error.message, fields: [] };
    return null;
}

export function isAdminGuardCode(value: unknown): value is AdminGuardCode {
    return typeof value === 'string' && (ADMIN_GUARD_CODES as readonly string[]).includes(value);
}

/** `null` for `serverfehler` and anything that is not a known answer of the function. */
export function parseRejection(body: unknown): Extract<CreateStaffMemberResult, { ok: false }> | null {
    if (!isRecord(body) || !isCreateStaffMemberErrorCode(body.error) || body.error === 'serverfehler') return null;
    const fields: unknown[] = Array.isArray(body.fields) ? body.fields : [];
    return { ok: false, code: body.error, fields: INPUT_FIELDS.filter((field: CreateStaffMemberField): boolean => fields.includes(field)) };
}

async function readJson(context: unknown): Promise<unknown> {
    if (!(context instanceof Response)) return null;
    try {
        return (await context.json()) as unknown;
    } catch {
        return null;
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
