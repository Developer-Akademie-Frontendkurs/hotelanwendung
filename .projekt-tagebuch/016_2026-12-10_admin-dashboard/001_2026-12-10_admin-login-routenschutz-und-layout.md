[← Vorheriger Commit](../015_2026-11-25_staff-roles/012_2026-12-02_doku-phase-11-umgesetzt.md) · [↑ Branch-Übersicht](../016_2026-12-10_admin-dashboard.md) · [📓 Index](../000_index.md)

# feat(admin): add staff login, route guard and dashboard layout

- **Commit:** `8a5c882`
- **Datum:** 2026-12-10
- **Autor:** Oliver Jung

## Worum geht es?

Mit Branch 015 kennt die **Datenbank** Mitarbeitende und Rollen (`staff_members`, `is_staff()`, `is_admin()`). Im **Frontend** gab es dafür aber noch nichts: Unter `/admin` lag nur eine Platzhalter-Seite aus dem Kursbeginn, die jeder aufrufen konnte. Dieser Commit baut das Grundgerüst des Verwaltungsbereichs:

1. **Anmeldung** für Mitarbeitende unter `/admin/login` (Supabase Auth + Prüfung `is_staff()`).
2. **Routenschutz** im selbstgeschriebenen Router: Routen mit `requiresStaff` leiten ohne Anmeldung zur Login-Seite um.
3. Ein **Admin-Layout** nach Figma-Vorlage: Seitenleiste mit Menü und Profil, Kopfzeile mit Abmelden-Knopf.
4. Zwei (noch leere) Seiten: **Dashboard** und **Mitarbeiterverwaltung**.
5. **Aufräumen:** Der „Posts"-Kurs-Spike (E36) wird vollständig entfernt – inklusive Drop-Migration.

```text
 CLAUDE.md                                          |   2 +-
 docs/datenbank/README.md                           |   3 +
 src/assets/img/admin/*.svg                         |  43 +++  (9 Icons aus Figma)
 src/main.ts                                        |  22 ++-
 src/router/navigation.ts                           |   9 ++
 src/router/router.interface.ts                     |  29 +++-
 src/router/router.ts                               |  62 ++++++--
 src/shared/services/auth.service.ts                |  47 ++++++
 src/shared/services/posts.service.ts               |  25 ---
 src/shared/services/staff.service.ts               |  20 +++
 src/shared/types/database.types.ts                 |  14 --
 src/shared/ui/initials.spec.ts                     |  16 ++
 src/shared/ui/initials.ts                          |   7 +
 src/style.css                                      |   4 +
 src/views/LayoutViews/AdminLayout.ts               | 173 +++++++++++++++++++--
 src/views/LayoutViews/MainHeader.ts                |   9 --
 .../admin/AdminDashboardView/AdminDashboard.ts     |   9 +-
 src/views/admin/AdminLoginView/AdminLogin.ts       | 128 +++++++++++++++
 src/views/admin/AdminPostsView/AdminPosts.ts       |  15 --
 src/views/admin/AdminStaffView/AdminStaff.ts       |  17 ++
 .../migrations/20261210101000_drop_posts_spike.sql |   6 +
 supabase/seed.sql                                  |  11 --
 30 files changed, 563 insertions(+), 108 deletions(-)
```

## 1. Neue Routen in `src/main.ts`

```diff
     {
+        path: '/admin/login',
+        kind: 'static',
+        layout: 'blank',
+        view: AdminLoginView,
+    },
+    {
         path: '/admin',
+        kind: 'redirect',
+        to: '/admin/dashboard',
+    },
+    {
+        path: '/admin/dashboard',
         kind: 'static',
+        title: 'Dashboard',
+        requiresStaff: true,
         view: AdminDashboardView,
     },
     {
-        path: '/admin/posts',
+        path: '/admin/mitarbeitende',
         kind: 'static',
-        view: AdminPostsView,
+        title: 'Mitarbeiterverwaltung',
+        requiresStaff: true,
+        view: AdminStaffView,
     },
```

Die Route-Tabelle zeigt schon alle neuen Router-Fähigkeiten auf einen Blick:

