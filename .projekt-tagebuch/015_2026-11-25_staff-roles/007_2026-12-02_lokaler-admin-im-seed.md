[← Vorheriger Commit](006_2026-12-02_rls-audit-fuer-personal-erweitern.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [📓 Index](../000_index.md)

# feat(seed): add local admin credentials for development environment

- **Commit:** `dd22b12`
- **Datum:** 2026-12-02
- **Autor:** Oliver Jung

## Worum geht es?

Die Tabellen sind da, aber leer. Und wegen der Regel „es gibt immer einen aktiven Admin" braucht die lokale Datenbank nach jedem Reset **genau einen** Admin – sowohl zum Ausprobieren als auch für die Tests. Dieser Commit legt ihn in `seed.sql` an und dokumentiert die Zugangsdaten.

```text
 .env.example      |  6 ++++++
 README.md         | 12 ++++++++++++
 supabase/seed.sql | 47 +++++++++++++++++++++++++++++++++++++++++++++++
 3 files changed, 65 insertions(+)
```

## Die Änderungen im Detail

### 1. Ein Konto direkt in `auth.users` anlegen

Datei: `supabase/seed.sql`

Normalerweise entstehen Konten über die Supabase-Auth-API (`signUp` oder `auth.admin.createUser`). `seed.sql` ist aber reines SQL und läuft beim `pnpm db:reset`. Also wird das Konto direkt in die internen Auth-Tabellen geschrieben:

```sql
insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
)
values (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-4000-8000-00000000a001',
    'authenticated',
    'authenticated',
    'admin@karawanken-hof.local',
    extensions.crypt('admin-lokal-1234', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now(),
    -- GoTrue cannot scan NULL into these columns: login fails without ''.
    '',
    '',
    '',
    ''
);
```

Ein paar Details erklären sich nicht von selbst:

- **`extensions.crypt(…, gen_salt('bf'))`** – das Passwort wird mit **bcrypt** gehasht (`bf` = Blowfish), genau wie Supabase Auth es selbst tut. Im Klartext steht es nur im Seed, nie in der Datenbank.
- **`email_confirmed_at = now()`** – das Konto gilt als bestätigt, sonst wäre kein Login möglich.
- **Die vier leeren Strings** am Ende: Der Auth-Server (GoTrue, in Go geschrieben) kann `NULL` in diesen Spalten nicht verarbeiten – der Login schlägt dann mit einem kryptischen Fehler fehl. Der Kommentar spart der nächsten Person eine lange Fehlersuche.
- **Feste UUID** `…a001` – nach jedem Reset ist der Admin dieselbe ID. Die Tests verlassen sich darauf (`SEED_ADMIN_ID`).

Zum Konto gehört eine **Identität**, die festlegt, wie man sich anmeldet (hier: E-Mail):

```sql
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values (
    '00000000-0000-4000-8000-00000000a001',
    '00000000-0000-4000-8000-00000000a001',
    '00000000-0000-4000-8000-00000000a001',
    'email',
    jsonb_build_object('sub', '00000000-0000-4000-8000-00000000a001', 'email', 'admin@karawanken-hof.local', 'email_verified', true),
    now(),
    now(),
    now()
);
```

Und schließlich die Personalzeile:

```sql
-- email is filled from auth.users by trigger (E52).
insert into public.staff_members (id, role, first_name, last_name, email)
values ('00000000-0000-4000-8000-00000000a001', 'admin', 'Lokale', 'Administration', '');
```

Hier sieht man den Trigger aus [Commit 004](004_2026-12-02_email-sync-und-unveraenderliche-id.md) in Aktion: `email` wird als `''` übergeben und vom Trigger durch die echte Adresse ersetzt.

### 2. Zugangsdaten für die Entwicklung

Datei: `.env.example`

```diff
 SUPABASE_SERVICE_ROLE_KEY=
+
+# Lokaler Admin aus supabase/seed.sql (V18) - NUR LOKAL, nie fuer Cloud oder Produktion.
+# Fuer `pnpm test:db` und zum Anmelden in der lokalen Instanz. BEWUSST OHNE `VITE_`:
+# das Frontend braucht sie nicht, und Vite darf sie nie buendeln.
+LOCAL_ADMIN_EMAIL=admin@karawanken-hof.local
+LOCAL_ADMIN_PASSWORD=admin-lokal-1234
```

**Warum ohne `VITE_`-Präfix?** Vite bündelt jede Umgebungsvariable mit `VITE_`-Präfix in den JavaScript-Code für den Browser. Dort könnte sie jeder lesen. Die Admin-Zugangsdaten braucht nur die Testsuite (die in Node.js läuft), nicht das Frontend. Dasselbe Prinzip gilt schon für `SUPABASE_SERVICE_ROLE_KEY` direkt darüber.

Datei: `README.md`

```markdown
## Lokaler Admin

Nach `pnpm db:reset` gibt es in der lokalen Datenbank genau einen Admin (angelegt in `supabase/seed.sql`):

| E-Mail                       | Passwort           |
| ---------------------------- | ------------------ |
| `admin@karawanken-hof.local` | `admin-lokal-1234` |

**Nur lokal.** Diese Zugangsdaten gelten nie für die Cloud oder Produktion. Deshalb **niemals**
`supabase db push --include-seed` – Admins in der Cloud entstehen später nur über eine Edge Function
(E52–E54, V18 in `docs/datenbank/`).
```

## Ein Passwort im Repository – geht das?

Ein Passwort im Klartext im Git-Repository ist normalerweise ein schwerer Fehler. Hier ist es vertretbar, weil drei Bedingungen zusammenkommen:

1. Die Domain `.local` existiert im Internet nicht – die Adresse ist erkennbar nur für Entwicklung.
2. `seed.sql` läuft nur bei `supabase db reset` auf der **lokalen** Docker-Instanz.
3. Der einzige Weg, den Seed in die Cloud zu bringen (`db push --include-seed`), ist an mehreren Stellen ausdrücklich verboten (Vorsichtsmaßnahme V18).

Die Warnung steht deshalb gleich dreimal: im Seed, in `.env.example` und im README. Bei sicherheitsrelevanten Ausnahmen ist Wiederholung erwünscht.

## Was wurde erreicht?

Nach `pnpm db:reset` gibt es einen lokalen Admin, mit dem man sich anmelden und die Rechte ausprobieren kann. Die Testsuite kann sich mit diesen Daten als Admin anmelden – das ist die Voraussetzung für die nächsten Commits.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [Nächster Commit →](008_2026-12-02_test-fixtures-fuer-konten-und-personal.md)
