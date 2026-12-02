[← Vorheriger Commit](007_2026-12-02_lokaler-admin-im-seed.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [📓 Index](../000_index.md)

# feat(tests): add auth user and staff member creation fixtures

- **Commit:** `099c8d8`
- **Datum:** 2026-12-02
- **Autor:** Oliver Jung

## Worum geht es?

Bisher kannten die Datenbanktests nur zwei Clients: den anonymen Client (Besucher im Browser) und den Service-Client (umgeht RLS). Um Personalrechte zu prüfen, braucht es **angemeldete** Benutzer mit unterschiedlichen Rollen. Dieser Commit baut die Hilfsfunktionen dafür.

```text
 supabase/tests/helpers/clients.ts  | 19 +++++++++++++++
 supabase/tests/helpers/fixtures.ts | 49 ++++++++++++++++++++++++++++++++++++++
 2 files changed, 68 insertions(+)
```

## Die Änderungen im Detail

### 1. Angemeldete Clients

Datei: `supabase/tests/helpers/clients.ts`

```ts
/** Seed admin from `supabase/seed.sql` (V18) — local only. */
export const adminCredentials = {
    email: requireEnv('LOCAL_ADMIN_EMAIL'),
    password: requireEnv('LOCAL_ADMIN_PASSWORD'),
} as const;
```

Die Zugangsdaten aus dem [vorherigen Commit](007_2026-12-02_lokaler-admin-im-seed.md) werden aus der `.env` gelesen. `requireEnv` (schon vorhanden) wirft einen verständlichen Fehler, wenn eine Variable fehlt – statt dass ein Test später mit `undefined` als Passwort scheitert.

```ts
/**
 * A fresh client per account, signed in with email and password.
 *
 * Fresh on purpose: one client holds one session. Sign in once per role in `beforeAll`
 * and reuse it — sign-ins are rate limited (30 per 5 minutes, `config.toml`).
 */
export async function signInClient(email: string, password: string): Promise<SupabaseClient> {
    const client = createClient(url, requireEnv('VITE_SUPABASE_PUBLISHABLE_KEY'), noPersistedSession);
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(`Anmeldung als ${email} fehlgeschlagen — ${error.message}`);
    return client;
}
```

Zwei wichtige Gedanken stecken im Kommentar:

- **Ein Client = eine Sitzung.** Ein Supabase-Client merkt sich, wer angemeldet ist. Um gleichzeitig als Admin _und_ als Gast zu testen, braucht man also zwei Clients. Darum erzeugt die Funktion jedes Mal einen neuen.
- **Rate Limit.** Die lokale Supabase-Instanz erlaubt nur 30 Anmeldungen in 5 Minuten. Wer in jedem einzelnen Test neu anmeldet, stößt schnell an die Grenze. Deshalb: einmal pro Rolle in `beforeAll` anmelden und wiederverwenden.

Beachte: Der Client wird mit dem **öffentlichen** Key erstellt, genau wie im Browser. Nur so greift RLS – der Test sieht die Datenbank aus Sicht eines echten Benutzers.

### 2. Fixtures für Konten und Personal

Datei: `supabase/tests/helpers/fixtures.ts`

Eine **Fixture** ist in der Testwelt ein vorbereiteter Ausgangszustand – hier: ein frisches Konto, das nach dem Test wieder verschwindet.

```ts
export type AuthUser = {
    id: string;
    email: string;
    password: string;
    cleanup: () => Promise<void>;
};

/** Auth account without a staff row — a signed-in guest from the database's point of view. */
export async function createAuthUser(): Promise<AuthUser> {
    const email = `user-${uniqueSuffix()}@test.karawanken-hof.local`;
    const password = `test-${crypto.randomUUID()}`;
    // admin.createUser does not count towards the sign-in rate limit.
    const { data, error } = await serviceClient.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw new Error(`Fixture: auth.users — ${error.message}`);
    const id = data.user.id;

    // Throws instead of failing silently: a leftover test admin breaks "exactly one admin".
    const cleanup = async (): Promise<void> => {
        const { error: deleteError } = await serviceClient.auth.admin.deleteUser(id);
        if (deleteError) throw new Error(`Aufräumen: auth.users ${email} — ${deleteError.message}`);
    };
    return { id, email, password, cleanup };
}
```

Bemerkenswert:

- **Eindeutige E-Mail** per `uniqueSuffix()` – mehrere Tests können parallel laufen, ohne sich in die Quere zu kommen.
- **`auth.admin.createUser`** über den Service-Client legt das Konto direkt an (bestätigt, ohne E-Mail-Versand). Das zählt nicht zum Anmelde-Limit.
- **Die Fixture liefert ihr eigenes `cleanup`** mit. Wer ein Konto erzeugt, bekommt die passende Aufräumfunktion gleich dazu.
- **`cleanup` wirft bei Fehlern.** Ältere Fixtures im Projekt räumen stillschweigend auf. Hier wäre das gefährlich: Bleibt ein Test-Admin übrig, schlagen beim nächsten Lauf alle Tests fehl, die „genau ein Admin" erwarten – und niemand weiß warum.

Darauf baut die zweite Fixture auf:

```ts
export type StaffRoleCode = 'admin' | 'staff';

export type StaffMember = AuthUser & { role: StaffRoleCode };

/** Auth account plus a row in staff_members, created via serviceClient. */
export async function createStaffMember(role: StaffRoleCode, options: { isActive?: boolean } = {}): Promise<StaffMember> {
    const user = await createAuthUser();
    const { error } = await serviceClient
        .from('staff_members')
        .insert({ id: user.id, role, first_name: 'Test', last_name: `Personal ${role}`, email: '', is_active: options.isActive ?? true });
    if (error) {
        await user.cleanup();
        throw new Error(`Fixture: staff_members — ${error.message}`);
    }

    // Demote first: deleting an active admin is refused if it is the last one (E54).
    // The cascade from auth.users then removes the staff row.
    const cleanup = async (): Promise<void> => {
        const { error: demoteError } = await serviceClient.from('staff_members').update({ role: 'staff' }).eq('id', user.id);
        if (demoteError) throw new Error(`Aufräumen: staff_members ${user.email} — ${demoteError.message}`);
        await user.cleanup();
    };
    return { ...user, role, cleanup };
}
```

- **Typ-Komposition mit `&`:** `StaffMember` ist ein `AuthUser` plus `role`. TypeScript-Intersection-Typen kombinieren so zwei Objekttypen.
- **Aufräumen bei halbem Erfolg:** Klappt das Konto, aber nicht die Personalzeile, wird das Konto sofort wieder gelöscht. Sonst bliebe ein verwaistes Konto zurück.
- **Erst herabstufen, dann löschen:** Hier zeigt sich der Admin-Schutz aus [Commit 005](005_2026-12-02_schutz-des-letzten-admins.md) auch in den Tests. Ein Test-Admin wird vor dem Löschen zu `staff` gemacht. Damit greift die Regel „letzter Admin" beim Löschen nicht mehr, egal wie der Zustand gerade ist. Die Personalzeile verschwindet dann per Kaskade mit dem Konto.

## Was wurde erreicht?

Ein Test kann jetzt mit zwei Zeilen einen angemeldeten Gast oder ein Personalmitglied mit beliebiger Rolle erzeugen – und hinterlässt keine Spuren. Damit sind die Werkzeuge für die eigentlichen Tests bereit.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [Nächster Commit →](009_2026-12-02_tests-fuer-mitarbeitende-und-rollen.md)
