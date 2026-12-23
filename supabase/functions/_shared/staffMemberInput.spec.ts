import { describe, expect, it } from 'vitest';
import { hasStaffMemberChanges, validateStaffMemberInput, validateStaffMemberUpdate, type UpdateStaffMemberInput } from './staffMemberInput';

const valid = { firstName: 'Erika', lastName: 'Muster', email: 'erika@karawanken-hof.at', role: 'staff', password: 'zwölf-zeichen' };

describe('validateStaffMemberInput', () => {
    it('accepts valid input and normalizes names and email', () => {
        expect(validateStaffMemberInput({ ...valid, firstName: '  Erika ', lastName: ' Muster', email: ' Erika@Karawanken-Hof.AT ' })).toEqual({ ok: true, input: valid });
    });

    it('keeps spaces in the password', () => {
        const result = validateStaffMemberInput({ ...valid, password: '  mit leerzeichen  ' });
        expect(result.ok && result.input.password).toBe('  mit leerzeichen  ');
    });

    it.each([null, 'text', 42, []])('reports every field for %j', (value: unknown) => {
        expect(validateStaffMemberInput(value)).toEqual({ ok: false, fields: ['firstName', 'lastName', 'email', 'role', 'password'] });
    });

    it('treats non-string values as missing', () => {
        expect(validateStaffMemberInput({ ...valid, firstName: 1, role: null })).toEqual({ ok: false, fields: ['firstName', 'role'] });
    });

    it('rejects whitespace-only and too long names', () => {
        expect(validateStaffMemberInput({ ...valid, firstName: '   ', lastName: 'x'.repeat(101) })).toEqual({ ok: false, fields: ['firstName', 'lastName'] });
        expect(validateStaffMemberInput({ ...valid, lastName: 'x'.repeat(100) }).ok).toBe(true);
    });

    it.each(['keine-mail', 'a@b', 'a b@c.de', '@karawanken-hof.at', `${'x'.repeat(250)}@a.at`])('rejects the email %s', (email: string) => {
        expect(validateStaffMemberInput({ ...valid, email })).toEqual({ ok: false, fields: ['email'] });
    });

    it('requires 12 to 72 bytes of password', () => {
        expect(validateStaffMemberInput({ ...valid, password: 'x'.repeat(11) })).toEqual({ ok: false, fields: ['password'] });
        expect(validateStaffMemberInput({ ...valid, password: 'x'.repeat(12) }).ok).toBe(true);
        expect(validateStaffMemberInput({ ...valid, password: 'x'.repeat(72) }).ok).toBe(true);
        expect(validateStaffMemberInput({ ...valid, password: 'x'.repeat(73) })).toEqual({ ok: false, fields: ['password'] });
        // 36 umlauts are 36 characters but 72 bytes – one more is too long for bcrypt.
        expect(validateStaffMemberInput({ ...valid, password: 'ä'.repeat(37) })).toEqual({ ok: false, fields: ['password'] });
    });
});

const validUpdate: UpdateStaffMemberInput = { firstName: 'Erika', lastName: 'Muster', role: 'staff', isActive: true };

describe('validateStaffMemberUpdate', () => {
    it('accepts valid input and trims names and role', () => {
        expect(validateStaffMemberUpdate({ firstName: '  Erika ', lastName: ' Muster', role: ' admin ', isActive: false })).toEqual({
            ok: true,
            input: { firstName: 'Erika', lastName: 'Muster', role: 'admin', isActive: false },
        });
    });

    it('rejects whitespace-only and too long names with the same limit as creating', () => {
        expect(validateStaffMemberUpdate({ ...validUpdate, firstName: '   ', lastName: 'x'.repeat(101) })).toEqual({ ok: false, fields: ['firstName', 'lastName'] });
        expect(validateStaffMemberUpdate({ ...validUpdate, lastName: 'x'.repeat(100) }).ok).toBe(true);
    });

    it('requires a role', () => {
        expect(validateStaffMemberUpdate({ ...validUpdate, role: ' ' })).toEqual({ ok: false, fields: ['role'] });
    });
});

describe('hasStaffMemberChanges', () => {
    it('is false for identical values', () => {
        expect(hasStaffMemberChanges(validUpdate, { ...validUpdate })).toBe(false);
    });

    it('ignores spaces around names', () => {
        expect(hasStaffMemberChanges(validUpdate, { ...validUpdate, firstName: ' Erika  ', lastName: 'Muster ' })).toBe(false);
    });

    it.each([
        ['firstName', { firstName: 'Erik' }],
        ['lastName', { lastName: 'Musterfrau' }],
        ['role', { role: 'admin' }],
        ['isActive', { isActive: false }],
    ] as const)('detects a change of %s', (_field: string, change: Partial<UpdateStaffMemberInput>) => {
        expect(hasStaffMemberChanges(validUpdate, { ...validUpdate, ...change })).toBe(true);
    });

    it('is false again once a change is undone', () => {
        const changed: UpdateStaffMemberInput = { ...validUpdate, firstName: 'Erik' };
        expect(hasStaffMemberChanges(validUpdate, changed)).toBe(true);
        expect(hasStaffMemberChanges(validUpdate, { ...changed, firstName: 'Erika' })).toBe(false);
    });
});
