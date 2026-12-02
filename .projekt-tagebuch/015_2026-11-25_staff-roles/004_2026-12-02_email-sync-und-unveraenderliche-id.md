[← Vorheriger Commit](003_2026-12-02_staff-members-und-staff-roles-mit-rls.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [📓 Index](../000_index.md)

# feat(db): add email handling and ID immutability for staff members

- **Commit:** `42e241b`
- **Datum:** 2026-12-02
- **Autor:** Oliver Jung

## Worum geht es?

`staff_members` hat eine Spalte `email` – eine **Kopie** der E-Mail-Adresse aus `auth.users`. Kopien haben ein bekanntes Problem: Sie veralten. Dieser Commit sorgt mit drei Triggern dafür, dass die Kopie immer stimmt und dass eine Personalzeile nicht auf ein anderes Konto „umgehängt" werden kann.

```text
 .../migrations/20261202101000_staff_members.sql    | 59 ++++++++++++++++++++++
 1 file changed, 59 insertions(+)
```

## Warum überhaupt eine Kopie?

Die spätere Admin-Oberfläche soll eine Liste des Personals mit E-Mail-Adressen zeigen. Das Schema `auth` gehört aber Supabase und ist über die API **nicht lesbar** – aus gutem Grund, dort liegen Passwort-Hashes. Also braucht `staff_members` eine eigene Anzeige-Kopie. Die **Quelle der Wahrheit** bleibt `auth.users`.

## Die Änderungen im Detail

Datei: `supabase/migrations/20261202101000_staff_members.sql`

### 1. Beim Schreiben: E-Mail immer aus `auth.users` übernehmen

```sql
create or replace function public.staff_members_set_email() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    new.email := (select u.email from auth.users u where u.id = new.id);
    return new;
end;
$$;

create trigger staff_members_set_email before insert or update on public.staff_members
for each row execute function public.staff_members_set_email();
```

Ein `before`-Trigger darf die Zeile verändern, **bevor** sie gespeichert wird. Hier wird `new.email` einfach überschrieben – egal, was der Aufrufer mitgeschickt hat. Selbst wenn jemand `email: 'falsch@woanders.example'` sendet, landet die echte Adresse in der Tabelle. (Genau das prüft später Testfall 15.)

Deshalb schreiben Seed und Test-Fixtures auch einfach `email: ''` – der Wert ist ohnehin egal, er wird ersetzt. Die Spalte ist trotzdem `not null`: Nach dem Trigger steht dort immer ein echter Wert.

`security definer` ist nötig, weil der aufrufende Admin selbst keine Leserechte auf `auth.users` hat.

### 2. Bei Änderung in `auth.users`: Kopie nachziehen

```sql
create or replace function public.sync_staff_member_email() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    update public.staff_members set email = new.email where id = new.id;
    return null;
end;
$$;

create trigger sync_staff_member_email after update of email on auth.users
for each row when (old.email is distinct from new.email)
execute function public.sync_staff_member_email();
```

Dieser Trigger sitzt auf der **fremden** Tabelle `auth.users`. Ändert eine Mitarbeiterin ihre E-Mail-Adresse, wird die Kopie automatisch aktualisiert.

Drei Details:

- **`after update of email`** – der Trigger feuert nur, wenn die Spalte `email` im `update` vorkommt, nicht bei jedem Login (der `last_sign_in_at` ändert).
- **`when (old.email is distinct from new.email)`** – und nur, wenn sich der Wert wirklich ändert. `is distinct from` behandelt im Gegensatz zu `<>` auch `null` korrekt.
- **`return null`** – bei `after`-Triggern wird der Rückgabewert ignoriert; `null` ist die übliche Konvention.

Das `update` auf `staff_members` löst übrigens wiederum Trigger 1 aus – der liest die Adresse erneut aus `auth.users` und kommt zum selben Ergebnis. Doppelt, aber harmlos.

### 3. Die `id` ist unveränderlich

```sql
create or replace function public.staff_members_keep_id() returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if new.id <> old.id then
        raise exception 'Die id eines Personalmitglieds ist unveraenderlich' using errcode = '22023';
    end if;
    return new;
end;
$$;

create trigger staff_members_keep_id before update of id on public.staff_members
for each row execute function public.staff_members_keep_id();
```

Warum ist das wichtig? Stell dir vor, ein Admin ändert die `id` einer Personalzeile auf die ID eines Gast-Kontos. Dann hätte dieses Gast-Konto plötzlich Personalrechte – inklusive Rolle und Aktivstatus der ursprünglichen Person. Der Trigger verhindert das. Wer Personal einem anderen Konto zuordnen will, muss die Zeile löschen und neu anlegen – ein bewusster, nachvollziehbarer Vorgang.

Diese Funktion braucht **kein** `security definer`, sie liest keine Tabelle.

Der Fehlercode `22023` (`invalid_parameter_value`) ist ein Standard-SQLSTATE und signalisiert dem Client „ungültiger Wert".

### 4. Interne Funktionen absichern

```sql
-- Internal trigger functions, never callable through the API.
revoke all on function public.staff_members_set_email() from public, anon, authenticated;
revoke all on function public.sync_staff_member_email() from public, anon, authenticated;
revoke all on function public.staff_members_keep_id() from public, anon, authenticated;
```

Jede Funktion im Schema `public` ist über PostgREST potenziell als `rpc(...)` aufrufbar. Trigger-Funktionen haben dort nichts zu suchen – deshalb werden die Rechte ausdrücklich entzogen. Der Trigger selbst funktioniert weiterhin, denn Postgres prüft beim Auslösen eines Triggers kein `EXECUTE`-Recht.

## Was wurde erreicht?

- Die E-Mail in `staff_members` kann nicht mehr von der echten Adresse abweichen – weder durch falsche Eingaben noch durch spätere Änderungen in `auth.users`.
- Eine Personalzeile bleibt fest an „ihr" Konto gebunden.

Die unveränderliche `id` als eigener Trigger ist übrigens eine weitere **Abweichung vom ursprünglichen Plan**, die im Abschluss-Commit dokumentiert wird.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [Nächster Commit →](005_2026-12-02_schutz-des-letzten-admins.md)