- `layout: 'blank'` – die Login-Seite soll **ohne** Seitenleiste und Kopfzeile erscheinen.
- `kind: 'redirect'` – `/admin` selbst hat keinen Inhalt, sondern leitet auf `/admin/dashboard` weiter.
- `title` – der Seitentitel, den das Admin-Layout in seiner Kopfzeile anzeigt.
- `requiresStaff: true` – nur angemeldete Mitarbeitende dürfen die Seite sehen.

## 2. Typen für die neuen Routen-Optionen

Datei: `src/router/router.interface.ts`

```ts
type RouteOptions = {
    header?: HeaderConfig;
    title?: string;
    layout?: 'blank';
    requiresStaff?: boolean;
};

export type StaticRoute = RouteOptions & {
    path: string;
    kind: 'static';
    view: new () => ViewInstance;
};

export type DynamicRoute = RouteOptions & {
    path: string;
    kind: 'dynamic';
    view: new (params: Params) => ViewInstance;
};

/** Forwards to `to` without adding a history entry. */
export type RedirectRoute = {
    path: string;
    kind: 'redirect';
    to: string;
};

export type ViewRoute = StaticRoute | DynamicRoute;

export type Route = ViewRoute | RedirectRoute;
```

Zwei TypeScript-Techniken lohnen einen genaueren Blick:

- **Intersection-Typ (`&`):** Die gemeinsamen Optionen stehen einmal in `RouteOptions` und werden mit `&` an `StaticRoute` und `DynamicRoute` „angeklebt". Vorher stand `header?` doppelt in beiden Typen.
- **Discriminated Union:** `Route` ist eine Vereinigung dreier Typen, die sich am Feld `kind` unterscheiden. Prüft der Code `route.kind === 'redirect'`, weiß TypeScript danach automatisch, dass `route.to` existiert – und im `else`-Zweig, dass es eine `ViewRoute` mit `view` ist. Eine Weiterleitung hat bewusst **keine** `RouteOptions`: Sie rendert nichts, also braucht sie weder Titel noch Layout.

## 3. Der Router lernt Weiterleiten und Schützen

Datei: `src/router/router.ts`

```diff
+        const route: Route = match.route;
+        if (route.kind === 'redirect') {
+            await this.redirectTo(route.to);
+            return;
+        }
+
+        if (route.requiresStaff && !(await this.hasStaffAccess())) {
+            await this.redirectTo(LOGIN_PATH);
+            return;
+        }
+
         this.teardown();
-        await this.getBaseLayout(locationPath, match.route);
+        await this.getBaseLayout(locationPath, route);
```

Die Prüfung passiert **vor** `teardown()`: Wird umgeleitet, bleibt die alte Seite stehen, bis die neue gerendert wird.

```ts
/** Replaces the current history entry, so "back" doesn't lead into the redirect again. */
private async redirectTo(path: string): Promise<void> {
    history.replaceState(null, '', path);
    await this.render();
}

private async hasStaffAccess(): Promise<boolean> {
    try {
        return await isStaffSignedIn();
    } catch (error: unknown) {
        console.error(error);
        return false;
    }
}
```

**Warum `replaceState` statt `pushState`?** Würde die Weiterleitung einen neuen History-Eintrag anlegen, landete der „Zurück"-Knopf wieder auf `/admin` – und würde sofort erneut weitergeleitet. Man käme nie zurück. `replaceState` ersetzt den aktuellen Eintrag stattdessen.

**Fail closed:** Schlägt die Prüfung mit einem Fehler fehl (z. B. Netzwerk weg), gilt das als „kein Zugang". Im Zweifel wird also gesperrt, nicht geöffnet.

> Wichtig für das Verständnis: Der Routenschutz im Browser ist **Komfort**, nicht Sicherheit. Wer den JavaScript-Code manipuliert, kommt an jeder Prüfung im Browser vorbei. Geschützt sind die Daten trotzdem – durch die RLS-Policies in der Datenbank aus Branch 015.

### Layouts: leer, Admin oder Gästeseite

