import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn();
const select = vi.fn();
const eq = vi.fn(() => ({ select }));
const update = vi.fn(() => ({ eq }));
const from = vi.fn(() => ({ update }));
vi.mock('./supabase', () => ({ supabase: { functions: { invoke }, from } }));

const { createStaffMember, updateStaffMember } = await import('./staff.service');

const input = { firstName: 'Erika', lastName: 'Muster', email: 'erika@karawanken-hof.at', role: 'staff', password: 'start-passwort-1' };

function httpError(status: number, body: string): { data: null; error: FunctionsHttpError } {
    return { data: null, error: new FunctionsHttpError(new Response(body, { status, headers: { 'Content-Type': 'application/json' } })) };
}

beforeEach((): void => {
    invoke.mockReset();
    select.mockReset();
});

describe('createStaffMember', () => {
    it('sends the input to the Edge Function and returns the new id', async () => {
        invoke.mockResolvedValue({ data: { id: 'neu-1' }, error: null });

        await expect(createStaffMember(input)).resolves.toEqual({ ok: true, id: 'neu-1' });
        expect(invoke).toHaveBeenCalledWith('create-staff-member', { body: input });
    });

    it('returns invalid fields as rejection, in form order and without unknown names', async () => {
        invoke.mockResolvedValue(httpError(400, JSON.stringify({ error: 'ungueltige_eingabe', fields: ['password', 'unbekannt', 'email'] })));

        await expect(createStaffMember(input)).resolves.toEqual({ ok: false, code: 'ungueltige_eingabe', fields: ['email', 'password'] });
    });

    it.each([
        [409, 'email_vergeben'],
        [401, 'nicht_angemeldet'],
        [403, 'keine_berechtigung'],
    ])('returns %i %s as rejection without fields', async (status: number, code: string) => {
        invoke.mockResolvedValue(httpError(status, JSON.stringify({ error: code })));

        await expect(createStaffMember(input)).resolves.toEqual({ ok: false, code, fields: [] });
    });

    it('throws on serverfehler', async () => {
        invoke.mockResolvedValue(httpError(500, JSON.stringify({ error: 'serverfehler' })));

        await expect(createStaffMember(input)).rejects.toThrow('create-staff-member ist fehlgeschlagen.');
    });

    it('throws on an unknown code or a body that is no JSON (e.g. the gateway)', async () => {
        invoke.mockResolvedValueOnce(httpError(400, JSON.stringify({ error: 'neuer_code' })));
        await expect(createStaffMember(input)).rejects.toThrow();

        invoke.mockResolvedValueOnce(httpError(503, 'name resolution failed'));
        await expect(createStaffMember(input)).rejects.toThrow();
    });

    it('throws when the function is not reachable', async () => {
        invoke.mockResolvedValue({ data: null, error: new FunctionsFetchError(new TypeError('Failed to fetch')) });

        await expect(createStaffMember(input)).rejects.toThrow('create-staff-member nicht erreichbar');
    });

    it('throws on a success answer without id', async () => {
        invoke.mockResolvedValue({ data: {}, error: null });

        await expect(createStaffMember(input)).rejects.toThrow('unerwartete Antwort');
    });
});

describe('updateStaffMember', () => {
    const changes = { firstName: 'Erika', lastName: 'Muster', role: 'admin', isActive: false };

    it('updates exactly the row with the given id', async () => {
        select.mockResolvedValue({ data: [{ id: 'id-1' }], error: null });

        await expect(updateStaffMember('id-1', changes)).resolves.toEqual({ ok: true });
        expect(from).toHaveBeenCalledWith('staff_members');
        expect(update).toHaveBeenCalledWith({ first_name: 'Erika', last_name: 'Muster', role: 'admin', is_active: false });
        expect(eq).toHaveBeenCalledWith('id', 'id-1');
    });

    it('returns nicht_gefunden when no row was hit (deleted or hidden by RLS)', async () => {
        select.mockResolvedValue({ data: [], error: null });

        await expect(updateStaffMember('id-1', changes)).resolves.toEqual({ ok: false, code: 'nicht_gefunden', fields: [] });
    });

    it.each(['eigene_admin_rechte', 'letzter_admin'])('returns the trigger code %s as rejection', async (code: string) => {
        select.mockResolvedValue({ data: null, error: { code: 'P0001', message: code } });

        await expect(updateStaffMember('id-1', changes)).resolves.toEqual({ ok: false, code, fields: [] });
    });

    it('returns an unknown role as invalid role field', async () => {
        select.mockResolvedValue({ data: null, error: { code: '23503', message: 'violates foreign key constraint' } });

        await expect(updateStaffMember('id-1', changes)).resolves.toEqual({ ok: false, code: 'ungueltige_eingabe', fields: ['role'] });
    });

    it('throws on any other error, including unknown trigger messages', async () => {
        select.mockResolvedValueOnce({ data: null, error: { code: 'P0001', message: 'anderer_fehler' } });
        await expect(updateStaffMember('id-1', changes)).rejects.toThrow('staff_members konnte nicht gespeichert werden');

        select.mockResolvedValueOnce({ data: null, error: { code: '', message: 'Failed to fetch' } });
        await expect(updateStaffMember('id-1', changes)).rejects.toThrow();
    });
});
