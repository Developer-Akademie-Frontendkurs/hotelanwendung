[← Vorheriger Commit](002_2026-12-23_regeln-zum-bearbeiten.md) · [↑ Branch-Übersicht](../019_2026-12-16_staff-edit.md) · [📓 Index](../000_index.md)

# feat(admin): add staff update service and messages

- **Commit:** `eaea447`
- **Datum:** 2026-12-23
- **Autor:** Oliver Jung

## Worum geht es?

Zweiter Umsetzungsschritt: die **Service-Funktion** zum Speichern und die **Texte** für alle Ablehnungen. Dazu kommt ein kleiner Helfer `getCurrentUserId()`, mit dem der Dialog später die eigene Zeile erkennt.

```text
 src/shared/services/auth.service.ts              |  7 +++
 src/shared/services/staff.service.spec.ts        | 48 +++++++++++++++++++-
 src/shared/services/staff.service.ts             | 58 +++++++++++++++++++++---
 src/views/admin/AdminStaffView/messages.ts       | 12 +++++
 src/views/admin/AdminStaffView/staffList.spec.ts |  1 +
 5 files changed, 117 insertions(+), 9 deletions(-)
```

## 1. Speichern per direktem `update`

Datei: `src/shared/services/staff.service.ts`

```ts
/** Saves names, role and status. Trigger and foreign key rejections come back as result, everything else is thrown. */
export async function updateStaffMember(id: string, input: UpdateStaffMemberInput): Promise<UpdateStaffMemberResult> {
    const { data, error } = await supabase
        .from('staff_members')
        .update({ first_name: input.firstName, last_name: input.lastName, role: input.role, is_active: input.isActive })
        .eq('id', id)
        .select('id');

    if (error) {
        const rejection = parseUpdateError(error);
        if (rejection === null) throw new Error(`staff_members konnte nicht gespeichert werden: ${error.message}`);
        return rejection;
    }

    // RLS does not fail, it hides the row: without `select` this would look like a success.
    if (data.length === 0) return { ok: false, code: 'nicht_gefunden', fields: [] };
    return { ok: true };
}
```

**Warum keine Edge Function wie beim Anlegen?** Beim Anlegen musste ein Konto in `auth.users` entstehen – das geht nur mit dem Service-Role-Key. Beim Bearbeiten ändern sich nur Spalten in `staff_members`, und dafür gibt es seit Branch 015 die RLS-Policy `staff_members_update_admin`: Admins dürfen fremde Zeilen ändern. Ein direktes `update` mit dem normalen Client reicht also. Weniger bewegliche Teile, kein zusätzlicher Deploy.

### Die wichtigste Zeile: `.select('id')`

Diese Falle kennst du aus Branch 018, Commit 001 (der flaky Test):

> **Ein `UPDATE`, das RLS nicht sehen lässt, schlägt nicht fehl – es trifft einfach 0 Zeilen.**

Ohne `.select('id')` liefert Supabase bei einem Update weder Daten noch Fehler. Ein Update auf eine gelöschte Person, oder von jemandem, der inzwischen kein Admin mehr ist, sähe **genau so aus wie ein Erfolg**. Mit `.select('id')` (intern `RETURNING id`) kommen die tatsächlich geänderten Zeilen zurück – und „0 Zeilen" wird zum Code `nicht_gefunden`.

```text
Situation                                 error     data         Ergebnis
───────────────────────────────────────  ────────  ───────────  ─────────────────────────────
alles gut                                 null      [{ id }]     { ok: true }
Zeile gelöscht / RLS verbirgt sie         null      []           nicht_gefunden
Trigger lehnt ab                          P0001     null         eigene_admin_rechte / letzter_admin
unbekannte Rolle                          23503     null         ungueltige_eingabe, Feld role
alles andere (Netz, unbekannter Fehler)   …         null         geworfen
```

## 2. Fehler sortieren: erwartbar oder nicht?

