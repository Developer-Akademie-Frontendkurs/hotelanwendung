[← Vorheriger Commit](001_2026-12-16_feature-vorgehen-in-claude-md.md) · [↑ Branch-Übersicht](../019_2026-12-16_staff-edit.md) · [📓 Index](../000_index.md)

# feat(admin): add staff update rules

- **Commit:** `1d4f5de`
- **Datum:** 2026-12-23
- **Autor:** Oliver Jung

## Worum geht es?

Erster Umsetzungsschritt des Features **„Mitarbeitende bearbeiten"**. Bevor es Service oder Dialog gibt, werden die **Regeln** festgelegt: Welche Eingaben sind gültig, und wann hat sich überhaupt etwas geändert?

Laut Planung (Grilling) gilt beim Bearbeiten:

- Bearbeitbar sind **Vorname, Nachname, Rolle und Aktiv**.
- Die **E-Mail** wird nur angezeigt. Sie zu ändern (oder ein Passwort zurückzusetzen) betrifft `auth.users` und bräuchte wieder eine Edge Function – das kommt später.
- Gespeichert wird **nicht** über eine Edge Function, sondern per direktem `update` unter RLS.

```text
 .../functions/_shared/staffMemberInput.spec.ts     | 47 +++++++++++++++++++++-
 supabase/functions/_shared/staffMemberInput.ts     | 41 ++++++++++++++++++-
 2 files changed, 85 insertions(+), 3 deletions(-)
```

## 1. Neue Typen

Datei: `supabase/functions/_shared/staffMemberInput.ts`

```ts
export type UpdateStaffMemberInput = {
    firstName: string;
    lastName: string;
    role: string;
    isActive: boolean;
};

export type UpdateStaffMemberField = keyof UpdateStaffMemberInput;

export type StaffMemberUpdateResult = { ok: true; input: UpdateStaffMemberInput } | { ok: false; fields: UpdateStaffMemberField[] };
```

Die Typen folgen exakt dem Muster vom Anlegen (`CreateStaffMemberInput`, `…Field`, `…Result`). Unterschiede: keine `email`, kein `password`, dafür `isActive` als `boolean`.

## 2. Validieren beim Bearbeiten

```ts
/** Same name rules as when creating; trims names and role. */
export function validateStaffMemberUpdate(value: UpdateStaffMemberInput): StaffMemberUpdateResult {
    const input: UpdateStaffMemberInput = normalizeUpdate(value);

    const fields: UpdateStaffMemberField[] = [];
    if (!isValidName(input.firstName)) fields.push('firstName');
    if (!isValidName(input.lastName)) fields.push('lastName');
    if (input.role === '') fields.push('role');

    return fields.length === 0 ? { ok: true, input } : { ok: false, fields };
}
```

Zwei Unterschiede zu `validateStaffMemberInput` vom Anlegen fallen auf:

- **Der Parameter ist `UpdateStaffMemberInput`, nicht `unknown`.** Beim Anlegen kam der Wert als JSON aus dem Netz in die Edge Function – alles war möglich. Hier liest nur das eigene Formular die Werte; die Typen sind also bekannt.
- **`isValidName` wird wiederverwendet** – dieselbe Längengrenze (`NAME_MAX_LENGTH = 100`) wie beim Anlegen. Eine Regel, zwei Anwendungen.

### Warum prüft nur das Formular?

Der Kopfkommentar der Datei wird angepasst:

```diff
- * The server has the final say; the form only repeats the rules for early feedback.
+ * Creating: the server has the final say; the form only repeats the rules for early feedback.
+ * Editing: a direct update under RLS, so only the form checks the names (E56).
```

Beim **Anlegen** prüft die Edge Function verbindlich. Beim **Bearbeiten** geht das `update` direkt an die Datenbank – da läuft kein eigener Server-Code dazwischen. Verbindlich prüfen könnte dann nur die Datenbank selbst, z. B. mit `CHECK`-Constraints auf `first_name`/`last_name`.

Darauf wurde **bewusst verzichtet** (keine zusätzliche Migration). Die Abwägung: Nur Admins dürfen überhaupt updaten (RLS-Policy `staff_members_update_admin`), und ein zu langer oder leerer Name ist ein Schönheitsfehler, kein Sicherheitsproblem. Die Geschäftsregeln, die wirklich zählen (letzter Admin, eigene Rechte), schützt weiterhin der Trigger in der Datenbank. Der Verweis „E56" zeigt an, dass diese Entscheidung ins Entscheidungsprotokoll gehört – der Eintrag selbst folgt in einem späteren Doku-Schritt.

