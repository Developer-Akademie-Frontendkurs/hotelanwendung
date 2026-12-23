[← Vorheriger Commit](002_2026-12-16_edge-function-create-staff-member.md) · [↑ Branch-Übersicht](../018_2026-12-16_staff-create.md) · [📓 Index](../000_index.md)

# feat(admin): add staff creation service and messages

- **Commit:** `7b759fa`
- **Datum:** 2026-12-16
- **Autor:** Oliver Jung

## Worum geht es?

Die Edge Function steht – jetzt braucht das Frontend eine saubere Schnittstelle dazu. Dieser Commit baut die **Service-Schicht** und die **Texte**, noch ohne sichtbare Oberfläche:

- `createStaffMember()` ruft die Function auf und übersetzt ihre Antworten in ein typisiertes Ergebnis.
- `fetchStaffRoles()` lädt die Rollen für das spätere Auswahlfeld.
- `messages.ts` hält zu jedem Fehlercode und jedem Feld einen deutschen Text.
- Unit-Tests für Service und Eingaberegeln – inklusive der Regeln in `supabase/functions/_shared/`.

```text
 CLAUDE.md                                          |  2 +-
 src/shared/services/staff.service.spec.ts          | 68 ++++++++++++++++++++++
 src/shared/services/staff.service.ts               | 64 +++++++++++++++++++-
 src/views/admin/AdminStaffView/messages.ts         | 20 +++++++
 .../functions/_shared/staffMemberInput.spec.ts     | 41 +++++++++++++
 vitest.config.ts                                   |  3 +-
 6 files changed, 195 insertions(+), 3 deletions(-)
```

## 1. Die Ergebnis-Typen

Datei: `src/shared/services/staff.service.ts`

```ts
import type { CreateStaffMemberField, CreateStaffMemberInput } from '../../../supabase/functions/_shared/staffMemberInput';
import { isCreateStaffMemberErrorCode, type CreateStaffMemberErrorCode } from '../../../supabase/functions/_shared/createStaffMemberResponse';

export type StaffRoleOption = Pick<Tables<'staff_roles'>, 'code' | 'label'>;

/** Every code except `serverfehler` – that one is thrown. */
export type CreateStaffMemberRejectionCode = Exclude<CreateStaffMemberErrorCode, 'serverfehler'>;

export type CreateStaffMemberResult = { ok: true; id: string } | { ok: false; code: CreateStaffMemberRejectionCode; fields: CreateStaffMemberField[] };
```

Das Frontend importiert die Typen **direkt aus dem Ordner der Edge Function** – genau dafür wurde `_shared/` ohne eigene Imports angelegt. Ändert sich der Vertrag der Function, meldet der TypeScript-Compiler die Stellen im Frontend.

`Exclude<…, 'serverfehler'>` ist ein eingebauter **Utility-Typ**: Er nimmt aus einem Union-Typ einzelne Mitglieder heraus. Ergebnis: Ein „abgelehntes" Ergebnis kann nie `serverfehler` enthalten – der wird ja geworfen. Das Typsystem dokumentiert so die Fehlerstrategie.

## 2. `createStaffMember()` – Antworten sortieren

```ts
export async function createStaffMember(input: CreateStaffMemberInput): Promise<CreateStaffMemberResult> {
    // `error` is typed `any` by functions-js – read as `unknown` and narrowed below.
    const response: { data: unknown; error: unknown } = await supabase.functions.invoke<unknown>('create-staff-member', { body: input });
    const { data, error } = response;

    if (error !== null) {
        if (!(error instanceof FunctionsHttpError)) throw new Error(`create-staff-member nicht erreichbar: ${error instanceof Error ? error.message : 'unbekannter Fehler'}`);
        const rejection = parseRejection(await readJson(error.context));
        if (rejection === null) throw new Error('create-staff-member ist fehlgeschlagen.');
        return rejection;
    }

    if (!isRecord(data) || typeof data.id !== 'string') throw new Error('create-staff-member hat eine unerwartete Antwort geliefert.');
    return { ok: true, id: data.id };
}
```

