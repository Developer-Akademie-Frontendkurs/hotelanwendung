[← Vorheriger Commit](003_2026-12-16_service-und-texte-zum-anlegen.md) · [↑ Branch-Übersicht](../018_2026-12-16_staff-create.md) · [📓 Index](../000_index.md)

# feat(admin): add dialog to create staff members

- **Commit:** `390e7b4`
- **Datum:** 2026-12-16
- **Autor:** Oliver Jung

## Worum geht es?

Jetzt wird das Anlegen sichtbar: Ein Knopf **„Mitarbeiter:in anlegen"** öffnet einen Dialog mit Vorname, Nachname, E-Mail, Rolle und Startpasswort. Das Formular prüft die Eingaben schon im Browser mit **denselben Regeln** wie die Edge Function, zeigt Fehler direkt am Feld, und nach dem Anlegen erscheint ein Hinweis, während die Liste neu lädt.

```text
 src/shared/ui/modal.ts                             |  17 ++-
 src/views/admin/AdminStaffView/AdminStaff.ts       |  57 +++++++-
 .../AdminStaffView/createStaffMemberDialog.ts      | 150 +++++++++++++++++++++
 .../admin/AdminStaffView/staffForm.template.ts     |  99 ++++++++++++++
 4 files changed, 318 insertions(+), 5 deletions(-)
```

Die Aufteilung folgt dem bekannten Muster: **Markup** in `staffForm.template.ts`, **Logik** in `createStaffMemberDialog.ts`, die **View** verbindet beides.

## 1. `openModal()` wird flexibler

Datei: `src/shared/ui/modal.ts`

Den Dialog-Baustein gibt es schon von der Buchungsseite. Für den Admin-Bereich braucht er zwei Erweiterungen:

```diff
     onClose: () => void;
+    /** Classes of the `<dialog>` – replace the guest-site look (e.g. for the admin area). */
+    className?: string;
 };
 
-export function openModal(options: ModalOptions): HTMLDialogElement {
+export type ModalHandle = {
+    dialog: HTMLDialogElement;
+    /** Same exit as Escape or `data-modal-close` – also calls `onClose`. */
+    close: () => void;
+};
+
+export function openModal(options: ModalOptions): ModalHandle {
     const dialog = document.createElement('dialog');
     dialog.setAttribute('aria-labelledby', options.labelledBy);
-    dialog.className = '... bg-eggshell ...';
+    dialog.className = options.className ?? DEFAULT_DIALOG_CLASSES;
     ...
-    return dialog;
+    return { dialog, close };
 }
```

- **`className`**: Der Admin-Bereich hat eine eigene Optik (violett-blau statt Eierschale). Ohne Angabe bleibt alles wie bisher – die Buchungsseite muss nicht angepasst werden.
- **`ModalHandle` mit `close()`**: Bisher konnte nur der Dialog selbst sich schließen (Escape, Abbrechen). Jetzt kann auch der **Aufrufer** ihn schließen – das braucht die View beim Seitenwechsel (siehe unten). Wichtig: `close()` nimmt denselben Weg wie Escape und ruft `onClose` auf, es gibt also nur einen Ausgang.

## 2. Das Formular-Template

Datei: `src/views/admin/AdminStaffView/staffForm.template.ts` (neu)

```ts
export function getCreateFormHtml(roles: readonly RoleOptionView[]): string {
    return /*html*/ `
        <form id="staff-create-form" novalidate class="flex flex-col gap-5">
            <h2 id="staff-create-title" class="font-bold text-24">Mitarbeiter:in anlegen</h2>

            <div class="flex gap-4">
                ${getInputFieldHtml('first-name', 'Vorname', 'text')}
                ${getInputFieldHtml('last-name', 'Nachname', 'text')}
            </div>
            ${getInputFieldHtml('email', 'E-Mail', 'email')}
            ${getRoleFieldHtml(roles)}
            ${getPasswordFieldHtml()}

            <p id="staff-create-error" role="alert" class="empty:hidden text-16 text-red-700"></p>

            <div class="flex justify-end gap-3">
                <button type="button" data-modal-close class="${SECONDARY_BUTTON_CLASSES}">Abbrechen</button>
                <button type="submit" id="staff-create-submit" class="${PRIMARY_BUTTON_CLASSES}">Anlegen</button>
            </div>
        </form>
    `;
}
```

`novalidate` schaltet die eingebauten Browser-Meldungen ab – die Prüfung übernimmt der eigene Code mit eigenen, deutschen Texten. `empty:hidden` (Tailwind-Variante für `:empty`) blendet Fehlerabsätze aus, solange sie keinen Text haben.

