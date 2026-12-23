import type { StaffMemberListItem } from '../../../shared/services/staff.service';
import { getInitials } from '../../../shared/ui/initials';
import type { StaffRowView } from './staff.template';

const DATE_FORMAT = new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Vienna' });

/** Alphabetical by last name, then first name (German collation, umlauts included). */
export function sortStaffMembers(staffMembers: readonly StaffMemberListItem[]): StaffMemberListItem[] {
    return [...staffMembers].sort(
        (a: StaffMemberListItem, b: StaffMemberListItem): number =>
            a.lastName.localeCompare(b.lastName, 'de', { sensitivity: 'base' }) || a.firstName.localeCompare(b.firstName, 'de', { sensitivity: 'base' }),
    );
}

export function buildStaffRows(staffMembers: readonly StaffMemberListItem[]): StaffRowView[] {
    return sortStaffMembers(staffMembers).map(
        (staffMember: StaffMemberListItem): StaffRowView => ({
            id: staffMember.id,
            initials: getInitials(staffMember.firstName, staffMember.lastName),
            fullName: `${staffMember.firstName} ${staffMember.lastName}`,
            email: staffMember.email,
            roleLabel: staffMember.roleLabel,
            isActive: staffMember.isActive,
            createdAtLabel: DATE_FORMAT.format(new Date(staffMember.createdAt)),
        }),
    );
}
