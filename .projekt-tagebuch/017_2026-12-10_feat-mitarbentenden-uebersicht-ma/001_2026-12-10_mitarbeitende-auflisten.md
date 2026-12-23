[← Vorheriger Commit](../016_2026-12-10_admin-dashboard/001_2026-12-10_admin-login-routenschutz-und-layout.md) · [↑ Branch-Übersicht](../017_2026-12-10_feat-mitarbentenden-uebersicht-ma.md) · [📓 Index](../000_index.md)

# feat(admin): list all staff members in staff management

- **Commit:** `6c7bc61`
- **Datum:** 2026-12-10
- **Autor:** Oliver Jung

## Worum geht es?

Die Seite **Mitarbeiterverwaltung** (`/admin/mitarbeitende`) war bisher nur eine Überschrift. Jetzt zeigt sie eine Tabelle aller Mitarbeitenden – mit Initialen, Name, E-Mail, Rolle, Status und Anlagedatum. Dazu kommen:

- ein zweiter Schutz-Level im Router: `requiresAdmin` – die Seite ist nur für **Admins**,
- ein Menüpunkt, der für Nicht-Admins **ausgeblendet** bleibt,
- saubere Zustände für **Laden**, **Fehler** (mit „Erneut versuchen") und **leere Liste**,
- eine alphabetische Sortierung mit deutscher Sortierreihenfolge – samt Unit-Tests.

```text
 CLAUDE.md                                        |  4 +-
 src/main.ts                                      |  2 +-
 src/router/router.interface.ts                   |  2 +
 src/router/router.ts                             | 14 +++--
 src/shared/services/auth.service.ts              | 11 ++++
 src/shared/services/staff.service.ts             | 30 +++++++++-
 src/views/LayoutViews/AdminLayout.ts             | 26 ++++++--
 src/views/admin/AdminStaffView/AdminStaff.ts     | 48 ++++++++++++++-
 src/views/admin/AdminStaffView/staff.template.ts | 76 ++++++++++++++++++++++++
 src/views/admin/AdminStaffView/staffList.spec.ts | 53 +++++++++++++++++
 src/views/admin/AdminStaffView/staffList.ts      | 26 ++++++++
 11 files changed, 278 insertions(+), 14 deletions(-)
```

## 1. Nur für Admins: `requiresAdmin`

Datei: `src/main.ts`

```diff
         path: '/admin/mitarbeitende',
         kind: 'static',
         title: 'Mitarbeiterverwaltung',
-        requiresStaff: true,
+        requiresAdmin: true,
         view: AdminStaffView,
```

Datei: `src/router/router.ts`

```diff
-        if (route.requiresStaff && !(await this.hasStaffAccess())) {
+        if ((route.requiresStaff || route.requiresAdmin) && !(await this.checkAccess(isStaffSignedIn))) {
             await this.redirectTo(LOGIN_PATH);
             return;
         }
 
+        if (route.requiresAdmin && !(await this.checkAccess(isAdminSignedIn))) {
+            await this.redirectTo(DASHBOARD_PATH);
+            return;
+        }
```

Die Prüfung läuft in **zwei Stufen** mit unterschiedlichem Ziel:

| Situation                              | Weiterleitung nach  |
| -------------------------------------- | ------------------- |
| nicht angemeldet                       | `/admin/login`      |
| angemeldet, aber kein Admin            | `/admin/dashboard`  |
| angemeldeter Admin                     | Seite wird gezeigt  |

Eine angemeldete Mitarbeiterin ohne Admin-Rolle auf die Login-Seite zu schicken, wäre verwirrend – sie ist ja angemeldet. Deshalb landet sie im Dashboard.

```diff
-    private async hasStaffAccess(): Promise<boolean> {
+    private async checkAccess(check: () => Promise<boolean>): Promise<boolean> {
         try {
-            return await isStaffSignedIn();
+            return await check();
         } catch (error: unknown) {
```

Ein kleines, aber schönes Refactoring: Statt eine zweite fast gleiche Methode `hasAdminAccess` zu schreiben, nimmt `checkAccess` die **Prüffunktion als Parameter** entgegen. Die Fehlerbehandlung („im Zweifel kein Zugang") steht so nur einmal im Code.

Datei: `src/shared/services/auth.service.ts`

```ts
/** `true` if a session exists and its user is an active admin. */
export async function isAdminSignedIn(): Promise<boolean> {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(`Sitzung konnte nicht gelesen werden: ${error.message}`);
    if (!data.session) return false;

    const { data: isAdmin, error: rpcError } = await supabase.rpc('is_admin');
    if (rpcError) throw new Error(`is_admin konnte nicht geprüft werden: ${rpcError.message}`);
    return isAdmin;
}
```

Die Datenbankfunktion `is_admin()` aus Branch 015 wird hier zum ersten Mal vom Frontend aufgerufen.

## 2. Menüpunkt nur für Admins

Datei: `src/views/LayoutViews/AdminLayout.ts`

```diff
 const NAVIGATION_ITEMS: readonly NavigationItem[] = [
-    { path: '/admin/dashboard', label: 'Dashboard', icon: iconDashboard, iconWidth: 14, iconHeight: 15 },
-    { path: '/admin/mitarbeitende', label: 'Mitarbeiterverwaltung', icon: iconStaff, iconWidth: 20, iconHeight: 16 },
+    { path: '/admin/dashboard', label: 'Dashboard', icon: iconDashboard, iconWidth: 14, iconHeight: 15, adminOnly: false },
+    { path: '/admin/mitarbeitende', label: 'Mitarbeiterverwaltung', icon: iconStaff, iconWidth: 20, iconHeight: 16, adminOnly: true },
 ];
```

```diff
-            <li>
+            <li${item.adminOnly ? ' data-admin-only hidden' : ''}>
```

Admin-Menüpunkte werden **versteckt** gerendert (`hidden`) und erst eingeblendet, wenn `is_admin()` bestätigt ist:

```ts
/** Admin-only items start hidden; the router guards the routes themselves. */
private async revealAdminItems(): Promise<void> {
    let isAdmin: boolean;
    try {
        isAdmin = await isAdminSignedIn();
    } catch (error: unknown) {
        console.error(error);
        return;
    }
    if (!isAdmin || this.isDestroyed) return;

    document.querySelectorAll<HTMLElement>('[data-admin-only]').forEach((element: HTMLElement): void => {
        element.hidden = false;
    });
}
```

Warum zuerst verstecken und dann zeigen – und nicht umgekehrt? Würde der Punkt erst sichtbar sein und dann verschwinden, sähen Nicht-Admins ihn kurz aufblitzen. Der Kommentar stellt außerdem klar: Das Ausblenden ist nur **Bedienkomfort**. Geschützt wird die Seite vom Router – und die Daten von RLS.

## 3. Daten laden: `fetchStaffMembers()`

Datei: `src/shared/services/staff.service.ts`

```ts
export type StaffMemberListItem = {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    roleLabel: string;
    isActive: boolean;
    createdAt: string;
};

/** All staff members visible to the caller (admins: everyone), unsorted. */
export async function fetchStaffMembers(): Promise<StaffMemberListItem[]> {
    const { data, error } = await supabase.from('staff_members').select('id, first_name, last_name, email, is_active, created_at, role, staff_roles(label)');
    if (error) throw new Error(`staff_members konnte nicht geladen werden: ${error.message}`);

    return data.map(
        (row): StaffMemberListItem => ({
            id: row.id,
            firstName: row.first_name,
            lastName: row.last_name,
            email: row.email,
            roleLabel: row.staff_roles.label,
            isActive: row.is_active,
            createdAt: row.created_at,
        }),
    );
}
```

Zwei Dinge sind hier lehrreich:

- **Embedded Select (Join):** `staff_roles(label)` im Select-String holt über den Fremdschlüssel `role → staff_roles` direkt die lesbare Bezeichnung („Admin", „Mitarbeiter:in") mit. Supabase/PostgREST erkennt die Beziehung aus dem Schema – ein manueller Join ist nicht nötig. Weil die generierten Typen den Fremdschlüssel kennen, ist `row.staff_roles.label` sogar typisiert.
- **Mapping an der Grenze:** Die Datenbank spricht `snake_case`, der restliche TypeScript-Code `camelCase`. Der Service übersetzt genau einmal – Views sehen nie `first_name`.

„Admins: everyone" im Kommentar: Die Funktion filtert nicht selbst. Wer welche Zeilen sieht, entscheidet die RLS-Policy aus Branch 015.

## 4. Sortieren und Aufbereiten: `staffList.ts`

Datei: `src/views/admin/AdminStaffView/staffList.ts` (neu)

```ts
const DATE_FORMAT = new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Vienna' });

/** Alphabetical by last name, then first name (German collation, umlauts included). */
export function sortStaffMembers(staffMembers: readonly StaffMemberListItem[]): StaffMemberListItem[] {
    return [...staffMembers].sort(
        (a: StaffMemberListItem, b: StaffMemberListItem): number =>
            a.lastName.localeCompare(b.lastName, 'de', { sensitivity: 'base' }) || a.firstName.localeCompare(b.firstName, 'de', { sensitivity: 'base' }),
    );
}
```

- **`[...staffMembers]`** kopiert das Array, bevor sortiert wird. `Array.prototype.sort` sortiert nämlich **an Ort und Stelle** und würde sonst die übergebenen Daten verändern.
- **`localeCompare(…, 'de', { sensitivity: 'base' })`** vergleicht nach deutschen Regeln: `Ö` steht bei `O`, nicht hinter `Z` (wie es ein simpler `<`-Vergleich der Zeichencodes ergäbe), und Groß-/Kleinschreibung spielt keine Rolle.
- **`… || …`**: Liefert der Nachnamensvergleich `0` (gleich), greift der Vornamensvergleich. `0` ist in JavaScript „falsy" – ein kompakter Weg für eine zweistufige Sortierung.
- **`Intl.DateTimeFormat`** wird **einmal** auf Modulebene erzeugt und dann wiederverwendet; das ist schneller als bei jeder Zeile neu. Die feste Zeitzone `Europe/Vienna` sorgt dafür, dass ein Eintrag von 23:30 Uhr nicht je nach Rechner auf den Folgetag rutscht.

```ts
export function buildStaffRows(staffMembers: readonly StaffMemberListItem[]): StaffRowView[] {
    return sortStaffMembers(staffMembers).map(
        (staffMember: StaffMemberListItem): StaffRowView => ({
            initials: getInitials(staffMember.firstName, staffMember.lastName),
            fullName: `${staffMember.firstName} ${staffMember.lastName}`,
            email: staffMember.email,
            roleLabel: staffMember.roleLabel,
            isActive: staffMember.isActive,
            createdAtLabel: DATE_FORMAT.format(new Date(staffMember.createdAt)),
        }),
    );
}
```

`buildStaffRows` rechnet alles aus, was das Template anzeigen soll. Das Template bekommt nur noch fertige Werte – dasselbe Prinzip wie bei der Buchungsseite („Daten rein, HTML raus").

### Die Tests

Datei: `src/views/admin/AdminStaffView/staffList.spec.ts` (neu)

```ts
function staffMember(firstName: string, lastName: string, overrides: Partial<StaffMemberListItem> = {}): StaffMemberListItem {
    return {
        id: `${firstName}-${lastName}`,
        firstName,
        lastName,
        email: `${firstName.toLowerCase()}@karawanken-hof.at`,
        roleLabel: 'Mitarbeiter:in',
        isActive: true,
        createdAt: '2026-12-02T10:00:00Z',
        ...overrides,
    };
}
```

Eine kleine **Test-Fabrik**: Jeder Test gibt nur an, was ihn interessiert, alles andere hat sinnvolle Standardwerte. `Partial<…>` macht alle Felder optional.

```ts
it('sorts umlauts like their base letter and ignores case', () => {
    const sorted = sortStaffMembers([staffMember('Eva', 'Zach'), staffMember('Lena', 'österreicher'), staffMember('Tom', 'Oz')]);
    expect(sorted.map((member) => member.lastName)).toEqual(['österreicher', 'Oz', 'Zach']);
});

it('does not mutate the input', () => {
    const input = [staffMember('Eva', 'Zach'), staffMember('Paul', 'Berger')];
    sortStaffMembers(input);
    expect(input[0]?.lastName).toBe('Zach');
});
```

Der zweite Test sichert die Array-Kopie ab: Würde jemand `[...staffMembers]` „vereinfachen", fiele das sofort auf.

## 5. Das Template

Datei: `src/views/admin/AdminStaffView/staff.template.ts` (neu)

```ts
export function getStaffTableHtml(rows: readonly StaffRowView[]): string {
    return /*html*/ `
        <div class="overflow-hidden rounded-[7px] border border-admin-border">
            <table class="w-full border-collapse">
                <caption class="sr-only">Mitarbeitende</caption>
                <thead class="bg-admin-surface">
                    <tr>
                        <th scope="col" class="${HEADER_CELL_CLASSES}">Name</th>
                        ...
                    </tr>
                </thead>
                <tbody>
                    ${rows.map(getStaffRowHtml).join('')}
                </tbody>
            </table>
        </div>
    `;
}
```

Eine echte `<table>` mit `<caption>` (für Screenreader, optisch per `sr-only` verborgen) und `scope="col"` an den Kopfzellen – so wissen Hilfstechnologien, welche Spalte zu welchem Wert gehört.

```ts
<td class="${CELL_CLASSES}">${escapeHtml(row.email)}</td>
<td class="${CELL_CLASSES}">
    <span class="inline-block rounded-full ...">${escapeHtml(row.roleLabel)}</span>
</td>
```

Jeder Wert aus der Datenbank geht durch `escapeHtml()` – Pflicht, weil die Tabelle per `innerHTML` eingesetzt wird.

Daneben drei kleine Zustands-Templates:

```ts
export function getLoadingHtml(): string {
    return /*html*/ `<p class="text-16" role="status">Mitarbeitende werden geladen …</p>`;
}

export function getErrorHtml(): string {
    return /*html*/ `
        <div class="flex items-center gap-4" role="alert">
            <p class="text-16">Die Mitarbeitenden konnten nicht geladen werden.</p>
            <button type="button" data-staff-retry class="...">Erneut versuchen</button>
        </div>
    `;
}
```

## 6. Die View verbindet alles

Datei: `src/views/admin/AdminStaffView/AdminStaff.ts`

```ts
async afterRender(): Promise<void> {
    document.getElementById('staff-list')?.addEventListener('click', (event: MouseEvent): void => {
        if (event.target instanceof Element && event.target.closest('[data-staff-retry]')) {
            void this.loadStaffMembers();
        }
    });
    void this.loadStaffMembers();
}
```

**Event Delegation:** Der „Erneut versuchen"-Knopf existiert beim Binden des Listeners noch gar nicht – er wird erst im Fehlerfall per `innerHTML` erzeugt (und bei jedem neuen Laden ersetzt). Statt ihm direkt einen Listener zu geben, lauscht die View auf dem **beständigen Container** `#staff-list` und prüft mit `closest('[data-staff-retry]')`, ob der Klick den Knopf traf.

```ts
private async loadStaffMembers(): Promise<void> {
    this.renderList(staffTemplate.getLoadingHtml());

    let staffMembers: StaffMemberListItem[];
    try {
        staffMembers = await fetchStaffMembers();
    } catch (error: unknown) {
        console.error(error);
        if (!this.isDestroyed) this.renderList(staffTemplate.getErrorHtml());
        return;
    }

    if (this.isDestroyed) return;
    this.renderList(staffMembers.length === 0 ? staffTemplate.getEmptyHtml() : staffTemplate.getStaffTableHtml(buildStaffRows(staffMembers)));
}
```

Die drei Zustände Laden → Fehler / Leer / Tabelle sind klar getrennt. `import * as staffTemplate` importiert alle Template-Funktionen als **Namensraum** – im Aufruf steht dadurch immer, woher eine Funktion kommt.

## Was wurde erreicht?

Admins sehen jetzt alle Mitarbeitenden auf einen Blick, alphabetisch sortiert und mit klar erkennbarem Status. Nicht-Admins sehen weder den Menüpunkt noch die Seite. Die Aufteilung in Service (Daten), `staffList.ts` (Aufbereitung, getestet), Template (Markup) und View (Ablauf) ist die Grundlage, auf der „Anlegen" und „Bearbeiten" in den nächsten Branches aufbauen.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../017_2026-12-10_feat-mitarbentenden-uebersicht-ma.md) · [Nächster Commit →](002_2026-12-16_admin-layout-zentrierung-entfernen.md)
