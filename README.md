# hotelanwendung

project from project call

## Lokaler Admin

Nach `pnpm db:reset` gibt es in der lokalen Datenbank genau einen Admin (angelegt in `supabase/seed.sql`):

| E-Mail                       | Passwort           |
| ---------------------------- | ------------------ |
| `admin@karawanken-hof.local` | `admin-lokal-1234` |

Die Werte stehen auch in `.env.example` (`LOCAL_ADMIN_EMAIL`, `LOCAL_ADMIN_PASSWORD`); `pnpm test:db` liest sie aus der `.env`.

**Nur lokal.** Diese Zugangsdaten gelten nie für die Cloud oder Produktion. Deshalb **niemals** `supabase db push --include-seed` – Admins und Mitarbeitende in der Cloud entstehen nur über die Edge Function `create-staff-member` (siehe unten, E52–E54, V18 in `docs/datenbank/`).

## Edge Functions

Edge Functions liegen unter `supabase/functions/` und laufen unter **Deno**, nicht unter Node/Vite.

| Function              | Zweck                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| `create-staff-member` | Admin legt Mitarbeitende an: Account mit Startpasswort (≥ 12 Zeichen) + Zeile in `staff_members` |

### Lokal

`pnpm db:start` startet die Functions mit, erreichbar unter `http://127.0.0.1:54321/functions/v1/<name>`. Änderungen am Code lädt die lokale Runtime selbst neu. `SUPABASE_URL`, `SUPABASE_ANON_KEY` und `SUPABASE_SERVICE_ROLE_KEY` stellt Supabase in der Function automatisch bereit – dafür ist nichts in der `.env` nötig. Logs: `docker logs -f supabase_edge_runtime_hotelanwendung`.

Getestet wird über `pnpm test:db` (`supabase/tests/create-staff-member.spec.ts`).

### Besonderheiten

- **`verify_jwt = false`** (`supabase/config.toml`): Das Gateway würde sonst jeden Aufruf vorab auf ein gültiges JWT prüfen – das versteht die neuen `sb_publishable_…`/`sb_secret_…`-Keys nicht. Die Function prüft Sitzung (`auth.getUser`) und `is_admin()` deshalb **selbst**; ohne gültige Sitzung antwortet sie `401`, ohne Admin-Rolle `403`.
- **Service-Role-Key nur in der Function.** Er umgeht RLS und landet nie im Frontend (E35).
- **Rollback:** Scheitert die Zeile in `staff_members` (z. B. unbekannte Rolle), löscht die Function den gerade angelegten Account wieder – es bleibt kein Account ohne Personalzeile zurück.
- **Fehlercodes** sind deutsch wie die der Datenbank: `nicht_angemeldet` (401), `keine_berechtigung` (403), `ungueltige_eingabe` (400, mit `fields`), `email_vergeben` (409), `serverfehler` (500).
- **Gemeinsamer Code** für Function und Frontend liegt in `supabase/functions/_shared/` und hat keine eigenen Imports: Deno verlangt die Endung `.ts` im Importpfad, Vite/tsc nicht.

### In die Cloud bringen

Die Function wird **nicht** mit `supabase db push` übertragen, sondern einzeln und manuell:

```bash
pnpm supabase functions deploy create-staff-member
```

Der Befehl übernimmt `verify_jwt = false` aus `config.toml`. Ohne diesen Schritt funktioniert „Mitarbeiter:in anlegen“ in der Cloud nicht. Den allerersten Admin der Cloud legt man über das Supabase-Dashboard an (Account unter _Authentication_ + Zeile in `staff_members`), danach alle weiteren über die Oberfläche.
