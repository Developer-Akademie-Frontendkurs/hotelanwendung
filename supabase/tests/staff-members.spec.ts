import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { adminCredentials, anonClient, serviceClient, signInClient } from './helpers/clients';
import { createAuthUser, createStaffMember, type AuthUser, type StaffMember } from './helpers/fixtures';

/**
 * Phase 11 — staff members and roles (E52–E54).
 *
 * Every role signs in once (rate limit, see `signInClient`). Tests that change the
 * global admin state restore it in `onTestFinished`: it runs even if the test fails,
 * and its own errors do not hide the test's error (unlike a throw in `finally`).
 */

const SEED_ADMIN_ID = '00000000-0000-4000-8000-00000000a001';

async function activeAdminIds(): Promise<string[]> {
    const { data, error } = await serviceClient.from('staff_members').select('id').eq('role', 'admin').eq('is_active', true);
    if (error) throw new Error(error.message);
    return (data as { id: string }[]).map((row) => row.id);
}

async function staffRow(id: string): Promise<{ role: string; is_active: boolean; last_name: string; email: string } | null> {
    const { data } = await serviceClient.from('staff_members').select('role, is_active, last_name, email').eq('id', id).maybeSingle();
    return data as { role: string; is_active: boolean; last_name: string; email: string } | null;
}

/** Codes from guard_staff_member_admins() arrive as message with errcode P0001 (E54). */
function expectRaised(error: PostgrestError | null, code: 'eigene_admin_rechte' | 'letzter_admin'): void {
    expect(error?.code).toBe('P0001');
    expect(error?.message).toBe(code);
}

async function roleChecks(client: SupabaseClient): Promise<{ isStaff: unknown; isAdmin: unknown }> {
    const [staff, admin] = await Promise.all([client.rpc('is_staff'), client.rpc('is_admin')]);
    return { isStaff: staff.data, isAdmin: admin.data };
}

