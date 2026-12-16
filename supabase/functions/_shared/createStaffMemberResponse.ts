/**
 * Response contract of the Edge Function `create-staff-member` – shared by function, tests and frontend.
 *
 * Pure TypeScript without imports, like `staffMemberInput.ts`. Codes are German like the database codes (`ausgebucht` …).
 */

export const CREATE_STAFF_MEMBER_ERROR_CODES = ['nicht_angemeldet', 'keine_berechtigung', 'ungueltige_eingabe', 'email_vergeben', 'serverfehler'] as const;

export type CreateStaffMemberErrorCode = (typeof CREATE_STAFF_MEMBER_ERROR_CODES)[number];

export function isCreateStaffMemberErrorCode(value: unknown): value is CreateStaffMemberErrorCode {
    return typeof value === 'string' && (CREATE_STAFF_MEMBER_ERROR_CODES as readonly string[]).includes(value);
}

/** 201 */
export type CreateStaffMemberSuccessBody = { id: string };

/** 4xx/5xx. `fields` only with `ungueltige_eingabe`, using the request's field names. */
export type CreateStaffMemberErrorBody = { error: CreateStaffMemberErrorCode; fields?: string[] };