```ts
/** Raised by the trigger `guard_staff_member_admins` (E54). */
const ADMIN_GUARD_CODES = ['eigene_admin_rechte', 'letzter_admin'] as const;

// Postgres: foreign key violation – here an unknown role code.
const FOREIGN_KEY_VIOLATION = '23503';

export type AdminGuardCode = (typeof ADMIN_GUARD_CODES)[number];

/** `nicht_gefunden`: the update hit no row – deleted or hidden by RLS. Everything else is thrown. */
export type UpdateStaffMemberRejectionCode = AdminGuardCode | 'nicht_gefunden' | 'ungueltige_eingabe';

export type UpdateStaffMemberResult = { ok: true } | { ok: false; code: UpdateStaffMemberRejectionCode; fields: UpdateStaffMemberField[] };
```

```ts
/** `null` for every error that is not an expected rejection. */
export function parseUpdateError(error: { code: string; message: string }): Extract<UpdateStaffMemberResult, { ok: false }> | null {
    if (error.code === FOREIGN_KEY_VIOLATION) return { ok: false, code: 'ungueltige_eingabe', fields: ['role'] };
    if (isAdminGuardCode(error.message)) return { ok: false, code: error.message, fields: [] };
    return null;
}

export function isAdminGuardCode(value: unknown): value is AdminGuardCode {
    return typeof value === 'string' && (ADMIN_GUARD_CODES as readonly string[]).includes(value);
}
```

Das Muster ist dasselbe wie bei `create_booking` und `createStaffMember`: **Erwartbare Ablehnungen** werden zu `{ ok: false, code, fields }`, alles andere wird **geworfen**. Für den Dialog heißt das: Er zeigt bei Ablehnungen einen passenden Text, bei geworfenen Fehlern einen allgemeinen.

Woher kommen die erwartbaren Fehler?

- **`eigene_admin_rechte` / `letzter_admin`** – der Trigger `guard_staff_member_admins` aus Branch 015 (Commit 005) wirft sie mit `raise exception '…' using errcode = 'P0001'`. Der Fehlertext **ist** der Code. Deshalb wird `error.message` geprüft – aber nur gegen die feste Liste. Ein unbekannter `P0001`-Text wird geworfen, nicht blind durchgereicht.
- **`23503`** – PostgreSQL-Code für eine Fremdschlüsselverletzung. Gibt es die gewählte Rolle in `staff_roles` nicht (mehr), lehnt die Datenbank ab. Der Service übersetzt das ins Formularfeld `role` – genau wie die Edge Function beim Anlegen.

Wieder sorgt `as const` + `(typeof X)[number]` + Type Guard dafür, dass Typ und Laufzeitprüfung aus **einer** Liste entstehen.

## 3. Die eigene Person erkennen

Datei: `src/shared/services/auth.service.ts`

```ts
/** Id of the signed-in user – `null` without session. */
export async function getCurrentUserId(): Promise<string | null> {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(`Sitzung konnte nicht gelesen werden: ${error.message}`);
    return data.session?.user.id ?? null;
}
```

Im Bearbeiten-Dialog sollen in der **eigenen** Zeile Rolle und Aktiv gesperrt sein – der Trigger würde es mit `eigene_admin_rechte` ohnehin ablehnen, aber es ist freundlicher, die Felder gar nicht erst anzubieten. Dafür muss die View wissen, wer angemeldet ist.

Gleichzeitig wird doppelter Code entfernt: `fetchCurrentStaffMember()` las die Sitzung bisher selbst aus.

```diff
 export async function fetchCurrentStaffMember(): Promise<StaffMemberProfile | null> {
-    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
-    if (sessionError) throw new Error(`Sitzung konnte nicht gelesen werden: ${sessionError.message}`);
-    const userId = sessionData.session?.user.id;
-    if (!userId) return null;
+    const userId = await getCurrentUserId();
+    if (userId === null) return null;
```

