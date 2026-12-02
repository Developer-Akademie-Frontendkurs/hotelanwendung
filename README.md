# hotelanwendung

project from project call

## Lokaler Admin

Nach `pnpm db:reset` gibt es in der lokalen Datenbank genau einen Admin (angelegt in `supabase/seed.sql`):

| E-Mail                       | Passwort           |
| ---------------------------- | ------------------ |
| `admin@karawanken-hof.local` | `admin-lokal-1234` |

Die Werte stehen auch in `.env.example` (`LOCAL_ADMIN_EMAIL`, `LOCAL_ADMIN_PASSWORD`); `pnpm test:db` liest sie aus der `.env`.

**Nur lokal.** Diese Zugangsdaten gelten nie für die Cloud oder Produktion. Deshalb **niemals** `supabase db push --include-seed` – Admins in der Cloud entstehen später nur über eine Edge Function (E52–E54, V18 in `docs/datenbank/`).