`supabase.functions.invoke` hängt automatisch den Access-Token der aktuellen Sitzung an – die Function weiß so, wer anruft.

Die Bibliothek unterscheidet Fehlerarten über **Klassen**:

| Fehlerklasse          | Bedeutung                                         | Reaktion des Services            |
| --------------------- | ------------------------------------------------- | -------------------------------- |
| `FunctionsFetchError` | Function gar nicht erreicht (Netzwerk)            | werfen                           |
| `FunctionsHttpError`  | Function hat mit 4xx/5xx geantwortet              | Body lesen → bekannt? Ergebnis : werfen |
| kein Fehler           | 2xx                                               | `id` prüfen → `{ ok: true, id }` |

**`any` zu `unknown` machen:** Die Bibliothek typisiert `error` als `any` – damit würde TypeScript jede Verwendung ungeprüft durchwinken. Durch die explizite Annotation `{ data: unknown; error: unknown }` muss der Code jeden Zugriff vorher absichern (`instanceof`, `isRecord`). Das ist eine gute Gewohnheit an jeder Systemgrenze.

```ts
/** `null` for `serverfehler` and anything that is not a known answer of the function. */
export function parseRejection(body: unknown): Extract<CreateStaffMemberResult, { ok: false }> | null {
    if (!isRecord(body) || !isCreateStaffMemberErrorCode(body.error) || body.error === 'serverfehler') return null;
    const fields: unknown[] = Array.isArray(body.fields) ? body.fields : [];
    return { ok: false, code: body.error, fields: INPUT_FIELDS.filter((field: CreateStaffMemberField): boolean => fields.includes(field)) };
}
```

Ein schöner Trick in der letzten Zeile: Statt die vom Server gelieferten `fields` zu übernehmen, wird die **eigene, feste Liste** `INPUT_FIELDS` gefiltert. Das hat zwei Vorteile:

- Unbekannte Feldnamen fallen automatisch weg (der Server könnte sich irren).
- Die Reihenfolge ist immer die **Formularreihenfolge** – der Fokus kann später einfach auf das erste fehlerhafte Feld springen.

`Extract<…, { ok: false }>` ist das Gegenstück zu `Exclude`: Es nimmt aus der Union nur das passende Mitglied.

```ts
async function readJson(context: unknown): Promise<unknown> {
    if (!(context instanceof Response)) return null;
    try {
        return (await context.json()) as unknown;
    } catch {
        return null;
    }
}
```

