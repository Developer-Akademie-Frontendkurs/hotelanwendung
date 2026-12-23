[← Vorheriger Commit](003_2026-12-23_service-und-texte-zum-bearbeiten.md) · [↑ Branch-Übersicht](../019_2026-12-16_staff-edit.md) · [📓 Index](../000_index.md)

# refactor(admin): extract shared staff form helpers

- **Commit:** `5d537f4`
- **Datum:** 2026-12-23
- **Autor:** Oliver Jung

## Worum geht es?

Ein **Refactoring** – das Verhalten der Anwendung ändert sich nicht. Ziel ist, den kommenden Bearbeiten-Dialog vorzubereiten: Er braucht dieselben DOM-Helfer wie der Anlegen-Dialog (Fehler anzeigen, Feldfehler setzen, Knopf sperren). Statt sie zu kopieren, wandern sie in eine eigene Datei `staffFormHelpers.ts`, die beide Dialoge nutzen.

```text
 .../AdminStaffView/createStaffMemberDialog.ts      | 66 +++++-----------------
 .../admin/AdminStaffView/staffForm.template.ts     | 15 +++--
 src/views/admin/AdminStaffView/staffFormHelpers.ts | 44 +++++++++++++++
 3 files changed, 69 insertions(+), 56 deletions(-)
```

## Das Problem: versteckte Abhängigkeiten

Die drei Funktionen aus Branch 018 waren eng an den Anlegen-Dialog gebunden:

```ts
// vorher, in createStaffMemberDialog.ts
function showErrors(form: HTMLFormElement, invalidFields: readonly CreateStaffMemberField[], ...): void {
    for (const [field, name] of Object.entries(FIELD_NAMES) as ...) {               // ← feste Konstante
        ...
        setFieldError(element, ... STAFF_MEMBER_FIELD_ERROR_TEXTS[field] ...);       // ← feste Texte
    }
    const formError = form.querySelector('#staff-create-error');                     // ← feste ID
    ...
}

function setSubmitting(form: HTMLFormElement, isSubmitting: boolean): void {
    const submitButton = form.querySelector<HTMLButtonElement>('#staff-create-submit'); // ← feste ID
    submitButton.textContent = isSubmitting ? 'Wird angelegt …' : 'Anlegen';             // ← feste Texte
}
```

Feldnamen, Fehlertexte, Element-IDs und Knopfbeschriftungen waren **fest eingebaut**. Beim Bearbeiten heißen die Felder anders (keine E-Mail, kein Passwort), die Texte lauten „Speichern" statt „Anlegen". Um die Funktionen wiederverwenden zu können, muss alles Dialog-Spezifische **von außen hereingegeben** werden.

## 1. Die neue Datei mit Generics

Datei: `src/views/admin/AdminStaffView/staffFormHelpers.ts` (neu)

```ts
/** DOM helpers shared by the create and edit dialog of the staff management. */

export type StaffFormFields<Field extends string> = {
    /** Form field `name` per input field. */
    names: Readonly<Record<Field, string>>;
    errorTexts: Readonly<Record<Field, string>>;
};
```

`StaffFormFields` ist ein **generischer Typ**. `Field` ist ein Platzhalter für die Feldnamen des jeweiligen Dialogs:

- Beim Anlegen: `StaffFormFields<CreateStaffMemberField>` → `'firstName' | 'lastName' | 'email' | 'role' | 'password'`
- Beim Bearbeiten: `StaffFormFields<UpdateStaffMemberField>` → `'firstName' | 'lastName' | 'role' | 'isActive'`

`Field extends string` ist eine **Einschränkung**: Nur String-Typen sind als Platzhalter erlaubt. Weil `names` und `errorTexts` ein `Record<Field, string>` sind, verlangt TypeScript für **jedes** Feld des jeweiligen Dialogs einen Namen und einen Text – vergessen ist unmöglich.

```ts
/** Marks exactly `invalidFields`, clears all others and focuses the first invalid one. */
export function showErrors<Field extends string>(
    form: HTMLFormElement,
    fields: StaffFormFields<Field>,
    invalidFields: readonly Field[],
    formMessage: string,
    overrides: Partial<Record<Field, string>> = {},
): void {
    for (const [field, name] of Object.entries(fields.names) as [Field, string][]) {
        const element = form.elements.namedItem(name);
        if (!(element instanceof HTMLElement)) continue;
        setFieldError(element, invalidFields.includes(field) ? (overrides[field] ?? fields.errorTexts[field]) : null);
    }

    const formError = form.querySelector('[data-form-error]');
    if (formError) formError.textContent = formMessage;

    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}
```

Die **generische Funktion** `showErrors<Field>` leitet `Field` beim Aufruf aus dem Argument `fields` ab. Übergibt man die Felder des Anlegen-Dialogs, akzeptiert `invalidFields` nur noch deren Namen. Ein Aufruf wie `showErrors(form, FIELDS, ['isActive'], …)` im Anlegen-Dialog wäre ein Compilerfehler.

Der Ablauf ist unverändert – nur die vorher festen Werte kommen jetzt aus `fields`.

```ts
export function setSubmitting(form: HTMLFormElement, isSubmitting: boolean, labels: { idle: string; busy: string }): void {
    const submitButton = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (!submitButton) return;
    submitButton.disabled = isSubmitting;
    submitButton.textContent = isSubmitting ? labels.busy : labels.idle;
}
```