```diff
-        if (locationPath.startsWith('/admin')) {
-            this.layoutWrapper.innerHTML = await new AdminLayout().getHtml();
+        if (route.layout === 'blank') {
+            this.layoutWrapper.innerHTML = /*html*/ `<div id="content"></div>`;
+        } else if (locationPath.startsWith('/admin')) {
+            const layout: AdminLayout = new AdminLayout(locationPath, route.title ?? '');
+            this.layoutWrapper.innerHTML = await layout.getHtml();
+            this.currentLayout = layout;
+            await layout.afterRender();
         } else {
             const header: MainHeader = new MainHeader(route.header ?? homeHeader);
             const headerHtml: string = await header.getHtml();
             this.layoutWrapper.innerHTML = await new MainLayout(headerHtml).getHtml();
-            this.currentHeader = header;
+            this.currentLayout = header;
             await header.afterRender();
         }
```

Das Admin-Layout hat jetzt eigene Event-Listener (Abmelden) und lädt asynchron Daten (Profil). Deshalb wird es wie der `MainHeader` in einem Feld gemerkt und bei `teardown()` per `destroy()` abgeräumt. Aus `currentHeader` wird dafür das allgemeinere `currentLayout`.

### Navigieren ohne Router-Referenz

Datei: `src/router/navigation.ts` (neu)

```ts
export const NAVIGATE_EVENT = 'app:navigate';

export function navigate(path: string): void {
    window.dispatchEvent(new CustomEvent<string>(NAVIGATE_EVENT, { detail: path }));
}
```

Nach dem Login soll die View zum Dashboard wechseln – aber Views kennen den Router nicht (und sollen es auch nicht, sonst entstünde ein Import-Kreis `router → view → router`). Die Lösung ist ein **eigenes DOM-Event**: Die View feuert `app:navigate`, der Router hört darauf:

```ts
window.addEventListener(NAVIGATE_EVENT, (event: Event): void => {
    if (event instanceof CustomEvent && typeof event.detail === 'string') {
        void this.navigateTo(event.detail);
    }
});
```

Die Prüfung `instanceof CustomEvent` und `typeof … === 'string'` ist eine Laufzeitprüfung: TypeScript weiß bei `addEventListener` mit einem eigenen Event-Namen nicht, was in `detail` steckt.

## 4. Anmeldung: `auth.service.ts`

Datei: `src/shared/services/auth.service.ts` (neu)

```ts
export type SignInRejection = 'invalid-credentials' | 'not-staff';

export type SignInResult = { ok: true } | { ok: false; reason: SignInRejection };

export async function signInStaff(email: string, password: string): Promise<SignInResult> {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
        if (error.code === 'invalid_credentials') return { ok: false, reason: 'invalid-credentials' };
        throw new Error(`Anmeldung fehlgeschlagen: ${error.message}`);
    }

    // A valid auth user is not necessarily staff (e.g. deactivated) – don't keep that session.
    if (!(await checkIsStaff())) {
        await signOut();
        return { ok: false, reason: 'not-staff' };
    }

    return { ok: true };
}
```

Das Muster kennst du schon von `booking.service.ts`: **Erwartbare Ablehnungen** (falsches Passwort, kein Personal) kommen als Ergebnis-Objekt zurück, **unerwartete Fehler** (Server down) werden geworfen. Die View kann so gezielt reagieren, ohne Fehlertexte vergleichen zu müssen.

Wichtig ist der zweite Schritt: Ein gültiges Konto in `auth.users` heißt noch nicht, dass es eine **aktive** Mitarbeiterin ist. Deshalb fragt der Service danach `is_staff()` ab – und meldet die Sitzung sofort wieder ab, falls nicht. Sonst bliebe ein angemeldeter Nicht-Mitarbeiter im Browser zurück.

```ts
/** `true` if a session exists and its user is an active staff member. */
export async function isStaffSignedIn(): Promise<boolean> {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(`Sitzung konnte nicht gelesen werden: ${error.message}`);
    if (!data.session) return false;
    return checkIsStaff();
}
```

`isStaffSignedIn()` ist die Funktion, die der Router beim Routenschutz aufruft.

## 5. Die Login-Seite

Datei: `src/views/admin/AdminLoginView/AdminLogin.ts` (neu)

