[← Vorheriger Commit](002_2026-12-02_abnahme-erwartet-drei-seed-bilder.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [📓 Index](../000_index.md)

# feat(db): staff_members und staff_roles mit is_staff/is_admin und rls (E52, E53)

- **Commit:** `2444841`
- **Datum:** 2026-12-02
- **Autor:** Oliver Jung

## Worum geht es?

Jetzt wird der Plan aus [Commit 001](001_2026-11-25_mitarbeitende-und-rollen-planen.md) Wirklichkeit. Eine neue Migration legt die beiden Tabellen für Personal und Rollen an, baut die drei Prüffunktionen und schützt alles mit Row Level Security (RLS).

```text
 .../migrations/20261202101000_staff_members.sql    | 150 +++++++++++++++++++++
 1 file changed, 150 insertions(+)
```

Die Migration wächst in den nächsten drei Commits weiter (E-Mail-Trigger, Admin-Schutz, `rls_audit()`). Dieser erste Teil enthält das Fundament – und zwar in einer Reihenfolge, die der Kopfkommentar festhält:

```sql
-- Order matters: functions need the tables, policies need the functions.
```

## Die Änderungen im Detail

Datei: `supabase/migrations/20261202101000_staff_members.sql` (neu)

### 1. `staff_roles` – eine Nachschlagetabelle statt Enum

```sql
create table public.staff_roles (
    code text primary key,
    label text not null check (char_length(label) > 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create trigger staff_roles_set_updated_at before update on public.staff_roles
for each row execute function public.set_updated_at();

-- Master data every environment needs, therefore here and not in seed.sql.
insert into public.staff_roles (code, label)
values
    ('admin', 'Administration'),
    ('staff', 'Mitarbeiter:in');
```

Drei Dinge sind hier lehrreich:

- **Text als Primärschlüssel.** `code` ist zugleich der Schlüssel und der Wert, auf den später geprüft wird (`role = 'admin'`). Eine künstliche UUID würde nur einen zusätzlichen Join erzwingen.
- **Wiederverwendung von `set_updated_at()`.** Die Triggerfunktion existiert seit der Grundlagen-Migration und hält `updated_at` aktuell (Konvention E8). Jede neue Tabelle hängt sich einfach daran.
- **Daten in einer Migration.** Normalerweise gehören Beispieldaten in `seed.sql`. Die beiden Rollen sind aber **Stammdaten**, ohne die das Schema nicht funktioniert – sie müssen auch in der Cloud existieren. `seed.sql` läuft dort nie. Deshalb stehen sie in der Migration.

### 2. `staff_members` – die Zeile _ist_ die Mitarbeiterin

```sql
create table public.staff_members (
    -- Staff never exists without an account. Deleting the account removes the staff rights.
    id uuid primary key references auth.users (id) on delete cascade,
    -- Restrict: a role still in use cannot disappear.
    role text not null references public.staff_roles (code) on update cascade on delete restrict,
    first_name text not null,
    last_name text not null,
    -- Display copy for the admin UI, which cannot read auth.users. Source of truth is auth.users.
    email text not null,
    -- Normal way to revoke access; deleting is the exception (E22).
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
```

Die Fremdschlüssel erzählen die Fachregeln:

| Spalte      | Regel                                         | Bedeutung                                                                                       |
| ----------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `id`        | `references auth.users ... on delete cascade` | Personal gibt es nie ohne Konto. Wird das Konto gelöscht, verschwinden auch die Personalrechte. |
| `role`      | `on delete restrict`                          | Eine Rolle, die noch jemand hat, kann nicht gelöscht werden.                                    |
| `role`      | `on update cascade`                           | Wird ein Rollen-Code umbenannt, ziehen alle Mitarbeitenden mit.                                 |
| `is_active` | `default true`                                | Zugang entzieht man durch **Deaktivieren**, nicht durch Löschen – die Historie bleibt.          |

Dass `id` gleichzeitig Primärschlüssel und Fremdschlüssel auf `auth.users` ist, erzwingt eine **1:1-Beziehung**: Ein Konto kann höchstens eine Personalzeile haben.

Direkt danach wird RLS eingeschaltet – noch **ohne** Policies:

```sql
-- RLS on without policies: deny by default until the policies follow (E13).
alter table public.staff_roles enable row level security;
alter table public.staff_members enable row level security;
```

Ohne Policy sieht niemand (außer dem Service-Role-Key) eine Zeile. Sicherer kann ein Zwischenstand nicht sein.

### 3. Drei Prüffunktionen

#### `current_staff_member_id()` – Konto → aktives Personal

```sql
create or replace function public.current_staff_member_id() returns uuid
language sql
stable
security definer
set search_path = ''
as $$
select s.id from public.staff_members s where s.id = auth.uid() and s.is_active;
$$;
```

Das ist das Gegenstück zu `current_customer_id()` aus E13: die **einzige** Stelle, an der aus `auth.uid()` (der ID des angemeldeten Kontos) ein Personalmitglied wird. Ist das Konto kein aktives Personal, kommt `null` zurück.

**Warum `security definer`?** Eine Funktion mit `security definer` läuft mit den Rechten ihres _Eigentümers_, nicht mit denen des Aufrufers. Das ist hier nötig, weil sonst eine Endlosschleife entsteht:

```text
SELECT auf staff_members
  → Policy ruft current_staff_member_id() auf
    → Funktion liest staff_members (mit Rechten des Aufrufers)
      → Policy ruft current_staff_member_id() auf
        → ... (unendliche Rekursion)
```

Mit `security definer` liest die Funktion `staff_members` ohne RLS, die Kette bricht ab. Damit das nicht zur Sicherheitslücke wird, steht immer `set search_path = ''` dabei – alle Tabellen werden voll qualifiziert (`public.staff_members`), ein Angreifer kann keine gleichnamige Tabelle unterschieben.

#### `is_staff()` – endlich nicht mehr `false`

Bisher stand in der Grundlagen-Migration:

```sql
-- 20260902101000_foundation.sql (alt)
create or replace function public.is_staff() returns boolean language sql stable
set search_path = ''
as $$
select false;
$$;
```

Jetzt wird die Funktion per `create or replace` überschrieben:

```sql
create or replace function public.is_staff() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
select public.current_staff_member_id() is not null;
$$;
```

Das ist der Moment, auf den E13 seit September hinarbeitet: **Rund 25 bestehende Policies** im Schema prüfen Personalrechte ausschließlich über `is_staff()`. Durch das Ändern dieser _einen_ Funktion gelten sie alle sofort für das neue Personal – ohne dass eine einzige Policy angefasst wird.

#### `is_admin()` – aktiv und Rolle `admin`

```sql
create or replace function public.is_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
select exists (
    select 1 from public.staff_members s
    where s.id = public.current_staff_member_id() and s.role = 'admin'
);
$$;
```

Eine kleine, aber bewusste **Abweichung vom Plan**: `is_admin()` vergleicht nicht direkt mit `auth.uid()`, sondern über `current_staff_member_id()`. Damit ist „aktiv" automatisch mitgeprüft, und die Zuordnung Konto → Personal bleibt an genau einer Stelle. (Die Doku wird im [letzten Commit](012_2026-12-02_doku-phase-11-umgesetzt.md) entsprechend nachgetragen.)

#### Ausführungsrechte

```sql
revoke all on function public.current_staff_member_id() from public;
revoke all on function public.is_staff() from public;
revoke all on function public.is_admin() from public;
grant execute on function public.current_staff_member_id() to anon, authenticated, service_role;
grant execute on function public.is_staff() to anon, authenticated, service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;
```

Policies werden mit den Rechten des Aufrufers ausgewertet – also muss auch der anonyme Besucher die Funktionen ausführen dürfen. Gefährlich ist das nicht: Für `anon` ist `auth.uid()` `null`, beide Prüfungen liefern `false`. Dasselbe gilt für `service_role`: Der Service-Role-Key ist **kein** Personal (E38).

### 4. Die Policies

```sql
-- Staff needs the role labels for display; only admins maintain roles.
create policy staff_roles_select_staff on public.staff_roles
for select using ((select public.is_staff()));

create policy staff_roles_write_admin on public.staff_roles
for all using ((select public.is_admin())) with check ((select public.is_admin()));

-- Own row for every active staff member, all rows for admins.
create policy staff_members_select_own_or_admin on public.staff_members
for select using (id = (select public.current_staff_member_id()) or (select public.is_admin()));

-- Writing is staff management, therefore admin only - also for the own row (no self-promotion).
create policy staff_members_insert_admin on public.staff_members
for insert with check ((select public.is_admin()));

create policy staff_members_update_admin on public.staff_members
for update using ((select public.is_admin())) with check ((select public.is_admin()));

create policy staff_members_delete_admin on public.staff_members
for delete using ((select public.is_admin()));
```

Übersicht:

| Wer             | `staff_roles`       | `staff_members` lesen | `staff_members` schreiben |
| --------------- | ------------------- | --------------------- | ------------------------- |
| anonym / Gast   | nichts              | nichts                | nichts                    |
| `staff` (aktiv) | lesen               | nur eigene Zeile      | nichts                    |
| `admin` (aktiv) | lesen und schreiben | alle Zeilen           | alles                     |

**Performance-Trick `(select …)`:** Steht ein Funktionsaufruf direkt in der Policy, wertet Postgres ihn unter Umständen **für jede Zeile** neu aus. In Klammern mit `select` wird daraus eine Unterabfrage, die der Planer einmal pro Abfrage berechnet und zwischenspeichert. Das empfiehlt auch die Supabase-Dokumentation für RLS.

**Kein Selbst-Befördern:** Die Update-Policy gilt auch für die eigene Zeile. Ein `staff`-Mitglied kann sich also nicht per `update staff_members set role = 'admin' where id = <eigene id>` hochstufen – die Policy lässt nur Admins schreiben.

## Was wurde erreicht?

Die Datenbank kennt jetzt Personal und Rollen. Alle bestehenden Personal-Policies werden mit einem Schlag „scharf", weil `is_staff()` nicht mehr fest `false` liefert. Die neuen Tabellen sind ab der ersten Zeile per RLS geschützt.

Noch fehlen: die E-Mail-Kopie, der Schutz gegen das Aussperren des letzten Admins und die Anpassung von `rls_audit()` – das folgt in den nächsten drei Commits.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [Nächster Commit →](004_2026-12-02_email-sync-und-unveraenderliche-id.md)
