-- staff_roles + staff_members: staff accounts and their role (E52-E54, phase 11).
--
-- Order matters: functions need the tables, policies need the functions.
-- Guests stay in `customers` (E4). Both tables are independent: one auth account
-- can be a customer, a staff member or both.

-- ---------------------------------------------------------------------------
-- staff_roles - lookup table instead of an enum (E52)
-- ---------------------------------------------------------------------------
--
-- A new role is a new row, not an ALTER TYPE. Enum values are hard to remove again,
-- and department roles (reception, housekeeping ...) are announced.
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

comment on table public.staff_roles is
    'Roles of staff members (E52). New role = new row; split is_staff() into capability functions first (E53).';

-- ---------------------------------------------------------------------------
-- staff_members - the row IS the staff member, not a "profile" of it (E52)
-- ---------------------------------------------------------------------------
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

create trigger staff_members_set_updated_at before update on public.staff_members
for each row execute function public.set_updated_at();

comment on table public.staff_members is
    'Staff accounts (E52). Separate from customers (E4). Delete = no staff rights anymore, the auth account stays.';

-- RLS on without policies: deny by default until the policies follow (E13).
alter table public.staff_roles enable row level security;
alter table public.staff_members enable row level security;

-- ---------------------------------------------------------------------------
-- current_staff_member_id() - maps auth.uid() to an ACTIVE staff member (E53)
-- ---------------------------------------------------------------------------
--
-- Counterpart of current_customer_id() (E13): the only place where auth.uid() becomes
-- a staff member. Policies use this instead of auth.uid(), so rls_audit() stays clean.
-- SECURITY DEFINER because the policies on staff_members call it and it reads
-- staff_members - with invoker rights that is infinite policy recursion.
create or replace function public.current_staff_member_id() returns uuid
language sql
stable
security definer
set search_path = ''
as $$
select s.id from public.staff_members s where s.id = auth.uid() and s.is_active;
$$;

comment on function public.current_staff_member_id() is
    'E53: only place where auth.uid() becomes an active staff member. SECURITY DEFINER because of RLS recursion.';

-- ---------------------------------------------------------------------------
-- is_staff() - the seam from E13 now reads staff_members (E53)
-- ---------------------------------------------------------------------------
--
-- Active staff member, regardless of the role. "staff" deliberately means all rights
-- behind is_staff() for now; before a third role, split into capability functions.
-- Now SECURITY DEFINER (was invoker): it reads staff_members, whose policies call it.
create or replace function public.is_staff() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
select public.current_staff_member_id() is not null;
$$;

comment on function public.is_staff() is
    'E13/E53: true for an active staff member of any role. Only place for staff rights - change here, not in policies.';

-- ---------------------------------------------------------------------------
-- is_admin() - active staff member with role admin (E53)
-- ---------------------------------------------------------------------------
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

comment on function public.is_admin() is
    'E53: true for an active admin. For admin-only actions such as staff management.';

-- Policies are evaluated with the caller's rights, so every API role needs EXECUTE.
-- service_role is no staff member: auth.uid() is null there, both checks return false (E38).
revoke all on function public.current_staff_member_id() from public;
revoke all on function public.is_staff() from public;
revoke all on function public.is_admin() from public;
grant execute on function public.current_staff_member_id() to anon, authenticated, service_role;
grant execute on function public.is_staff() to anon, authenticated, service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Policies (E53). `(select ...)`: evaluated once per query instead of once per row.
-- No auth.uid() here - identity comes from current_staff_member_id() (E13).
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- email follows auth.users (E52, item 4)
-- ---------------------------------------------------------------------------
--
-- The column is only a display copy. Whatever the caller sends is overwritten, so the
-- copy cannot drift from the source of truth. A missing user fails on the FK anyway.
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

-- Changing the address in auth.users updates the copy.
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

-- ---------------------------------------------------------------------------
-- id is immutable: a staff row must not be moved to another account
-- ---------------------------------------------------------------------------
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

-- Internal trigger functions, never callable through the API.
revoke all on function public.staff_members_set_email() from public, anon, authenticated;
revoke all on function public.sync_staff_member_email() from public, anon, authenticated;
revoke all on function public.staff_members_keep_id() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- guard_staff_member_admins() - there is always an active admin (E54)
-- ---------------------------------------------------------------------------
--
-- Two rules, checked when a row stops being an active admin (delete, other role,
-- deactivated):
-- 1. Self-protection: a signed-in admin cannot remove their own admin rights.
--    Without a user (seed, service_role, cascade from auth.users) only rule 2 applies.
-- 2. Invariant: afterwards at least one other active admin must exist. Also applies
--    to the cascade from auth.users, so the last admin account cannot be deleted.
-- SECURITY DEFINER so the count sees all rows regardless of the caller's RLS.
create or replace function public.guard_staff_member_admins() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not (old.role = 'admin' and old.is_active) then
        return coalesce(new, old);
    end if;

    if tg_op = 'UPDATE' and new.role = 'admin' and new.is_active then
        return new;
    end if;

    if old.id = auth.uid() then
        raise exception 'eigene_admin_rechte' using errcode = 'P0001';
    end if;

    -- Serializes all admin removals. Without it, two admins demoting each other at
    -- the same time would both see the other one and both pass the count.
    perform pg_advisory_xact_lock(hashtext('staff_members:admins'));

    if not exists (
        select 1 from public.staff_members s
        where s.role = 'admin' and s.is_active and s.id <> old.id
    ) then
        raise exception 'letzter_admin' using errcode = 'P0001';
    end if;

    return coalesce(new, old);