Nicht jede Fehlerantwort ist JSON – das Gateway kann z. B. mit Klartext („name resolution failed") antworten. `readJson` fängt das ab und liefert `null`; `parseRejection` macht daraus einen geworfenen Fehler.

### Rollen für das Auswahlfeld

```ts
/** All roles for the role select, sorted by label. */
export async function fetchStaffRoles(): Promise<StaffRoleOption[]> {
    const { data, error } = await supabase.from('staff_roles').select('code, label').order('label');
    if (error) throw new Error(`staff_roles konnte nicht geladen werden: ${error.message}`);
    return data;
}
```

Die Rollen werden aus der Datenbank geladen, nicht im Code fest verdrahtet. Kommt eine neue Rolle dazu, erscheint sie ohne Frontend-Änderung im Formular.

## 3. Texte: `messages.ts`

Datei: `src/views/admin/AdminStaffView/messages.ts` (neu)

```ts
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
```

Wie schon bei der Buchungsseite: **Ein `Record` pro Code-Typ, kein `switch` auf rohe Strings.** `Record<CreateStaffMemberErrorCode, string>` verlangt einen Eintrag für **jeden** Code – fehlt einer, ist das ein Compilerfehler.

Die Grenzwerte in den Feldtexten (`NAME_MAX_LENGTH` …) kommen aus denselben Konstanten wie die Prüfung selbst. Ändert jemand die Mindestlänge des Passworts, passt sich der Hinweistext automatisch an.

## 4. Tests

### Eingaberegeln

Datei: `supabase/functions/_shared/staffMemberInput.spec.ts` (neu)

```ts
it.each([null, 'text', 42, []])('reports every field for %j', (value: unknown) => {
    expect(validateStaffMemberInput(value)).toEqual({ ok: false, fields: ['firstName', 'lastName', 'email', 'role', 'password'] });
});

it('requires 12 to 72 bytes of password', () => {
    expect(validateStaffMemberInput({ ...valid, password: 'x'.repeat(11) })).toEqual({ ok: false, fields: ['password'] });
    expect(validateStaffMemberInput({ ...valid, password: 'x'.repeat(12) }).ok).toBe(true);
    expect(validateStaffMemberInput({ ...valid, password: 'x'.repeat(72) }).ok).toBe(true);
    expect(validateStaffMemberInput({ ...valid, password: 'x'.repeat(73) })).toEqual({ ok: false, fields: ['password'] });
    // 36 umlauts are 36 characters but 72 bytes – one more is too long for bcrypt.
    expect(validateStaffMemberInput({ ...valid, password: 'ä'.repeat(37) })).toEqual({ ok: false, fields: ['password'] });
});
```

`it.each` führt denselben Test mit mehreren Eingaben aus – ideal für „alles, was kein Objekt ist, ist ungültig". Der Passwort-Test prüft gezielt die **Grenzwerte** (11/12 und 72/73) und den Byte-Fall mit Umlauten.

Damit Vitest diese Datei überhaupt findet, wird der Suchpfad erweitert:

```diff
-        include: ['src/**/*.spec.ts'],
+        // `_shared` holds pure code of the Edge Functions that the frontend imports as well.
+        include: ['src/**/*.spec.ts', 'supabase/functions/_shared/**/*.spec.ts'],
```

### Service – mit Mock

Datei: `src/shared/services/staff.service.spec.ts` (neu)

```ts
const invoke = vi.fn();
vi.mock('./supabase', () => ({ supabase: { functions: { invoke } } }));

const { createStaffMember } = await import('./staff.service');
```

Ein Unit-Test soll **keine echte Function** aufrufen. `vi.mock` ersetzt das Modul `./supabase` durch eine Attrappe, deren `invoke` jeder Test selbst steuert. Der Service wird erst danach per dynamischem `import()` geladen, damit er die Attrappe bekommt.

```ts
it('returns invalid fields as rejection, in form order and without unknown names', async () => {
    invoke.mockResolvedValue(httpError(400, JSON.stringify({ error: 'ungueltige_eingabe', fields: ['password', 'unbekannt', 'email'] })));

    await expect(createStaffMember(input)).resolves.toEqual({ ok: false, code: 'ungueltige_eingabe', fields: ['email', 'password'] });
});

it('throws on an unknown code or a body that is no JSON (e.g. the gateway)', async () => {
    invoke.mockResolvedValueOnce(httpError(400, JSON.stringify({ error: 'neuer_code' })));
    await expect(createStaffMember(input)).rejects.toThrow();

    invoke.mockResolvedValueOnce(httpError(503, 'name resolution failed'));
    await expect(createStaffMember(input)).rejects.toThrow();
});
```

Der erste Test zeigt das Filtern von oben in Aktion: `'unbekannt'` fällt weg, `email` rutscht vor `password`.

## Was wurde erreicht?

Die View muss sich später nur noch um drei Fälle kümmern: `ok: true`, `ok: false` mit Code und Feldern – oder einen geworfenen Fehler. Alles, was mit HTTP, JSON und Fehlerklassen der Bibliothek zu tun hat, bleibt im Service.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../018_2026-12-16_staff-create.md) · [Nächster Commit →](004_2026-12-16_dialog-zum-anlegen.md)