## 3. Hat sich etwas geändert?

```ts
/** Compares trimmed values – an update without changes would only move `updated_at`. */
export function hasStaffMemberChanges(initial: UpdateStaffMemberInput, current: UpdateStaffMemberInput): boolean {
    const before = normalizeUpdate(initial);
    const after = normalizeUpdate(current);
    return before.firstName !== after.firstName || before.lastName !== after.lastName || before.role !== after.role || before.isActive !== after.isActive;
}

function normalizeUpdate(value: UpdateStaffMemberInput): UpdateStaffMemberInput {
    return { firstName: value.firstName.trim(), lastName: value.lastName.trim(), role: value.role.trim(), isActive: value.isActive };
}
```

Der spätere Dialog soll „Speichern" erst freigeben, wenn sich **wirklich** etwas geändert hat. Warum ist das wichtig?

`staff_members` hat eine Spalte `updated_at`, die ein Trigger bei **jedem** `UPDATE` auf „jetzt" setzt – auch wenn alle Werte gleich bleiben. Ein Klick auf „Speichern" ohne Änderung würde also vortäuschen, die Person sei gerade bearbeitet worden.

**Warum getrimmt vergleichen?** Tippt jemand ein Leerzeichen hinter „Erika" und löscht es wieder – oder lässt es stehen –, wird beim Speichern ohnehin getrimmt. „Erika " und „Erika" führen zum selben Ergebnis in der Datenbank, also zählt das nicht als Änderung. `normalizeUpdate` sorgt dafür, dass Validierung und Vergleich dieselbe Normalisierung nutzen.

## 4. Tests

Datei: `supabase/functions/_shared/staffMemberInput.spec.ts`

```ts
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
});
```

```ts
describe('hasStaffMemberChanges', () => {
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
```

Der `it.each`-Test prüft **jedes** Feld einzeln: Vergisst man später beim Erweitern eines Typs, den Vergleich anzupassen, wird mindestens ein Fall rot. Der letzte Test beschreibt das gewünschte Bedienverhalten: Macht man eine Änderung rückgängig, wird „Speichern" wieder gesperrt.

Der Unterstrich in `_field` ist eine Konvention für „Parameter wird nicht benutzt" – er dient hier nur dem Testnamen (`%s`).

## Ein Blick auf Spuren der Arbeit

In diesem Commit sind zwei Zeilen enthalten, die nicht zum fertigen Code gehören:

```ts
export function validateStaffMemberUpdate(value: UpdateStaffMemberInput): StaffMemberUpdateResult {
    debugger;
    ...
}

function isValidName(name: string): boolean {
    // TODO: Anschauen um zu verstehen
    return name.length > 0 && name.length <= NAME_MAX_LENGTH;
}
```

- **`debugger;`** hält die Ausführung an dieser Stelle an, sobald die Entwicklertools des Browsers offen sind – praktisch, um Schritt für Schritt nachzuvollziehen, wie die Validierung arbeitet. In committetem Code sollte die Anweisung aber nicht bleiben: Bei jedem Speichern mit offenen DevTools würde die Seite anhalten. Die ESLint-Regel `no-debugger` meldet solche Zeilen; vor dem Commit lohnt sich deshalb ein `pnpm lint`.
- Der **TODO-Kommentar** ist eine persönliche Lernnotiz. Sie zeigt gut, wie man sich fremden (hier KI-generierten) Code erschließt: Stellen markieren, die man noch verstehen will. Für das Repo gilt aber die Konvention „Kommentare auf Englisch und knapp" – solche Notizen gehören eher in ein eigenes Notizbuch oder werden vor dem Commit wieder entfernt.

## Was wurde erreicht?

Die Regeln fürs Bearbeiten stehen – an derselben Stelle wie die fürs Anlegen, mit denselben Namensgrenzen und mit Tests. Dazu kommt `hasStaffMemberChanges`, das später den Speichern-Knopf steuert. Noch ruft niemand diese Funktionen auf; das übernehmen Service und Dialog in den nächsten Schritten.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../019_2026-12-16_staff-edit.md) · [Nächster Commit →](003_2026-12-23_service-und-texte-zum-bearbeiten.md)
