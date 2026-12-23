[← Vorheriger Commit](011_2026-12-02_typen-fuer-personal-generieren.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [📓 Index](../000_index.md)

# feat(docs): update implementation plan and database schema for staff members and roles (Phase 11 completed)

- **Commit:** `47bba46`
- **Datum:** 2026-12-02
- **Autor:** Oliver Jung

## Worum geht es?

Der Branch begann mit Dokumentation ([Commit 001](001_2026-11-25_mitarbeitende-und-rollen-planen.md)) – und er endet mit Dokumentation. Was dort als „geplant" markiert war, ist jetzt umgesetzt. Dieser Commit zieht die Doku nach, hakt die Abnahme-Checkliste ab und hält fest, wo die Umsetzung **vom Plan abweicht**.

```text
 CLAUDE.md                        |  1 +
 docs/datenbank/README.md         | 21 ++++++++++++++------
 docs/datenbank/schema.md         | 24 +++++++++++------------
 docs/datenbank/umsetzungsplan.md | 42 ++++++++++++++++++++++++++++------------
 4 files changed, 57 insertions(+), 31 deletions(-)
```

## Die Änderungen im Detail

### 1. `schema.md`: „geplant" entfernen

Datei: `docs/datenbank/schema.md`

Das normative Schema beschreibt jetzt den **Ist-Zustand**. Alle Markierungen „geplant (Phase 11)" verschwinden:

```diff
 > Begründung jeder Entscheidung: [README.md](./README.md) (E1–E54).
-> **Geplant, noch nicht umgesetzt:** Mitarbeitende und Rollen (E52–E54, Phase 11). Alles dazu ist unten
-> mit „geplant (Phase 11)“ markiert.
 > Umsetzung: [umsetzungsplan.md](./umsetzungsplan.md).
```

```diff
-    AUTH_USERS ||--o| STAFF_MEMBERS : "Personal (geplant, Phase 11)"
+    AUTH_USERS ||--o| STAFF_MEMBERS : "Personal - E52"
```

Die Funktionstabelle beschreibt, was die Funktionen jetzt tatsächlich tun – inklusive `SECURITY DEFINER`:

```diff
-| `is_staff()` | einziger Ort, an dem Mitarbeitendenrechte geprüft werden. v1: `false`. **Geplant (Phase 11):** `current_staff_member_id() is not null`, `SECURITY DEFINER` | E13, E53 |
-| `is_admin()` | **geplant (Phase 11):** aktiv und `role = 'admin'`. Für Personalverwaltung und andere reine Admin-Aktionen | E53 |
+| `is_staff()` | einziger Ort, an dem Mitarbeitendenrechte geprüft werden: `current_staff_member_id() is not null` (aktiv, jede Rolle). `SECURITY DEFINER` | E13, E53 |
+| `is_admin()` | aktiv und `role = 'admin'` (über `current_staff_member_id()`). Für Personalverwaltung und andere reine Admin-Aktionen. `SECURITY DEFINER` | E53 |
```

Und der neue Trigger aus [Commit 004](004_2026-12-02_email-sync-und-unveraenderliche-id.md), der im Plan noch nicht vorkam, wird ergänzt:

```diff
-| `id` | `uuid` | PK, `REFERENCES auth.users(id) ON DELETE CASCADE`, unveränderlich |
+| `id` | `uuid` | PK, `REFERENCES auth.users(id) ON DELETE CASCADE`, unveränderlich (Trigger `staff_members_keep_id()`) |
```

### 2. `umsetzungsplan.md`: Abnahme und Abweichungen

Datei: `docs/datenbank/umsetzungsplan.md`

Die Überschrift wechselt von „geplant, nicht umgesetzt" auf „umgesetzt", und die Checkliste wird abgehakt:

```diff
-- [ ] `pnpm db:reset` läuft fehlerfrei, danach gibt es genau einen Admin
-- [ ] Admin-Zugangsdaten → `is_staff()` und `is_admin()` sind `true`
+- [x] `pnpm db:reset` läuft fehlerfrei, danach gibt es genau einen Admin
+- [x] Admin-Zugangsdaten → `is_staff()` und `is_admin()` sind `true`
 …
-- [ ] `rls_audit()` liefert keine Zeilen
+- [x] `rls_audit()` liefert keine Zeilen
```

Dazu kommt ein messbares **Ergebnis**:

```markdown
**Ergebnis 2026-12-02:** `test:db` 174 Tests grün (vorher 148), `pnpm vitest run` 241, `build` und
`lint` fehlerfrei. Die Schutzregeln sind per Mutation gegengeprüft: ohne Trigger werden die Fälle
17–21 rot, ohne Advisory-Lock (mit vergrößertem Zeitfenster) Fall 21, mit `is_staff()` = fest
`false`/`true` die Staff- bzw. Masken-Fälle in `availability.spec.ts`.
```

Besonders lehrreich ist der Satz über die **Mutationen**: Um zu prüfen, ob die Tests etwas taugen, wurde der Code absichtlich kaputt gemacht (Trigger entfernt, Lock entfernt, `is_staff()` fest verdrahtet). Jedes Mal wurden die passenden Tests rot. Erst dann weiß man, dass sie wirklich schützen. Beim Advisory Lock musste dafür das Zeitfenster künstlich vergrößert werden – Race Conditions treten sonst nur selten auf.

Und schließlich ein ehrlicher Abschnitt **„Abweichungen vom Plan (bewusst)"**:

```markdown
- `is_admin()` prüft über `current_staff_member_id()` statt direkt `auth.uid()` — eine Stelle für
  Konto → Personal, „aktiv“ mitgeprüft (Nachtrag in E53).
- Die unveränderliche `id` ist ein eigener Trigger `staff_members_keep_id()` (`before update of id`),
  ebenfalls in Prüfung 5 von `rls_audit()`.
- `rls_audit()` liefert für eine Tabelle mit RLS, aber ohne Policy eine Warnung. Teilschritte 1a–1c
  wurden deshalb erst gemeinsam committet.
- Die Tests räumen über `onTestFinished` auf statt `try/finally` (ESLint `no-unsafe-finally`: ein
  Fehler beim Aufräumen hätte den Testfehler verdeckt). Die neuen Aufräumfunktionen werfen.
- Nebenbei behoben: `rls-abnahme.spec.ts` erwartete seit dem Zimmerslider-Seed 2 statt 3 Bilder.
```

Kein Plan überlebt die Umsetzung unverändert. Entscheidend ist, dass die Abweichungen **dokumentiert** werden, damit der Plan nicht stillschweigend falsch wird. Jeder Punkt verweist auf einen Commit dieses Branches – vom [Seed-Bilder-Fix](002_2026-12-02_abnahme-erwartet-drei-seed-bilder.md) bis zu [`onTestFinished`](009_2026-12-02_tests-fuer-mitarbeitende-und-rollen.md).

### 3. `README.md`: Nachträge im Entscheidungsprotokoll

Datei: `docs/datenbank/README.md`

Das Entscheidungsprotokoll wird – wie im Projekt üblich – nicht umgeschrieben, sondern um **datierte Nachträge** ergänzt. E53 bekommt die Begründung für die Abweichung:

```diff
+**Umsetzung (2026-12-02):** `is_admin()` prüft nicht `auth.uid()` direkt, sondern über
+`current_staff_member_id()`. So bleibt die Zuordnung Konto → Personal an genau einer Stelle, und
+„aktiv“ ist mitgeprüft. Folge, bewusst so: Wer deaktiviert ist, sieht auch die eigene Zeile nicht mehr.
```

Die letzte Zeile ist bemerkenswert: Sie benennt eine **Nebenwirkung** der Entscheidung und erklärt sie für gewollt. Ein deaktiviertes Personalmitglied sieht über die Policy „eigene Zeile" nichts mehr, weil `current_staff_member_id()` für Inaktive `null` liefert.

E38 („Staff-Zweig ist toter Code") bekommt den Nachtrag, dass dieser Zweig jetzt erreichbar und getestet ist – inklusive der ehrlichen Angabe, was **noch** ungetestet bleibt:

```diff
+> **Nachtrag 2026-12-02 (Phase 11 umgesetzt):** Der Staff-Zweig ist jetzt erreichbar und getestet:
+> `availability.spec.ts`, Block „Fall 4 aus Sicht des Personals“ — Seed-Admin sieht `kein_preis` und
+> `rooms_free`, anon und angemeldeter Gast weiterhin `nicht_buchbar` ohne Zahlen. Noch ungetestet:
+> der feine Ablehnungscode von `create_booking()`, wenn Personal bucht (bucht heute niemand).
```

Und das Änderungsprotokoll am Ende bekommt eine neue Zeile für den 2026-12-02.

### 4. `CLAUDE.md`: Kontext für den KI-Assistenten

Datei: `CLAUDE.md`

```diff
 - `/admin*`-Routen nutzen `AdminLayout` statt `MainLayout`. Aktuell existiert kein Auth-Schutz für diese Routen – der Login-Link im Footer führt lediglich zu `/admin`.
+- In der Datenbank gibt es Mitarbeitende und Rollen bereits (Phase 11, E52–E54): `staff_members` + `staff_roles`, `is_staff()` (aktiv, jede Rolle), `is_admin()` und `current_staff_member_id()`. Ein Trigger verhindert, dass der letzte aktive Admin verschwindet oder ein Admin sich selbst die Rechte entzieht. Nach `pnpm db:reset` existiert ein lokaler Admin (Zugangsdaten in `README.md`/`.env.example`, **nur lokal**, nie `db push --include-seed`). Login und Routenschutz im Frontend fehlen noch. Personal wird später über eine Edge Function mit `auth.admin.*` angelegt, die vorher `is_admin()` prüft – der Service-Role-Key kommt nie ins Frontend.
```

`CLAUDE.md` ist die Projektbeschreibung für den KI-Coding-Assistenten. Ein Satz dort sorgt dafür, dass künftige Sitzungen wissen: Die Datenbank kennt Rollen schon, aber Frontend-Login und Routenschutz fehlen noch – und der Service-Role-Key ist dafür **nicht** der richtige Weg.

## Was wurde erreicht?

Doku und Code stimmen wieder überein. Wer das Projekt neu kennenlernt, findet in `schema.md` den tatsächlichen Stand, im Umsetzungsplan das Ergebnis samt Abweichungen und im Entscheidungsprotokoll die Begründungen. Phase 11 ist damit abgeschlossen.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [Nächster Commit →](../016_2026-12-10_admin-dashboard/001_2026-12-10_admin-login-routenschutz-und-layout.md)
