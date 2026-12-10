/**
 * Read access to `staff_members`. RLS lets every staff member read their own row.
 */

import { supabase } from './supabase';
import type { Tables } from '../types/database.types';

export type StaffMemberProfile = Pick<Tables<'staff_members'>, 'first_name' | 'last_name' | 'email'>;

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
