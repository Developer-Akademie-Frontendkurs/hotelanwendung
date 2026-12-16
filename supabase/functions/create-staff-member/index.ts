/**
 * Creates a staff member: auth account with start password + row in `staff_members` (E52–E54).
 *
 * Only active admins may call it. The function checks that itself (`verify_jwt = false` in
 * config.toml: the gateway check does not understand the new `sb_…` API keys). The service role
 * key stays on the server (E35).
 *
 * Request:  POST, `Authorization: Bearer <access token>`, JSON `CreateStaffMemberInput`
 * Response: 201 `{ id }` or `{ error, fields? }` (see `_shared/createStaffMemberResponse.ts`)
 */

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { validateStaffMemberInput, type CreateStaffMemberInput } from '../_shared/staffMemberInput.ts';
import type { CreateStaffMemberErrorBody, CreateStaffMemberSuccessBody } from '../_shared/createStaffMemberResponse.ts';

// The token in the Authorization header is the protection, not the origin – no cookies involved.
const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const NO_SESSION = { persistSession: false, autoRefreshToken: false } as const;

// Postgres: foreign key violation – here an unknown role code.
const FOREIGN_KEY_VIOLATION = '23503';

Deno.serve(async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
    if (request.method !== 'POST') return respond(405, { error: 'ungueltige_eingabe' });

    try {
        return await handleCreate(request);
    } catch (error: unknown) {
        console.error('create-staff-member:', error);
        return respond(500, { error: 'serverfehler' });
    }
});

async function handleCreate(request: Request): Promise<Response> {
    const url = requireEnv('SUPABASE_URL');
    const serviceClient = createClient(url, requireEnv('SUPABASE_SERVICE_ROLE_KEY'), { auth: NO_SESSION });

    const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (token === '') return respond(401, { error: 'nicht_angemeldet' });

    // Fails for anything that is not a valid user session, including the bare publishable key.
    const { data: userData, error: userError } = await serviceClient.auth.getUser(token);
    if (userError || !userData.user) return respond(401, { error: 'nicht_angemeldet' });

    // Asked with the caller's token, so is_admin() sees the caller (active admin, E53).
    const callerClient = createClient(url, requireEnv('SUPABASE_ANON_KEY'), { auth: NO_SESSION, global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: isAdmin, error: adminError } = await callerClient.rpc('is_admin');
    if (adminError) throw new Error(`is_admin: ${adminError.message}`);
    if (isAdmin !== true) return respond(403, { error: 'keine_berechtigung' });

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return respond(400, { error: 'ungueltige_eingabe', fields: [] });
    }

    const validation = validateStaffMemberInput(body);
    if (!validation.ok) return respond(400, { error: 'ungueltige_eingabe', fields: validation.fields });

    return await createStaffMember(serviceClient, validation.input);
}

async function createStaffMember(serviceClient: SupabaseClient, input: CreateStaffMemberInput): Promise<Response> {
    const { data: created, error: createError } = await serviceClient.auth.admin.createUser({ email: input.email, password: input.password, email_confirm: true });
    if (createError) {
        if (createError.code === 'email_exists') return respond(409, { error: 'email_vergeben' });
        if (createError.code === 'weak_password') return respond(400, { error: 'ungueltige_eingabe', fields: ['password'] });
        throw new Error(`auth.admin.createUser: ${createError.message}`);
    }

    const userId = created.user.id;
    // `email` is overwritten from auth.users by a trigger; the column only needs a value.
    const { error: insertError } = await serviceClient
        .from('staff_members')
        .insert({ id: userId, role: input.role, first_name: input.firstName, last_name: input.lastName, email: '' });

    if (insertError) {
        // Rollback: no auth account without staff row. The role is not checked beforehand – the foreign key decides.
        const { error: deleteError } = await serviceClient.auth.admin.deleteUser(userId);
        if (deleteError) console.error(`create-staff-member: rollback of ${userId} failed:`, deleteError.message);
        if (insertError.code === FOREIGN_KEY_VIOLATION) return respond(400, { error: 'ungueltige_eingabe', fields: ['role'] });
        throw new Error(`staff_members: ${insertError.message}`);
    }

    return respond(201, { id: userId });
}

function respond(status: number, body: CreateStaffMemberSuccessBody | CreateStaffMemberErrorBody): Response {
    return new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
}

function requireEnv(name: string): string {
    const value = Deno.env.get(name);
    if (!value) throw new Error(`${name} is not set`);
    return value;
}
