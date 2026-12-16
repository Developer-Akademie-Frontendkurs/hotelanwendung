/**
 * Staff members: reading via RLS (own row, admins all rows) and creating via the Edge Function
 * `create-staff-member`, which only admins may call.
 */

import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Tables } from '../types/database.types';
import type { CreateStaffMemberField, CreateStaffMemberInput } from '../../../supabase/functions/_shared/staffMemberInput';
import { isCreateStaffMemberErrorCode, type CreateStaffMemberErrorCode } from '../../../supabase/functions/_shared/createStaffMemberResponse';

const INPUT_FIELDS: readonly CreateStaffMemberField[] = ['firstName', 'lastName', 'email', 'role', 'password'];

export type StaffMemberProfile = Pick<Tables<'staff_members'>, 'first_name' | 'last_name' | 'email'>;

export type StaffRoleOption = Pick<Tables<'staff_roles'>, 'code' | 'label'>;

/** Every code except `serverfehler` – that one is thrown. */
export type CreateStaffMemberRejectionCode = Exclude<CreateStaffMemberErrorCode, 'serverfehler'>;

export type CreateStaffMemberResult = { ok: true; id: string } | { ok: false; code: CreateStaffMemberRejectionCode; fields: CreateStaffMemberField[] };

export type StaffMemberListItem = {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    roleLabel: string;
    isActive: boolean;
    createdAt: string;
};

/** The signed-in staff member – `null` without session or staff row. */
export async function fetchCurrentStaffMember(): Promise<StaffMemberProfile | null> {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw new Error(`Sitzung konnte nicht gelesen werden: ${sessionError.message}`);
    const userId = sessionData.session?.user.id;
    if (!userId) return null;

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
