/**
 * Read access to `staff_members`. RLS lets every staff member read their own row and admins all rows.
 */

import { supabase } from './supabase';
import type { Tables } from '../types/database.types';

export type StaffMemberProfile = Pick<Tables<'staff_members'>, 'first_name' | 'last_name' | 'email'>;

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