```ts
// autocomplete="off": the form describes another person, the browser would suggest the admin's own data.
function getInputFieldHtml(name: string, label: string, type: string): string {
    return /*html*/ `
        <div class="flex flex-1 flex-col gap-1">
            <label for="staff-${name}" class="font-semibold text-16">${escapeHtml(label)}</label>
            <input id="staff-${name}" name="${name}" type="${type}" autocomplete="off" aria-required="true" aria-describedby="staff-${name}-error" class="${FIELD_CLASSES}">
            ${getFieldErrorHtml(name)}
        </div>
    `;
}
```

Barrierefreiheit im Detail:

- **`aria-describedby`** verknüpft das Feld mit seinem Fehlerabsatz. Ein Screenreader liest die Fehlermeldung vor, sobald das Feld den Fokus bekommt.
- **`aria-invalid="true"`** (wird später per Code gesetzt) markiert ein fehlerhaftes Feld. Die Klasse `aria-[invalid=true]:border-red-700` färbt dann automatisch den Rahmen – Optik und Semantik hängen am selben Attribut.
- **`autocomplete="off"`**: Das Formular beschreibt eine **andere** Person. Ohne diese Angabe würde der Browser die Daten des Admins vorschlagen.

Das Passwortfeld nutzt dagegen `autocomplete="new-password"` – Passwortmanager schlagen dann ein neues, starkes Passwort vor. Dazu gibt es einen „Anzeigen"-Knopf mit `aria-pressed`, damit der Admin das Startpasswort abschreiben kann.

## 3. Die Dialog-Logik

Datei: `src/views/admin/AdminStaffView/createStaffMemberDialog.ts` (neu)

```ts
const FIELD_NAMES: Record<CreateStaffMemberField, string> = {
    firstName: 'first-name',
    lastName: 'last-name',
    email: 'email',
    role: 'role',
    password: 'password',
};
```

Eine **Brücke** zwischen den Feldnamen des Vertrags (`firstName`, camelCase) und den `name`-Attributen im HTML (`first-name`, kebab-case). Weil es ein `Record` über alle Felder ist, kann keines vergessen werden.

### Absenden

```ts
async function submit(): Promise<void> {
    if (!form) return;
    const validation = validateStaffMemberInput(readInput(form));
    if (!validation.ok) {
        showErrors(form, validation.fields, CREATE_STAFF_MEMBER_ERROR_TEXTS.ungueltige_eingabe);
        return;
    }

    const { input } = validation;
    showErrors(form, [], '');
    setSubmitting(form, true);

    let result: CreateStaffMemberResult;
    try {
        result = await createStaffMember(input);
    } catch (error: unknown) {
        console.error(error);
        if (isOpen) {
            setSubmitting(form, false);
            showErrors(form, [], CREATE_STAFF_MEMBER_ERROR_TEXTS.serverfehler);
        }
        return;
    }

    if (result.ok) {
        options.onCreated(`${input.firstName} ${input.lastName}`);
        if (isOpen) modal.close();
        return;
    }

    if (!isOpen) return;
    setSubmitting(form, false);
    if (result.code === 'email_vergeben') {
        showErrors(form, ['email'], '', { email: CREATE_STAFF_MEMBER_ERROR_TEXTS.email_vergeben });
    } else {
        showErrors(form, result.fields, CREATE_STAFF_MEMBER_ERROR_TEXTS[result.code]);
    }
}
```

Hier fließt alles zusammen:

1. **`validateStaffMemberInput`** – dieselbe Funktion, die auch die Edge Function benutzt. Fehler werden sofort gezeigt, ohne Serveranfrage. Die Function prüft trotzdem noch einmal: **Der Browser ist nie die letzte Instanz**, man kann ihn umgehen.
2. Es wird `input` (die **normalisierte** Fassung) geschickt, nicht die Rohwerte.
3. **`isOpen`** spielt die Rolle, die `isDestroyed` in Views hat: Wurde der Dialog während der Anfrage geschlossen, wird nichts mehr am Formular verändert.
4. **`onCreated` wird auch bei geschlossenem Dialog aufgerufen** – denn die Person existiert ja trotzdem; die Liste soll sie zeigen.
5. **`email_vergeben`** ist ein Sonderfall: Der Server liefert dazu keine `fields`, aber für die Bedienung gehört der Hinweis direkt **an das E-Mail-Feld**. Über `overrides` bekommt das Feld statt des allgemeinen Feldtexts den passenden.

### Fehler anzeigen