### Rolle in der Liste

```diff
 export type StaffMemberListItem = {
     id: string;
     firstName: string;
     lastName: string;
     email: string;
+    role: string;
     roleLabel: string;
```

Bisher kannte ein Listeneintrag nur die **Bezeichnung** der Rolle („Administration"). Zum Vorbelegen des Auswahlfelds braucht der Dialog aber den **Code** (`admin`). Der wurde in `fetchStaffMembers()` schon geladen, aber nicht weitergereicht. In `staffList.spec.ts` bekommt die Test-Fabrik deshalb `role: 'staff'` dazu.

## 4. Texte

Datei: `src/views/admin/AdminStaffView/messages.ts`

```ts
/** Form-level text per rejection of `updateStaffMember()`. */
export const UPDATE_STAFF_MEMBER_ERROR_TEXTS: Record<UpdateStaffMemberRejectionCode, string> = {
    eigene_admin_rechte: 'Die eigene Rolle und den eigenen Status kann nur eine andere Administratorin oder ein anderer Administrator ändern.',
    letzter_admin: 'Es muss mindestens eine aktive Person mit der Rolle Administration geben.',
    nicht_gefunden: 'Diese Person gibt es nicht mehr oder sie darf nicht mehr bearbeitet werden. Bitte die Seite neu laden.',
    ungueltige_eingabe: 'Bitte die markierten Felder prüfen.',
};

/** For everything `updateStaffMember()` throws. */
export const UPDATE_STAFF_MEMBER_FAILED_TEXT = 'Speichern gerade nicht möglich. Bitte später erneut versuchen.';
```

Die Texte erklären nicht nur **was** schiefging, sondern auch **was zu tun ist** („Bitte die Seite neu laden"). Der Text zu `nicht_gefunden` deckt bewusst beide Ursachen ab – gelöscht oder keine Berechtigung mehr –, denn der Service kann sie nicht unterscheiden: RLS verrät nicht, *warum* eine Zeile unsichtbar ist.

## 5. Tests mit einer Mock-Kette

Datei: `src/shared/services/staff.service.spec.ts`

```ts
const invoke = vi.fn();
const select = vi.fn();
const eq = vi.fn(() => ({ select }));
const update = vi.fn(() => ({ eq }));
const from = vi.fn(() => ({ update }));
vi.mock('./supabase', () => ({ supabase: { functions: { invoke }, from } }));
```

Der Supabase-Client arbeitet mit **Method Chaining**: `from(…).update(…).eq(…).select(…)`. Um das zu mocken, gibt jede Attrappe ein Objekt mit der **nächsten** Methode zurück. Nur das letzte Glied (`select`) liefert das eigentliche Ergebnis – und das steuert jeder Test selbst.

```ts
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

it('throws on any other error, including unknown trigger messages', async () => {
    select.mockResolvedValueOnce({ data: null, error: { code: 'P0001', message: 'anderer_fehler' } });
    await expect(updateStaffMember('id-1', changes)).rejects.toThrow('staff_members konnte nicht gespeichert werden');
    ...
});
```

Der erste Test prüft auch das **Mapping** camelCase → snake_case und dass wirklich nur **eine** Zeile (`eq('id', …)`) adressiert wird – ein `update` ohne `eq` würde sonst alle Zeilen treffen, die RLS sichtbar macht. Der letzte Test stellt sicher, dass ein unbekannter Trigger-Text **nicht** als Ablehnung durchgeht.

## Was wurde erreicht?

Der Service kann eine Person speichern und liefert für jede erwartbare Ablehnung einen Code – inklusive des leisen RLS-Falls „0 Zeilen". Mit `getCurrentUserId()` und `role` in der Liste hat der Dialog alles, was er zum Vorbelegen und Sperren braucht.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../019_2026-12-16_staff-edit.md) · [Nächster Commit →](004_2026-12-23_gemeinsame-formular-helfer.md)