`setFieldError` war schon allgemein genug und zieht unverändert mit um.

## 2. IDs durch Rollen ersetzen

Zwei Selektoren ändern sich – und das ist der eigentliche Trick dieses Refactorings:

| vorher                     | nachher                     | warum                                                           |
| -------------------------- | --------------------------- | --------------------------------------------------------------- |
| `#staff-create-error`      | `[data-form-error]`         | Der Bearbeiten-Dialog hat einen eigenen Fehlerabsatz mit anderer ID |
| `#staff-create-submit`     | `button[type="submit"]`     | Jedes Formular hat genau einen Submit-Knopf                    |

Statt nach einer **bestimmten ID** zu suchen, suchen die Helfer nach einer **Rolle** im Formular. Weil die Suche auf `form` beschränkt ist (`form.querySelector`), findet sie immer das Element des richtigen Dialogs.

Datei: `src/views/admin/AdminStaffView/staffForm.template.ts`

```diff
-            <p id="staff-create-error" role="alert" class="empty:hidden text-16 text-red-700"></p>
+            <p id="staff-create-error" data-form-error role="alert" class="empty:hidden text-16 text-red-700"></p>
```

## 3. Der Anlegen-Dialog nach dem Umbau

Datei: `src/views/admin/AdminStaffView/createStaffMemberDialog.ts`

```diff
-const FIELD_NAMES: Record<CreateStaffMemberField, string> = {
-    firstName: 'first-name',
-    lastName: 'last-name',
-    email: 'email',
-    role: 'role',
-    password: 'password',
+const FIELDS: StaffFormFields<CreateStaffMemberField> = {
+    names: { firstName: 'first-name', lastName: 'last-name', email: 'email', role: 'role', password: 'password' },
+    errorTexts: STAFF_MEMBER_FIELD_ERROR_TEXTS,
 };
 
+const SUBMIT_LABELS = { idle: 'Anlegen', busy: 'Wird angelegt …' };
```

Alles, was den Anlegen-Dialog ausmacht, steht jetzt **gebündelt oben** in zwei Konstanten. Die Aufrufe bekommen sie mitgegeben:

```diff
-            showErrors(form, validation.fields, CREATE_STAFF_MEMBER_ERROR_TEXTS.ungueltige_eingabe);
+            showErrors(form, FIELDS, validation.fields, CREATE_STAFF_MEMBER_ERROR_TEXTS.ungueltige_eingabe);
 ...
-        setSubmitting(form, true);
+        setSubmitting(form, true, SUBMIT_LABELS);
```

Die drei alten Funktionen (36 Zeilen) entfallen aus der Datei.

## 4. Vorbereitung im Template: Werte und Sperren

Datei: `src/views/admin/AdminStaffView/staffForm.template.ts`

```ts
type FieldOptions = {
    value?: string;
    disabled?: boolean;
};

function getInputFieldHtml(name: string, label: string, type: string, { value = '', disabled = false }: FieldOptions = {}): string {
    return /*html*/ `
        <div class="flex flex-1 flex-col gap-1">
            <label for="staff-${name}" class="font-semibold text-16">${escapeHtml(label)}</label>
            <input id="staff-${name}" name="${name}" type="${type}" value="${escapeHtml(value)}"${disabled ? ' disabled' : ''} autocomplete="off" ...>
            ${getFieldErrorHtml(name)}
        </div>
    `;
}

function getRoleFieldHtml(roles: readonly RoleOptionView[], { disabled = false }: Pick<FieldOptions, 'disabled'> = {}): string {
    ...
    <select id="staff-role" name="role"${disabled ? ' disabled' : ''} ...>${optionsHtml}</select>
    ...
}
```

Beim Anlegen sind alle Felder leer und bearbeitbar. Beim Bearbeiten müssen sie **vorbelegt** sein (aktueller Name), und manche **gesperrt** (die E-Mail immer, Rolle in der eigenen Zeile). Die Feld-Funktionen bekommen dafür ein optionales Options-Objekt.

Drei Details:

- **Destrukturierung mit Standardwerten** (`{ value = '', disabled = false }: FieldOptions = {}`): Ruft der Anlegen-Dialog die Funktion wie bisher ohne Optionen auf, gelten die Standardwerte – nichts ändert sich am erzeugten HTML (außer einem leeren `value=""`).
- **`escapeHtml(value)` im Attribut:** Der vorbelegte Name kommt aus der Datenbank. Er steht in doppelten Anführungszeichen und wird escapt – ein Name mit `"` könnte sonst das Attribut verlassen und eigenes HTML einschleusen.
- **`Pick<FieldOptions, 'disabled'>`:** Das Rollenfeld ist ein `<select>`, sein Wert kommt über `selected` an den Optionen. Deshalb bietet es nur `disabled` an – der Typ verhindert, dass jemand versehentlich `value` übergibt.

## Was wurde erreicht?

Der Anlegen-Dialog verhält sich exakt wie vorher, ist aber kürzer und besser lesbar. Die Formular-Helfer und -Felder sind jetzt allgemein genug für einen zweiten Dialog. Genau das ist ein typisches **vorbereitendes Refactoring**: Erst den Code so umbauen, dass die neue Funktion leicht hineinpasst – dann die Funktion bauen. Der Bearbeiten-Dialog selbst ist der nächste Schritt.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../019_2026-12-16_staff-edit.md)
