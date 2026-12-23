import type { CreateStaffMemberField } from '../../../../supabase/functions/_shared/staffMemberInput';
import { NAME_MAX_LENGTH, PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH } from '../../../../supabase/functions/_shared/staffMemberInput';
import type { CreateStaffMemberErrorCode } from '../../../../supabase/functions/_shared/createStaffMemberResponse';
import type { UpdateStaffMemberRejectionCode } from '../../../shared/services/staff.service';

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

/** Form-level text per rejection of `updateStaffMember()`. */
export const UPDATE_STAFF_MEMBER_ERROR_TEXTS: Record<UpdateStaffMemberRejectionCode, string> = {
    eigene_admin_rechte: 'Die eigene Rolle und den eigenen Status kann nur eine andere Administratorin oder ein anderer Administrator ändern.',
    letzter_admin: 'Es muss mindestens eine aktive Person mit der Rolle Administration geben.',
    nicht_gefunden: 'Diese Person gibt es nicht mehr oder sie darf nicht mehr bearbeitet werden. Bitte die Seite neu laden.',
    ungueltige_eingabe: 'Bitte die markierten Felder prüfen.',
};

/** For everything `updateStaffMember()` throws. */
export const UPDATE_STAFF_MEMBER_FAILED_TEXT = 'Speichern gerade nicht möglich. Bitte später erneut versuchen.';