describe('staff_members: Mitarbeitende und Rollen (E52–E54)', () => {
    let adminClient: SupabaseClient;
    let staffClient: SupabaseClient;
    let guestClient: SupabaseClient;
    let guest: AuthUser;
    let staff: StaffMember;
    let colleague: StaffMember;

    beforeAll(async () => {
        // Guard against leftovers of an aborted run instead of failing in 15 follow-up tests.
        const admins = await activeAdminIds();
        if (admins.length !== 1 || admins[0] !== SEED_ADMIN_ID) {
            throw new Error(`Erwartet: genau der Seed-Admin ist aktiver Admin, gefunden: ${JSON.stringify(admins)}. Bitte \`pnpm db:reset\` ausführen.`);
        }

        [guest, staff, colleague] = await Promise.all([createAuthUser(), createStaffMember('staff'), createStaffMember('staff')]);
        [adminClient, staffClient, guestClient] = await Promise.all([
            signInClient(adminCredentials.email, adminCredentials.password),
            signInClient(staff.email, staff.password),
            signInClient(guest.email, guest.password),
        ]);
    });

    afterAll(async () => {
        await Promise.all([guest.cleanup(), staff.cleanup(), colleague.cleanup()]);
    });

    describe('Seed (V18)', () => {
        it('1: genau ein aktiver Admin mit der lokalen E-Mail', async () => {
            const { data, error } = await serviceClient.from('staff_members').select('id, email, is_active').eq('role', 'admin');
            expect(error).toBeNull();
            expect(data).toEqual([{ id: SEED_ADMIN_ID, email: adminCredentials.email, is_active: true }]);
        });
    });

    describe('is_staff() und is_admin() (E53)', () => {
        it('2: Seed-Admin → true, true', async () => {
            expect(await roleChecks(adminClient)).toEqual({ isStaff: true, isAdmin: true });
        });

        it('3: anonym → false, false', async () => {
            expect(await roleChecks(anonClient)).toEqual({ isStaff: false, isAdmin: false });
        });

        it('4: angemeldeter Gast ohne Personalzeile → false, false', async () => {
            expect(await roleChecks(guestClient)).toEqual({ isStaff: false, isAdmin: false });
        });

        it('5: staff → true, false', async () => {
            expect(await roleChecks(staffClient)).toEqual({ isStaff: true, isAdmin: false });
        });

        it('6: deaktiviert → false, false', async () => {
            const inactive = await createStaffMember('admin', { isActive: false });
            onTestFinished(inactive.cleanup);

            const client = await signInClient(inactive.email, inactive.password);
            expect(await roleChecks(client)).toEqual({ isStaff: false, isAdmin: false });
        });
    });

    describe('RLS: wer sieht und schreibt was', () => {
        it('7: anonym sieht 0 Zeilen — und bekommt KEINEN Fehler', async () => {
            const { data, error } = await anonClient.from('staff_members').select('id');
            expect(error).toBeNull();
            expect(data).toHaveLength(0);
        });

        it('8: anonym darf nicht einfügen', async () => {
            const { error } = await anonClient.from('staff_members').insert({ id: guest.id, role: 'admin', first_name: 'X', last_name: 'Y', email: '' });
            expect(error?.code).toBe('42501');
        });

        it('9: angemeldeter Gast sieht 0 Zeilen', async () => {
            const { data, error } = await guestClient.from('staff_members').select('id');
            expect(error).toBeNull();
            expect(data).toHaveLength(0);
        });

        it('10: staff sieht genau die eigene Zeile', async () => {
            const { data, error } = await staffClient.from('staff_members').select('id');
            expect(error).toBeNull();
            expect(data).toEqual([{ id: staff.id }]);
        });

        it('11: staff darf nicht einfügen', async () => {
            const { error } = await staffClient.from('staff_members').insert({ id: guest.id, role: 'staff', first_name: 'X', last_name: 'Y', email: '' });
            expect(error?.code).toBe('42501');
        });

        it('12: staff ändert weder die eigene Rolle noch fremde Zeilen', async () => {
            // RLS filters an update instead of rejecting it: no error, 0 rows. Check the state.
            const ownRole = await staffClient.from('staff_members').update({ role: 'admin' }).eq('id', staff.id).select('id');
            const foreignRow = await staffClient.from('staff_members').update({ last_name: 'Geändert' }).eq('id', colleague.id).select('id');
            expect(ownRole.data).toEqual([]);
            expect(foreignRow.data).toEqual([]);
            expect((await staffRow(staff.id))?.role).toBe('staff');
            expect((await staffRow(colleague.id))?.last_name).toBe('Personal staff');
        });

        it('13: staff löscht keine fremde Zeile', async () => {
            const { data } = await staffClient.from('staff_members').delete().eq('id', colleague.id).select('id');
            expect(data).toEqual([]);
            expect(await staffRow(colleague.id)).not.toBeNull();
        });

        it('14: Admin sieht alle Zeilen', async () => {
            const all = await serviceClient.from('staff_members').select('id');
            const seen = await adminClient.from('staff_members').select('id');
            expect(seen.error).toBeNull();
            expect(seen.data).toHaveLength(all.data?.length ?? -1);
        });

        it('15: Admin legt an — email stammt aus auth.users, nicht aus der Anfrage', async () => {
            const user = await createAuthUser();
            onTestFinished(user.cleanup);

            const { error } = await adminClient
                .from('staff_members')
                .insert({ id: user.id, role: 'staff', first_name: 'Neu', last_name: 'Person', email: 'falsch@woanders.example' });
            expect(error).toBeNull();
            expect((await staffRow(user.id))?.email).toBe(user.email);
        });

        it('16: Admin ändert Rolle und Aktivität und löscht', async () => {
            const member = await createStaffMember('staff');
            onTestFinished(member.cleanup);

            const changed = await adminClient.from('staff_members').update({ role: 'admin', is_active: false }).eq('id', member.id).select('role, is_active');
            expect(changed.data).toEqual([{ role: 'admin', is_active: false }]);

            const deleted = await adminClient.from('staff_members').delete().eq('id', member.id).select('id');
            expect(deleted.data).toEqual([{ id: member.id }]);
            expect(await staffRow(member.id)).toBeNull();
        });

        it('22: staff_roles — staff liest, staff schreibt nicht, anonym sieht nichts', async () => {
            const staffReads = await staffClient.from('staff_roles').select('code').order('code');
            const staffWrites = await staffClient.from('staff_roles').insert({ code: 'reception', label: 'Rezeption' });
            const anonReads = await anonClient.from('staff_roles').select('code');
            expect(staffReads.data).toEqual([{ code: 'admin' }, { code: 'staff' }]);
            expect(staffWrites.error?.code).toBe('42501');
            expect(anonReads.data).toHaveLength(0);
        });

        it('23: E-Mail-Änderung in auth.users wird nachgezogen', async () => {
            const newEmail = `neu-${crypto.randomUUID().slice(0, 8)}@test.karawanken-hof.local`;
            const { error } = await serviceClient.auth.admin.updateUserById(colleague.id, { email: newEmail, email_confirm: true });
            expect(error).toBeNull();
            expect((await staffRow(colleague.id))?.email).toBe(newEmail);
        });
    });

    describe('Schutz der Admins (E54)', () => {
        it('17: Seed-Admin kann sich nicht selbst herabstufen, deaktivieren oder löschen', async () => {
            // A second admin exists, so only the self-protection can refuse.
            const other = await createStaffMember('admin');
            onTestFinished(other.cleanup);

            const demote = await adminClient.from('staff_members').update({ role: 'staff' }).eq('id', SEED_ADMIN_ID);
            const deactivate = await adminClient.from('staff_members').update({ is_active: false }).eq('id', SEED_ADMIN_ID);
            const remove = await adminClient.from('staff_members').delete().eq('id', SEED_ADMIN_ID);
            expectRaised(demote.error, 'eigene_admin_rechte');
            expectRaised(deactivate.error, 'eigene_admin_rechte');
            expectRaised(remove.error, 'eigene_admin_rechte');
        });

        it('18: der letzte aktive Admin lässt sich auch ohne Benutzer nicht entfernen', async () => {
            const demote = await serviceClient.from('staff_members').update({ role: 'staff' }).eq('id', SEED_ADMIN_ID);
            const deactivate = await serviceClient.from('staff_members').update({ is_active: false }).eq('id', SEED_ADMIN_ID);
            const remove = await serviceClient.from('staff_members').delete().eq('id', SEED_ADMIN_ID);
            expectRaised(demote.error, 'letzter_admin');
            expectRaised(deactivate.error, 'letzter_admin');
            expectRaised(remove.error, 'letzter_admin');
            expect(await activeAdminIds()).toEqual([SEED_ADMIN_ID]);
        });

        it('19: das Konto des letzten Admins lässt sich nicht löschen (Kaskade)', async () => {
            const { error } = await serviceClient.auth.admin.deleteUser(SEED_ADMIN_ID);
            expect(error).not.toBeNull();
            expect(await activeAdminIds()).toEqual([SEED_ADMIN_ID]);
        });

        it('20: mit zweitem Admin darf der Seed-Admin ihn herabstufen', async () => {
            const other = await createStaffMember('admin');
            onTestFinished(other.cleanup);

            const { data, error } = await adminClient.from('staff_members').update({ role: 'staff' }).eq('id', other.id).select('role');
            expect(error).toBeNull();
            expect(data).toEqual([{ role: 'staff' }]);
        });

        it('21: zwei Admins stufen sich gleichzeitig gegenseitig herab — genau einer gelingt', async () => {
            const [first, second] = await Promise.all([createStaffMember('admin'), createStaffMember('admin')]);
            // Order matters: reactivate the seed admin first, otherwise the test admins cannot be demoted.
            onTestFinished(async () => {
                const { error } = await serviceClient.from('staff_members').update({ is_active: true }).eq('id', SEED_ADMIN_ID);
                if (error) throw new Error(`Seed-Admin nicht reaktiviert — bitte \`pnpm db:reset\` ausführen: ${error.message}`);
                await Promise.all([first.cleanup(), second.cleanup()]);
            });

            const [firstClient, secondClient] = await Promise.all([signInClient(first.email, first.password), signInClient(second.email, second.password)]);
            // Seed admin out of the way, so first and second are the only active admins.
            const { error: deactivateError } = await serviceClient.from('staff_members').update({ is_active: false }).eq('id', SEED_ADMIN_ID);
            expect(deactivateError).toBeNull();

            const results = await Promise.all([
                firstClient.from('staff_members').update({ role: 'staff' }).eq('id', second.id).select('id'),
                secondClient.from('staff_members').update({ role: 'staff' }).eq('id', first.id).select('id'),
            ]);

            // Checks the outcome, not the timing. The losing request either overlaps and hits the
            // trigger (`letzter_admin`) or arrives after the other one committed: then its sender is
            // no admin anymore, RLS hides every row and the update silently matches 0 rows.
            const applied = results.filter((result) => result.error === null && result.data.length === 1);
            const rejected = results.filter((result) => result.error !== null || result.data.length === 0);
            expect(applied).toHaveLength(1);
            expect(rejected).toHaveLength(1);
            if (rejected[0]?.error) expectRaised(rejected[0].error, 'letzter_admin');
            expect(await activeAdminIds()).toHaveLength(1);
        });
    });
});
