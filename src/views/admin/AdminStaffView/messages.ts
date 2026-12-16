import type { CreateStaffMemberField } from '../../../../supabase/functions/_shared/staffMemberInput';
import { NAME_MAX_LENGTH, PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH } from '../../../../supabase/functions/_shared/staffMemberInput';
import type { CreateStaffMemberErrorCode } from '../../../../supabase/functions/_shared/createStaffMemberResponse';

/** Form-level text per code of `create-staff-member`; `serverfehler` also covers thrown errors. */
export const CREATE_STAFF_MEMBER_ERROR_TEXTS: Record<CreateStaffMemberErrorCode, string> = {
    nicht_angemeldet: 'Die Sitzung ist abgelaufen. Bitte erneut anmelden.',
    keine_berechtigung: 'Nur Administrator:innen dürfen Mitarbeitende anlegen.',
    ungueltige_eingabe: 'Bitte die markierten Felder prüfen.',
    email_vergeben: 'Diese E-Mail-Adresse ist bereits vergeben.',
    serverfehler: 'Anlegen gerade nicht möglich. Bitte später erneut versuchen.',
};

export const STAFF_MEMBER_FIELD_ERROR_TEXTS: Record<CreateStaffMemberField, string> = {
    firstName: `Bitte einen Vornamen angeben (höchstens ${String(NAME_MAX_LENGTH)} Zeichen).`,
    lastName: `Bitte einen Nachnamen angeben (höchstens ${String(NAME_MAX_LENGTH)} Zeichen).`,
    email: 'Bitte eine gültige E-Mail-Adresse angeben.',
    role: 'Bitte eine Rolle auswählen.',
    password: `Das Passwort braucht mindestens ${String(PASSWORD_MIN_LENGTH)} und höchstens ${String(PASSWORD_MAX_BYTES)} Zeichen.`,
};