```ts
const REJECTION_MESSAGES: Record<SignInRejection, string> = {
    'invalid-credentials': 'E-Mail oder Passwort ist falsch.',
    'not-staff': 'Dieses Konto hat keinen Zugang zum Verwaltungsbereich.',
};
```

Ein `Record<SignInRejection, string>` statt `switch`: Kommt später ein dritter Ablehnungsgrund dazu, meldet TypeScript sofort, dass hier ein Text fehlt.

```ts
async afterRender(): Promise<void> {
    document.getElementById('login-form')?.addEventListener('submit', (event: SubmitEvent): void => {
        event.preventDefault();
        void this.handleSubmit();
    });

    // Already signed in: skip the form.
    if ((await isStaffSignedIn().catch((): boolean => false)) && !this.isDestroyed) {
        navigate(DASHBOARD_PATH);
    }
}
```

Wer schon angemeldet ist, wird direkt ins Dashboard geschickt. Das Flag `isDestroyed` ist ein wiederkehrendes Muster: Kommt die asynchrone Antwort erst, nachdem die Seite schon verlassen wurde, darf die View nichts mehr tun.

```ts
this.showError('');
submitButton.disabled = true;

let result: SignInResult;
try {
    result = await signInStaff(email, password);
} catch (error: unknown) {
    console.error(error);
    if (!this.isDestroyed) {
        submitButton.disabled = false;
        this.showError('Anmeldung gerade nicht möglich. Bitte später erneut versuchen.');
    }
    return;
}
```

Während der Anfrage ist der Knopf gesperrt (kein Doppelklick). Die Fehlermeldung landet in einem `<p role="alert">` – Screenreader lesen sie dadurch automatisch vor.

## 6. Das Admin-Layout

Datei: `src/views/LayoutViews/AdminLayout.ts`

Aus einer simplen Liste mit zwei Links wird ein Layout nach Figma-Vorlage: links eine feste Seitenleiste (Logo, Hauptmenü, Profil), rechts Kopfzeile und Inhaltsbereich.

```ts
const NAVIGATION_ITEMS: readonly NavigationItem[] = [
    { path: '/admin/dashboard', label: 'Dashboard', icon: iconDashboard, iconWidth: 14, iconHeight: 15 },
    { path: '/admin/mitarbeitende', label: 'Mitarbeiterverwaltung', icon: iconStaff, iconWidth: 20, iconHeight: 16 },
];
```

Das Menü ist **datengetrieben**: Ein neuer Menüpunkt ist eine neue Zeile in diesem Array, kein neues Markup.

```ts
private getNavigationItemHtml(item: NavigationItem): string {
    const isActive: boolean = this.currentPath.startsWith(item.path);
    const activeClasses: string = isActive ? 'bg-admin-border' : 'hover:bg-admin-border/50';

    return /*html*/ `
        <li>
            <a href="${item.path}" data-link class="... ${activeClasses}"${isActive ? ' aria-current="page"' : ''}>
                ...
                ${item.label}
            </a>
        </li>
    `;
}
```

`aria-current="page"` markiert für Screenreader den aktiven Menüpunkt – die Hintergrundfarbe allein „sieht" ein Screenreader nicht.

### Profil laden – sicher gegen XSS

```ts
private async renderStaffMember(): Promise<void> {
    let staffMember: StaffMemberProfile | null;
    try {
        staffMember = await fetchCurrentStaffMember();
    } catch (error: unknown) {
        console.error(error);
        return;
    }
    if (!staffMember || this.isDestroyed) return;

    this.setText('admin-user-initials', getInitials(staffMember.first_name, staffMember.last_name));
    this.setText('admin-user-name', `${staffMember.first_name} ${staffMember.last_name}`);
    this.setText('admin-user-email', staffMember.email);
}
```

Name und E-Mail kommen aus der Datenbank. Statt sie ins HTML-Template zu interpolieren, setzt das Layout sie **nach dem Rendern per `textContent`** – damit kann ein Name wie `<script>…` niemals als HTML ausgeführt werden. Der Seitentitel in der Kopfzeile geht dagegen ins Template und läuft deshalb über `escapeHtml()`.

