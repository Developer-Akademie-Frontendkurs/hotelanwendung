/**
 * Staff sign-in via Supabase Auth.
 *
 * Expected rejections (wrong credentials, account without active staff role) come back as
 * `{ ok: false, reason }`; every other failure is thrown.
 */

import { supabase } from './supabase';

export type SignInRejection = 'invalid-credentials' | 'not-staff';

export type SignInResult = { ok: true } | { ok: false; reason: SignInRejection };

export async function signInStaff(email: string, password: string): Promise<SignInResult> {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
        if (error.code === 'invalid_credentials') return { ok: false, reason: 'invalid-credentials' };
        throw new Error(`Anmeldung fehlgeschlagen: ${error.message}`);
    }

    // A valid auth user is not necessarily staff (e.g. deactivated) – don't keep that session.
    if (!(await checkIsStaff())) {
        await signOut();
        return { ok: false, reason: 'not-staff' };
    }

    return { ok: true };
}

export async function signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(`Abmelden fehlgeschlagen: ${error.message}`);
}

/** Id of the signed-in user – `null` without session. */
export async function getCurrentUserId(): Promise<string | null> {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(`Sitzung konnte nicht gelesen werden: ${error.message}`);
    return data.session?.user.id ?? null;
}

/** `true` if a session exists and its user is an active staff member. */
export async function isStaffSignedIn(): Promise<boolean> {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(`Sitzung konnte nicht gelesen werden: ${error.message}`);
    if (!data.session) return false;
    return checkIsStaff();
}

/** `true` if a session exists and its user is an active admin. */
export async function isAdminSignedIn(): Promise<boolean> {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(`Sitzung konnte nicht gelesen werden: ${error.message}`);
    if (!data.session) return false;

    const { data: isAdmin, error: rpcError } = await supabase.rpc('is_admin');
    if (rpcError) throw new Error(`is_admin konnte nicht geprüft werden: ${rpcError.message}`);
    return isAdmin;
}

async function checkIsStaff(): Promise<boolean> {
    const { data, error } = await supabase.rpc('is_staff');
    if (error) throw new Error(`is_staff konnte nicht geprüft werden: ${error.message}`);
    return data;
}
