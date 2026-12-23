import { describe, expect, it } from 'vitest';
import type { StaffMemberListItem } from '../../../shared/services/staff.service';
import { buildStaffRows, sortStaffMembers } from './staffList';

function staffMember(firstName: string, lastName: string, overrides: Partial<StaffMemberListItem> = {}): StaffMemberListItem {
    return {
        id: `${firstName}-${lastName}`,
        firstName,
        lastName,
        email: `${firstName.toLowerCase()}@karawanken-hof.at`,
        role: 'staff',
        roleLabel: 'Mitarbeiter:in',
        isActive: true,
        createdAt: '2026-12-02T10:00:00Z',
        ...overrides,
    };
}

describe('sortStaffMembers', () => {
    it('sorts by last name, then first name', () => {
        const sorted = sortStaffMembers([staffMember('Maria', 'Huber'), staffMember('Anna', 'Huber'), staffMember('Paul', 'Berger')]);
        expect(sorted.map((member) => `${member.firstName} ${member.lastName}`)).toEqual(['Paul Berger', 'Anna Huber', 'Maria Huber']);
    });

    it('sorts umlauts like their base letter and ignores case', () => {
        const sorted = sortStaffMembers([staffMember('Eva', 'Zach'), staffMember('Lena', 'österreicher'), staffMember('Tom', 'Oz')]);
        expect(sorted.map((member) => member.lastName)).toEqual(['österreicher', 'Oz', 'Zach']);
    });

    it('keeps inactive members in alphabetical order', () => {
        const sorted = sortStaffMembers([staffMember('Eva', 'Zach'), staffMember('Paul', 'Berger', { isActive: false })]);
        expect(sorted.map((member) => member.lastName)).toEqual(['Berger', 'Zach']);
    });

    it('does not mutate the input', () => {
        const input = [staffMember('Eva', 'Zach'), staffMember('Paul', 'Berger')];
        sortStaffMembers(input);
        expect(input[0]?.lastName).toBe('Zach');
    });
});

describe('buildStaffRows', () => {
    it('prepares initials, full name and the creation date', () => {
        const [row] = buildStaffRows([staffMember('Maria', 'Huber', { createdAt: '2026-12-02T10:00:00Z' })]);
        expect(row).toEqual({
            id: 'Maria-Huber',
            initials: 'MH',
            fullName: 'Maria Huber',
            email: 'maria@karawanken-hof.at',
            roleLabel: 'Mitarbeiter:in',
            isActive: true,
            createdAtLabel: '02.12.2026',
        });
    });
});
