[← Vorheriger Commit](004_2026-12-02_email-sync-und-unveraenderliche-id.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [📓 Index](../000_index.md)

# feat(db): implement guard for active admin roles in staff_members

- **Commit:** `644cc32`
- **Datum:** 2026-12-02
- **Autor:** Oliver Jung

## Worum geht es?

Entscheidung E54 lautet: **Es gibt immer mindestens einen aktiven Admin, und niemand entzieht sich selbst die Admin-Rechte.** Ohne diese Regel könnte sich das Hotel aus seiner eigenen Verwaltung aussperren – und nur noch mit direktem Datenbankzugriff wieder hineinkommen. Dieser Commit setzt die Regel als Trigger um.

```text
 .../migrations/20261202101000_staff_members.sql    | 49 ++++++++++++++++++++++
 1 file changed, 49 insertions(+)
```

## Warum ein Trigger und kein `CHECK`?

Ein `CHECK`-Constraint sieht immer nur **eine Zeile**. Die Frage „gibt es danach noch einen _anderen_ aktiven Admin?" betrifft aber alle Zeilen der Tabelle. Dafür braucht es Code, der vor dem Ändern nachzählt – also einen Trigger.

## Die Triggerfunktion Schritt für Schritt

Datei: `supabase/migrations/20261202101000_staff_members.sql`

```sql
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
```

### Schritt 1: Betrifft die Änderung überhaupt einen Admin?

```sql
if not (old.role = 'admin' and old.is_active) then
    return coalesce(new, old);
end if;
```

`old` ist die Zeile **vor** der Änderung. War sie kein aktiver Admin, gibt es nichts zu schützen – die Änderung darf durch.

`coalesce(new, old)` ist ein kleiner Trick: Bei `UPDATE` ist `new` gefüllt, bei `DELETE` ist `new` `null`. Ein `before`-Trigger muss bei `DELETE` eine Nicht-`null`-Zeile (üblich: `old`) zurückgeben, sonst wird das Löschen still abgebrochen. `coalesce` liefert in beiden Fällen den richtigen Wert.

### Schritt 2: Bleibt er Admin?

```sql
if tg_op = 'UPDATE' and new.role = 'admin' and new.is_active then
    return new;
end if;
```

Ändert ein `UPDATE` nur den Nachnamen eines Admins, bleibt er aktiver Admin – kein Problem. `tg_op` ist eine automatische Variable in Trigger-Funktionen und enthält `'INSERT'`, `'UPDATE'` oder `'DELETE'`.

Ab hier ist klar: Die Zeile **hört auf, ein aktiver Admin zu sein** (gelöscht, herabgestuft oder deaktiviert).

### Schritt 3: Selbstschutz

```sql
if old.id = auth.uid() then
    raise exception 'eigene_admin_rechte' using errcode = 'P0001';
end if;
```

Will ein angemeldeter Admin **sich selbst** herabstufen, deaktivieren oder löschen, wird das abgelehnt – auch wenn es noch andere Admins gibt. Das ist Unfallschutz für die spätere Oberfläche: Ein falscher Klick auf „Deaktivieren" in der eigenen Zeile hätte sonst sofort Folgen.

Ohne angemeldeten Benutzer (Seed, Service-Role-Key, Kaskade aus `auth.users`) ist `auth.uid()` `null`, und die Bedingung greift nicht.

> Hinweis: `auth.uid()` taucht hier in einer **Trigger-Funktion** auf, nicht in einer Policy. Die Regel „kein verstreutes `auth.uid()`" aus E13 gilt für Policies – dort prüft `rls_audit()` sie auch.

### Schritt 4: Die Invariante – mit Sperre

```sql
perform pg_advisory_xact_lock(hashtext('staff_members:admins'));

if not exists (
    select 1 from public.staff_members s
    where s.role = 'admin' and s.is_active and s.id <> old.id
) then
    raise exception 'letzter_admin' using errcode = 'P0001';
end if;
```

Gibt es außer dieser Zeile keinen aktiven Admin mehr, wird die Änderung mit `letzter_admin` abgelehnt.

**Warum der Advisory Lock?** Ohne Sperre entsteht eine klassische **Race Condition**:

```text
Zeit   Admin A                                Admin B
────   ─────────────────────────────────────  ─────────────────────────────────────
t1     UPDATE: B → staff                      UPDATE: A → staff
t2     Trigger zählt: „A ist noch Admin" ✓    Trigger zählt: „B ist noch Admin" ✓
t3     COMMIT                                 COMMIT
       → Ergebnis: kein Admin mehr
```

Beide Transaktionen sehen beim Zählen noch den alten Stand der jeweils anderen. `pg_advisory_xact_lock` nimmt eine Sperre auf einen frei wählbaren Schlüssel (hier der Hash des Textes `'staff_members:admins'`). Die zweite Transaktion wartet, bis die erste fertig ist, und sieht dann deren Ergebnis. Das `xact` im Namen heißt: Die Sperre wird am Ende der Transaktion automatisch freigegeben.

Dieselbe Technik schützt im Projekt schon `create_booking()` vor Doppelbuchungen (E33). Getestet wird der Fall später in Testfall 21.

### Fehlercodes

Beide Ablehnungen verwenden `errcode = 'P0001'` (`raise_exception`, der Standard für eigene Fehler in PL/pgSQL) und einen festen, maschinenlesbaren Text als Meldung: `eigene_admin_rechte` bzw. `letzter_admin`. Die spätere Oberfläche kann darauf reagieren, ohne Fehlertexte parsen zu müssen – dasselbe Muster wie bei den Ablehnungscodes von `create_booking`.

### Warum `security definer`?

Der Trigger zählt **alle** aktiven Admins. Würde er mit den Rechten des Aufrufers laufen, sähe er wegen RLS eventuell nicht alle Zeilen und käme zu einem falschen Ergebnis. Mit `security definer` sieht er die ganze Tabelle.

```sql
revoke all on function public.guard_staff_member_admins() from public, anon, authenticated;
```

Wie alle Trigger-Funktionen ist auch diese nicht über die API aufrufbar.

## Was wird damit abgedeckt?

| Wer versucht es                                                | Ergebnis                                  |
| -------------------------------------------------------------- | ----------------------------------------- |
| Admin stuft sich selbst herab / deaktiviert / löscht sich      | `eigene_admin_rechte`                     |
| Service-Role-Key entfernt den einzigen Admin                   | `letzter_admin`                           |
| Konto des letzten Admins in `auth.users` löschen (Kaskade)     | `letzter_admin`                           |
| Zwei Admins stufen sich gleichzeitig gegenseitig herab         | genau einer scheitert mit `letzter_admin` |
| Admin stuft einen _anderen_ Admin herab, es bleibt einer übrig | erlaubt                                   |

Bemerkenswert ist die dritte Zeile: Auch das Löschen über die Kaskade `on delete cascade` läuft durch den `before delete`-Trigger. Das Konto des letzten Admins lässt sich deshalb gar nicht löschen.

## Was wurde erreicht?

Die wichtigste Geschäftsregel der Personalverwaltung steht in der Datenbank selbst – nicht in einer Oberfläche, die man umgehen kann. Egal ob Browser, Service-Role-Key oder SQL-Konsole: Ohne aktiven Admin geht es nicht.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [Nächster Commit →](006_2026-12-02_rls-audit-fuer-personal-erweitern.md)