```ts
/** Marks exactly `invalidFields`, clears all others and focuses the first invalid one. */
function showErrors(
    form: HTMLFormElement,
    invalidFields: readonly CreateStaffMemberField[],
    formMessage: string,
    overrides: Partial<Record<CreateStaffMemberField, string>> = {},
): void {
    for (const [field, name] of Object.entries(FIELD_NAMES) as [CreateStaffMemberField, string][]) {
        const element = form.elements.namedItem(name);
        if (!(element instanceof HTMLElement)) continue;
        setFieldError(element, invalidFields.includes(field) ? (overrides[field] ?? STAFF_MEMBER_FIELD_ERROR_TEXTS[field]) : null);
    }

    const formError = form.querySelector('#staff-create-error');
    if (formError) formError.textContent = formMessage;

    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}
```

`showErrors` ist **deklarativ**: Man sagt, welche Felder falsch sind, und die Funktion bringt **alle** Felder in genau diesen Zustand – auch das Zurücksetzen alter Fehler. Am Ende springt der Fokus aufs erste fehlerhafte Feld (dank fester Reihenfolge aus dem Service ist das immer das oberste).

```ts
// Editing a field removes its error; the form-level error stays until the next submit.
form.addEventListener('input', (event: Event): void => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) setFieldError(event.target, null);
});
```

Ein einziger `input`-Listener am Formular (Event Delegation) räumt den Fehler des Feldes ab, in dem gerade getippt wird.

### Standardrolle

```ts
function buildRoleOptions(roles: readonly StaffRoleOption[]): staffFormTemplate.RoleOptionView[] {
    const selectedRole = roles.some((role: StaffRoleOption): boolean => role.code === DEFAULT_ROLE) ? DEFAULT_ROLE : roles[0]?.code;
    return roles.map((role: StaffRoleOption): staffFormTemplate.RoleOptionView => ({ value: role.code, label: role.label, selected: role.code === selectedRole }));
}
```

Vorausgewählt ist `staff` (normale Mitarbeiterin) – nicht etwa „Admin", das alphabetisch zuerst käme. Wer Admin-Rechte vergibt, soll das bewusst tun.

## 4. Die View

Datei: `src/views/admin/AdminStaffView/AdminStaff.ts`

```ts
/** Loads the roles fresh on every open, so the select never shows outdated ones. */
private async openCreateDialog(button: HTMLButtonElement): Promise<void> {
    button.disabled = true;
    let roles: StaffRoleOption[];
    try {
        roles = await fetchStaffRoles();
    } catch (error: unknown) {
        console.error(error);
        if (!this.isDestroyed) this.showNotice('Die Rollen konnten nicht geladen werden. Bitte erneut versuchen.');
        return;
    } finally {
        button.disabled = false;
    }
    if (this.isDestroyed) return;

    this.showNotice('');
    this.createDialog = openCreateStaffMemberDialog({
        roles,
        onCreated: (fullName: string): void => {
            this.createDialog = null;
            if (this.isDestroyed) return;
            this.showNotice(`${fullName} wurde angelegt.`);
            void this.loadStaffMembers();
        },
    });
}
```

`finally` gibt den Knopf in jedem Fall wieder frei – egal ob das Laden klappt oder nicht.

```ts
destroy(): void {
    this.isDestroyed = true;
    window.clearTimeout(this.noticeTimeout);
    // The dialog lives in <body>, outside #content – it would survive the page change.
    this.createDialog?.close();
}
```

**Ein leicht zu übersehender Fehler:** Der Router ersetzt beim Seitenwechsel nur den Inhalt von `#content`. Der Dialog hängt aber direkt in `<body>` (sonst läge er nicht über allem). Ohne `close()` in `destroy()` bliebe er nach einem Klick auf „Zurück" einfach offen – über einer ganz anderen Seite. Deshalb gibt `openModal()` jetzt ein Handle zurück.

```ts
/** Set via `textContent`: the name comes from the form. */
private showNotice(message: string): void {
    const notice = document.getElementById('staff-notice');
    if (!notice) return;
    notice.textContent = message;
    window.clearTimeout(this.noticeTimeout);
    if (message !== '')
        this.noticeTimeout = window.setTimeout((): void => {
            this.showNotice('');
        }, NOTICE_DURATION_MS);
}
```

Der Hinweis „Erika Muster wurde angelegt." enthält eine **Eingabe des Admins** und wird deshalb per `textContent` gesetzt – nie per `innerHTML`. Nach sechs Sekunden verschwindet er; ein neuer Hinweis setzt den Timer zurück.

## Was wurde erreicht?

Admins können neue Mitarbeitende komplett über die Oberfläche anlegen. Die Regeln stehen an einer Stelle und gelten im Browser (schnelles Feedback) wie auf dem Server (verbindlich). Der Dialog ist barrierearm, robust gegen Seitenwechsel während laufender Anfragen und sicher gegen XSS.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../018_2026-12-16_staff-create.md) · [Nächster Commit →](005_2026-12-16_doku-personal-anlegen-e55-phase-12.md)