Das Profil wird ohne `await` geladen (`void this.renderStaffMember()`): Die Seite erscheint sofort, Name und Initialen folgen einen Moment später.

### Neue Theme-Farben

Datei: `src/style.css`

```diff
     --color-muted: #74687e;
+    --color-admin-ink: #2e2b5e;
+    --color-admin-surface: #eeedfe;
+    --color-admin-border: #c6c4e5;
+    --color-admin-background: #fefdff;
```

Tailwind v4 erzeugt aus jeder `--color-*`-Variable im `@theme` automatisch Klassen wie `bg-admin-surface` oder `text-admin-ink`.

## 7. Kleine Helfer

### `staff.service.ts` – das eigene Profil

```ts
export type StaffMemberProfile = Pick<Tables<'staff_members'>, 'first_name' | 'last_name' | 'email'>;

export async function fetchCurrentStaffMember(): Promise<StaffMemberProfile | null> {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw new Error(`Sitzung konnte nicht gelesen werden: ${sessionError.message}`);
    const userId = sessionData.session?.user.id;
    if (!userId) return null;

    const { data, error } = await supabase.from('staff_members').select('first_name, last_name, email').eq('id', userId).maybeSingle();
    if (error) throw new Error(`staff_members konnte nicht geladen werden: ${error.message}`);
    return data;
}
```

Der Typ wird mit `Pick<Tables<'staff_members'>, …>` aus den generierten Datenbank-Typen abgeleitet – ändert sich die Spalte, merkt es der Compiler. `.maybeSingle()` liefert genau eine Zeile oder `null` (statt eines Arrays).

### `initials.ts` – mit Test

```ts
/** First letter of first and last name, upper-cased (e.g. "Maria Huber" → "MH"). */
export function getInitials(firstName: string, lastName: string): string {
    return [firstName, lastName]
        .map((name: string): string => name.trim().charAt(0))
        .join('')
        .toLocaleUpperCase('de-AT');
}
```

`toLocaleUpperCase('de-AT')` sorgt dafür, dass auch Umlaute korrekt groß werden. Der Test prüft genau das:

```ts
it('upper-cases and ignores surrounding whitespace', () => {
    expect(getInitials(' anna ', 'österreicher')).toBe('AÖ');
});
```

## 8. Aufräumen: Der Posts-Spike verschwindet

Zu Beginn des Kurses wurde eine Tabelle `posts` angelegt, um das Supabase-Tutorial nachzuvollziehen (Entscheidung E36). Schon damals war geplant: Entfernen heißt „`git rm` plus eine Drop-Migration". Genau das passiert hier:

```sql
-- supabase/migrations/20261210101000_drop_posts_spike.sql
drop table if exists public.posts;
```

Außerdem fallen `AdminPostsView`, `posts.service.ts`, der `postsHeader`, die Seed-Zeilen und – nach `pnpm db:types` – der Typ `posts` in `database.types.ts` weg. Im Entscheidungsprotokoll steht ein Nachtrag:

```diff
+**Stand 2026-12-10:** Entfernt. Views, Route `/admin/posts` und `posts.service.ts` sind gelöscht,
+die Tabelle fällt mit `…_drop_posts_spike.sql`, die Seed-Zeilen sind raus.
```

**Warum eine neue Migration statt die alte zu löschen?** Bereits angewendete Migrationen sind Geschichte – eine Datenbank, auf der `…_posts_spike.sql` schon lief, würde ein Löschen der Datei nie bemerken. Nur eine **neue** Migration bringt jede Datenbank in denselben Zustand.

## Was wurde erreicht?

Der Verwaltungsbereich hat jetzt eine echte Tür: Nur aktive Mitarbeitende kommen hinein, alle anderen landen auf der Login-Seite. Der Router kann weiterleiten, Seiten schützen und Layouts wählen; Views können über ein Event navigieren. Die beiden Seiten sind noch leer – die Mitarbeiterverwaltung füllt Branch 017.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../016_2026-12-10_admin-dashboard.md) · [Nächster Commit →](../017_2026-12-10_feat-mitarbentenden-uebersicht-ma/001_2026-12-10_mitarbeitende-auflisten.md)