end;
$$;

create trigger staff_members_guard_admins before update or delete on public.staff_members
for each row execute function public.guard_staff_member_admins();

revoke all on function public.guard_staff_member_admins() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- rls_audit() - full copy of 20260902121000_rls_audit.sql with two changes:
-- check 3 names current_staff_member_id(), check 5 knows the new trigger functions.
-- ---------------------------------------------------------------------------
create or replace function public.rls_audit()
returns table (schwere text, objekt text, befund text)
language sql
stable
security definer
set search_path = ''
as $$

-- 1. Tabelle ohne RLS. Deny by default gilt nur, wenn RLS ueberhaupt an ist (E13).
select 'fehler'::text, c.relname::text, 'Tabelle ohne ENABLE ROW LEVEL SECURITY'::text
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity

union all

-- 2. RLS an, aber keine einzige Policy: die Tabelle ist fuer alle Rollen unsichtbar.
-- Das kann Absicht sein, ist aber haeufiger ein Vergessen - deshalb Warnung.
select 'warnung', c.relname::text, 'RLS aktiv, aber keine einzige Policy'
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
  and not exists (select 1 from pg_catalog.pg_policy p where p.polrelid = c.oid)

union all

-- 3. Verstreutes auth.uid() (E13). Identitaet gehoert in current_customer_id() und
-- Rollen in is_staff() - sonst muss man beim naechsten Rollenmodell jede Policy
-- einzeln finden.
select 'fehler', p.polrelid::regclass::text || ' / ' || p.polname, 'Policy benutzt auth.uid() direkt statt current_customer_id()/current_staff_member_id() (E13, E53)'
from pg_catalog.pg_policy p
where pg_catalog.pg_get_expr(p.polqual, p.polrelid) like '%auth.uid()%'
   or pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) like '%auth.uid()%'

union all

-- 4. SECURITY DEFINER ohne fixiertes search_path. Eine solche Funktion laeuft mit
-- den Rechten ihres Eigentuemers und sucht ihre Tabellen dort, wo der AUFRUFER
-- hinzeigt - der klassische Weg, eine Datenbank zu uebernehmen.
select 'fehler', p.proname::text, 'SECURITY DEFINER ohne fixiertes search_path'
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
  and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')

union all

-- 5. Interne Funktionen, die der Browser aufrufen kann. availability_nights gibt
-- unmaskierte Zahlen heraus - waere sie erreichbar, waere die Zweistufigkeit aus
-- E28 mit einem einzigen Aufruf umgangen.
select 'fehler', p.proname::text, 'interne Funktion ist fuer anon ausfuehrbar'
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('availability_nights', 'reject_booking', 'find_rate_gaps', 'generate_booking_reference', 'set_updated_at',
                    'staff_members_set_email', 'sync_staff_member_email', 'staff_members_keep_id', 'guard_staff_member_admins')
  and pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')

union all

-- 6. Append-only der Historie (E12). Nicht nur fuer anon: auch der service_role
-- umgeht RLS und duerfte die Historie sonst umschreiben.
select 'fehler', 'booking_events', 'UPDATE/DELETE fuer ' || r.rolname || ' nicht entzogen (E12)'
from unnest(array['anon', 'authenticated', 'service_role']) as r(rolname)
where pg_catalog.has_table_privilege(r.rolname, 'public.booking_events', 'UPDATE')
   or pg_catalog.has_table_privilege(r.rolname, 'public.booking_events', 'DELETE')

union all

-- 7. Direktes Schreiben auf bookings (E6). Gebucht wird ueber create_booking, sonst
-- ist die Vertrauensgrenze nur eine Absprache.
select 'fehler', 'bookings / ' || p.polname, 'Schreib-Policy auf bookings - gebucht wird nur ueber create_booking (E6)'
from pg_catalog.pg_policy p
where p.polrelid = 'public.bookings'::regclass and p.polcmd in ('a', 'w', 'd', '*');

$$;

comment on function public.rls_audit() is
    'Phase 7: liefert nur Befunde. Keine Zeilen = Abnahme bestanden.';

revoke all on function public.rls_audit() from public;
revoke all on function public.rls_audit() from anon, authenticated;
grant execute on function public.rls_audit() to service_role;
