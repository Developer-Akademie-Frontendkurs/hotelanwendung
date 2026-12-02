[← Vorheriger Commit](005_2026-12-02_schutz-des-letzten-admins.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [📓 Index](../000_index.md)

# feat(db): add rls_audit function for row-level security checks

- **Commit:** `9bb757e`
- **Datum:** 2026-12-02
- **Autor:** Oliver Jung

## Worum geht es?

Seit Phase 7 gibt es im Projekt die Funktion `rls_audit()`. Sie durchsucht den Postgres-Katalog nach typischen Sicherheitsfehlern und liefert für jeden Fund eine Zeile. **Keine Zeilen = Abnahme bestanden.** Ein Datenbanktest ruft sie bei jedem Testlauf auf.

Mit den neuen Funktionen aus den letzten Commits muss das Audit zwei Dinge dazulernen. Dieser Commit hängt deshalb eine angepasste Fassung von `rls_audit()` an die Migration an.

```text
 .../migrations/20261202101000_staff_members.sql    | 88 ++++++++++++++++++++++
 1 file changed, 88 insertions(+)
```

## Warum eine vollständige Kopie?

Eine bereits angewendete Migration darf man **nie nachträglich ändern** – andere Datenbanken (Cloud, Kolleg:innen) haben sie schon ausgeführt und würden die Änderung nie sehen. Will man eine Funktion anpassen, schreibt man sie in einer **neuen** Migration mit `create or replace function` komplett neu. Der Kopfkommentar macht klar, was sich gegenüber dem Original geändert hat:

```sql
-- rls_audit() - full copy of 20260902121000_rls_audit.sql with two changes:
-- check 3 names current_staff_member_id(), check 5 knows the new trigger functions.
```

## Die beiden Änderungen

Datei: `supabase/migrations/20261202101000_staff_members.sql`

Ein Vergleich mit dem Original `20260902121000_rls_audit.sql` zeigt genau zwei Unterschiede:

### Prüfung 3: Verstreutes `auth.uid()`

```diff
-select 'fehler', p.polrelid::regclass::text || ' / ' || p.polname, 'Policy benutzt auth.uid() direkt statt current_customer_id() (E13)'
+select 'fehler', p.polrelid::regclass::text || ' / ' || p.polname, 'Policy benutzt auth.uid() direkt statt current_customer_id()/current_staff_member_id() (E13, E53)'
 from pg_catalog.pg_policy p
 where pg_catalog.pg_get_expr(p.polqual, p.polrelid) like '%auth.uid()%'
    or pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) like '%auth.uid()%'
```

Die Prüfung selbst bleibt gleich: Sie liest den Quelltext jeder Policy (`pg_get_expr`) und schlägt Alarm, wenn darin `auth.uid()` vorkommt. Nur die Fehlermeldung nennt jetzt auch die neue, erlaubte Alternative `current_staff_member_id()`. Die Policies aus [Commit 003](003_2026-12-02_staff-members-und-staff-roles-mit-rls.md) bestehen diese Prüfung, weil sie konsequent die Funktionen verwenden.

### Prüfung 5: Interne Funktionen dürfen nicht für `anon` ausführbar sein

```diff
 where n.nspname = 'public'
-  and p.proname in ('availability_nights', 'reject_booking', 'find_rate_gaps', 'generate_booking_reference', 'set_updated_at')
+  and p.proname in ('availability_nights', 'reject_booking', 'find_rate_gaps', 'generate_booking_reference', 'set_updated_at',
+                    'staff_members_set_email', 'sync_staff_member_email', 'staff_members_keep_id', 'guard_staff_member_admins')
   and pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
```

Die Liste der internen Funktionen wächst um die vier neuen Trigger-Funktionen. `has_function_privilege('anon', …, 'EXECUTE')` prüft, ob ein anonymer Besucher sie aufrufen könnte. Weil die vorherigen Commits die Rechte mit `revoke` entzogen haben, bleibt das Ergebnis leer.

Das ist der eigentliche Wert dieses Commits: Vergisst jemand in einer künftigen Migration das `revoke`, meldet das Audit es sofort.

## Zur Erinnerung: alle sieben Prüfungen

| Nr. | Prüft                                           | Entscheidung |
| --- | ----------------------------------------------- | ------------ |
| 1   | Tabelle ohne `ENABLE ROW LEVEL SECURITY`        | E13          |
| 2   | RLS an, aber keine einzige Policy (Warnung)     | E13          |
| 3   | Policy benutzt `auth.uid()` direkt              | E13, E53     |
| 4   | `SECURITY DEFINER` ohne fixiertes `search_path` | –            |
| 5   | interne Funktion ist für `anon` ausführbar      | E28          |
| 6   | `booking_events` ist änderbar (Append-only)     | E12          |
| 7   | Schreib-Policy direkt auf `bookings`            | E6           |

Prüfung 4 ist für diesen Branch besonders wichtig: Alle neuen `security definer`-Funktionen haben `set search_path = ''` – sonst würde das Audit sie melden.

## Eine Nebenbemerkung zur Commit-Reihenfolge

Prüfung 2 liefert eine Warnung für Tabellen mit RLS, aber ohne Policy. Genau dieser Zustand bestand **innerhalb** von Commit 003 zwischen `enable row level security` und den Policies. Laut Umsetzungsplan wurden die ersten Teilschritte (Tabellen, Funktionen, Policies) deshalb gemeinsam committet – jeder Commit sollte für sich ein sauberes `pnpm db:reset` und ein leeres Audit ergeben.

## Was wurde erreicht?

Das automatische Sicherheitsaudit kennt die neuen Funktionen und überwacht sie dauerhaft. Die Migration `20261202101000_staff_members.sql` ist damit vollständig.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [Nächster Commit →](007_2026-12-02_lokaler-admin-im-seed.md)
