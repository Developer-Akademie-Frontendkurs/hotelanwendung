import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { adminCredentials, anonClient, serviceClient, signInClient } from './helpers/clients';
import { createAuthUser, createStaffMember, type AuthUser, type StaffMember } from './helpers/fixtures';
import type { CreateStaffMemberInput } from '../functions/_shared/staffMemberInput';

/**
 * Edge Function `create-staff-member` (E52–E54). Served by `pnpm db:start` together with the database.
 *
 * Plain `fetch` instead of `functions.invoke`: the tests check status and body exactly as the
 * function sends them.
 */

const FUNCTION_URL = `${process.env.VITE_SUPABASE_URL ?? ''}/functions/v1/create-staff-member`;

type FunctionResponse = { status: number; body: unknown };

async function callFunction(accessToken: string | null, body: unknown, options: { rawBody?: string } = {}): Promise<FunctionResponse> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '' };
    if (accessToken !== null) headers.Authorization = `Bearer ${accessToken}`;
    const response = await fetch(FUNCTION_URL, { method: 'POST', headers, body: options.rawBody ?? JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
}

async function accessTokenOf(client: SupabaseClient): Promise<string> {
    const { data } = await client.auth.getSession();
    if (!data.session) throw new Error('Keine Sitzung');
    return data.session.access_token;
}

let counter = 0;

function validInput(overrides: Partial<CreateStaffMemberInput> = {}): CreateStaffMemberInput {
    counter += 1;
    return {
        firstName: 'Erika',
        lastName: 'Muster',
        email: `neu-${String(counter)}-${crypto.randomUUID().slice(0, 8)}@test.karawanken-hof.local`,
        role: 'staff',
        password: `start-${crypto.randomUUID()}`,
        ...overrides,
    };
}

async function authUserIdByEmail(email: string): Promise<string | null> {
    const { data, error } = await serviceClient.auth.admin.listUsers({ perPage: 1000 });
    if (error) throw new Error(error.message);
    return data.users.find((user) => user.email === email)?.id ?? null;
}

/** Deletes the account created by the function; the cascade removes the staff row. */
function cleanupCreated(id: string): void {
    onTestFinished(async () => {
        const { error } = await serviceClient.auth.admin.deleteUser(id);
        if (error) throw new Error(`Aufräumen: auth.users ${id} — ${error.message}`);
    });
}

describe('Edge Function create-staff-member', () => {
    let adminToken: string;
    let staffToken: string;
    let staff: StaffMember;
    let guest: AuthUser;

    beforeAll(async () => {
        // One clear message instead of a 503 in every test: Kong cannot reach the edge runtime.
        const probe = await callFunction(null, {});
        if (probe.status !== 401) {
            throw new Error(
                `Edge Function nicht erreichbar (${String(probe.status)}: ${JSON.stringify(probe.body)}). Lokale Instanz neu starten: \`pnpm db:stop && pnpm db:start\`.`,
            );
        }

        [staff, guest] = await Promise.all([createStaffMember('staff'), createAuthUser()]);
        const [adminClient, staffClient] = await Promise.all([signInClient(adminCredentials.email, adminCredentials.password), signInClient(staff.email, staff.password)]);
        [adminToken, staffToken] = await Promise.all([accessTokenOf(adminClient), accessTokenOf(staffClient)]);
    });

    afterAll(async () => {
        await Promise.all([staff.cleanup(), guest.cleanup()]);
    });

    describe('Berechtigung', () => {
        it('ohne Authorization-Header → 401 nicht_angemeldet', async () => {
            expect(await callFunction(null, validInput())).toEqual({ status: 401, body: { error: 'nicht_angemeldet' } });
        });

        it('mit dem Publishable Key statt einer Sitzung → 401 nicht_angemeldet', async () => {
            const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';
            expect(await callFunction(publishableKey, validInput())).toEqual({ status: 401, body: { error: 'nicht_angemeldet' } });
        });

        it('als Mitarbeiter:in ohne Admin-Rolle → 403 keine_berechtigung, nichts angelegt', async () => {
            const input = validInput();
            expect(await callFunction(staffToken, input)).toEqual({ status: 403, body: { error: 'keine_berechtigung' } });
            expect(await authUserIdByEmail(input.email)).toBeNull();
        });

        it('als angemeldeter Gast ohne staff_members-Zeile → 403 keine_berechtigung', async () => {
            const guestClient = await signInClient(guest.email, guest.password);
            expect(await callFunction(await accessTokenOf(guestClient), validInput())).toEqual({ status: 403, body: { error: 'keine_berechtigung' } });
        });

        it('anonClient kann staff_members weiterhin nicht direkt beschreiben', async () => {
            const { error } = await anonClient.from('staff_members').insert({ id: guest.id, role: 'staff', first_name: 'X', last_name: 'Y', email: '' });
            expect(error).not.toBeNull();
        });
    });

    describe('Eingaben', () => {
        it('kein JSON → 400 ungueltige_eingabe', async () => {
            expect(await callFunction(adminToken, null, { rawBody: 'kein json' })).toEqual({ status: 400, body: { error: 'ungueltige_eingabe', fields: [] } });
        });

        it('leerer Body → alle Felder ungültig', async () => {
            expect(await callFunction(adminToken, {})).toEqual({
                status: 400,
                body: { error: 'ungueltige_eingabe', fields: ['firstName', 'lastName', 'email', 'role', 'password'] },
            });
        });

        it('Passwort mit 11 Zeichen und kaputte E-Mail → 400 mit genau diesen Feldern, nichts angelegt', async () => {
            const input = validInput({ email: 'keine-mail', password: 'elf-zeichen' });
            expect(await callFunction(adminToken, input)).toEqual({ status: 400, body: { error: 'ungueltige_eingabe', fields: ['email', 'password'] } });
        });

        it('Namen nur aus Leerzeichen → 400 firstName, lastName', async () => {
            expect(await callFunction(adminToken, validInput({ firstName: '   ', lastName: '' }))).toEqual({
                status: 400,
                body: { error: 'ungueltige_eingabe', fields: ['firstName', 'lastName'] },
            });
        });

        it('E-Mail schon vergeben → 409 email_vergeben, keine staff_members-Zeile', async () => {
            expect(await callFunction(adminToken, validInput({ email: guest.email }))).toEqual({ status: 409, body: { error: 'email_vergeben' } });
            const { data } = await serviceClient.from('staff_members').select('id').eq('id', guest.id);
            expect(data).toEqual([]);
        });

        it('unbekannte Rolle → 400 role, und der schon angelegte Account wird zurückgerollt', async () => {
            const input = validInput({ role: 'gibt-es-nicht' });
            expect(await callFunction(adminToken, input)).toEqual({ status: 400, body: { error: 'ungueltige_eingabe', fields: ['role'] } });
            expect(await authUserIdByEmail(input.email)).toBeNull();
        });
    });

    describe('Anlegen', () => {
        it('legt Account und aktive staff_members-Zeile an; Namen getrimmt, E-Mail klein', async () => {
            const input = validInput({ firstName: '  Erika ', lastName: ' Muster  ' });
            const response = await callFunction(adminToken, { ...input, email: `  ${input.email.toUpperCase()} ` });

            expect(response.status).toBe(201);
            const id = (response.body as { id: string }).id;
            cleanupCreated(id);

            const { data } = await serviceClient.from('staff_members').select('role, first_name, last_name, email, is_active').eq('id', id).single();
            expect(data).toEqual({ role: 'staff', first_name: 'Erika', last_name: 'Muster', email: input.email, is_active: true });
        });

        it('die neue Person kann sich mit dem Startpasswort anmelden und ist Personal, aber kein Admin', async () => {
            const input = validInput();
            const response = await callFunction(adminToken, input);
            expect(response.status).toBe(201);
            cleanupCreated((response.body as { id: string }).id);

            const client = await signInClient(input.email, input.password);
            const [isStaff, isAdmin] = await Promise.all([client.rpc('is_staff'), client.rpc('is_admin')]);
            expect({ isStaff: isStaff.data, isAdmin: isAdmin.data }).toEqual({ isStaff: true, isAdmin: false });
        });
    });
});
