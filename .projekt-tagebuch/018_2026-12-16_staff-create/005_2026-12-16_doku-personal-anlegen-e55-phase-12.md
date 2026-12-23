[← Vorheriger Commit](004_2026-12-16_dialog-zum-anlegen.md) · [↑ Branch-Übersicht](../018_2026-12-16_staff-create.md) · [📓 Index](../000_index.md)

# docs: document staff creation (E55, phase 12)

- **Commit:** `003c8c8`
- **Datum:** 2026-12-16
- **Autor:** Oliver Jung

## Worum geht es?

Der Code ist fertig – jetzt zieht die Dokumentation nach. Wie schon in Branch 015 gilt: **Entscheidungen werden mit Begründung festgehalten**, damit man auch in einem Jahr noch weiß, *warum* etwas so gebaut ist – und was bewusst verworfen wurde.

```text
 CLAUDE.md                        |  3 +-
 GLOSSARY.md                      |  5 +++
 docs/datenbank/README.md         | 67 +++++++++++++++++++++++++++++++++++++-
 docs/datenbank/schema.md         |  2 +-
 docs/datenbank/umsetzungsplan.md | 70 +++++++++++++++++++++++++++++++++++++---
 5 files changed, 140 insertions(+), 7 deletions(-)
```

## 1. Die Grilling-Runde 13 im Entscheidungsprotokoll

Datei: `docs/datenbank/README.md`

Vor der Umsetzung wurde das Feature in einer Frage-Antwort-Runde („Grilling") durchgesprochen – 15 Fragen, jede mit einer Empfehlung. Das Protokoll hält sie als Tabelle fest. Ein Auszug:

```markdown
| #   | Frage                              | Entscheidung                                                                                         |
| --- | ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Q1  | Wo wird angelegt?                  | Edge Function `create-staff-member`, prüft selbst `is_admin()`, Rollback des Kontos bei Fehler (E55) |
| Q2  | Wie bekommt die Person Zugang?     | Startpasswort, das der Admin vergibt und persönlich weitergibt. Keine Einladung per E-Mail           |
| Q4  | E-Mail schon vergeben?             | Immer ablehnen (`email_vergeben`) – auch wenn das Konto zu einem Kunden gehört                       |
| Q9  | Passwortregeln                     | mindestens 12 Zeichen (höchstens 72 Byte, Grenze von bcrypt). Globale Supabase-Einstellung bleibt    |
| Q12 | Vorauswahl der Rolle               | `staff`, damit niemand aus Versehen Admin wird                                                       |
| Q15 | Schnitt                            | Vier Schritte (Function, Service, Oberfläche, Doku), je ein Commit nach Freigabe                     |
```

Viele Details, die in den vorherigen Commits auffielen (Vorauswahl `staff`, 72 Byte, kein Generator fürs Passwort), sind hier begründet.

### Entscheidung E55

Die eigentliche Entscheidung ist in fünf Punkten beschrieben – Function, Rechteprüfung, Antwortcodes, gemeinsamer Code in `_shared/` und der **erste Admin der Cloud** (der muss einmalig über das Supabase-Dashboard entstehen, weil die Function ja schon einen Admin voraussetzt – ein klassisches Henne-Ei-Problem).

Besonders wertvoll für Lernende sind die Abschnitte **Begründung** und **Verworfen**:

```markdown
**Begründung:** Ein Konto in `auth.users` anzulegen geht nur mit dem Service-Role-Key, und der gehört
nie in den Browser (E35). Eine SQL-Funktion, die direkt in `auth.users` schreibt, umginge Supabase
Auth (Passwort-Hashing, Bestätigung). [...] Das Startpasswort ist einfacher als eine Einladung (kein
SMTP, keine Seite zum Passwort-Setzen, lokal sofort testbar). Der Preis: Der Admin kennt das Passwort,
bis die Person es ändert.

**Verworfen:** Einladung per E-Mail (`inviteUserByEmail`) – vorerst, siehe Folgeaufgaben. Ein
bestehendes Konto zur Mitarbeiter:in machen (Q4) – ein Admin könnte so fremde Konten übernehmen.
`verify_jwt = true` – lehnt mit den neuen Keys jeden Aufruf ab.
```

Jede Entscheidung hat einen **Preis** – und der wird offen benannt. Bemerkenswert ist auch der Grund gegen Q4: Würde die Function ein bestehendes Kundenkonto einfach zur Mitarbeiterin „befördern", könnte ein Admin fremde Konten übernehmen.

## 2. Phase 12 im Umsetzungsplan

Datei: `docs/datenbank/umsetzungsplan.md`

Die neue Phase beschreibt Ziel, Commits, Testfälle und Ergebnis:

```markdown
**Ergebnis 2026-12-16:** `test:db` 187 Tests grün, `pnpm test` 272, `build` und `lint` fehlerfrei.
```

Und – mindestens so wichtig – die **Abweichungen vom Plan**:

```markdown
- `verify_jwt = false` war im Grilling nicht geplant – erst bei der Umsetzung fiel auf, dass das
  Gateway die neuen `sb_…`-Keys nicht versteht (E55, Punkt 2).
- Fall 21 aus Phase 11 war zeitabhängig: [...] Die Regel hielt, nur der Test erwartete den
  Trigger-Fehler.
- Läuft die lokale Instanz schon seit der Zeit vor `supabase/functions/`, antwortet das Gateway mit
  `503 name resolution failed`. Abhilfe: `pnpm db:stop && pnpm db:start`.
```

Kein Plan überlebt die Umsetzung unverändert. Abweichungen ehrlich festzuhalten, spart späteren Entwickler:innen viel Sucherei – etwa beim rätselhaften `503`.

Die Cloud-Checkliste bekommt einen neuen Punkt:

```diff
+6. Edge Functions einzeln übertragen: `pnpm supabase functions deploy create-staff-member` (übernimmt
+   `verify_jwt = false` aus `config.toml`). `db push` überträgt sie **nicht**
```

Und in der Liste „Später, ausdrücklich nicht jetzt" wird der erledigte Punkt durchgestrichen, während die **Folgeaufgaben** neu auftauchen:

```diff
-| Admin-Login, `/admin*`-Schutz, Benutzerverwaltung + Edge Function (`auth.admin.*`) | ... |
+| ~~Admin-Login, `/admin*`-Schutz, Benutzerverwaltung + Edge Function (`auth.admin.*`)~~ → PR #12, #13, **Phase 12** | | E35, E52–E55 |
+| Mitarbeitende bearbeiten und deaktivieren | `update` auf `staff_members` (RLS erlaubt es Admins schon), Trigger E54 greift | E52, E54 |
+| Passwortwechsel beim ersten Login erzwingen, „Passwort ändern“ | Markierung am Konto, eigene Seite, Prüfung im Router | E55 |
+| Einladung per E-Mail statt Startpasswort | `inviteUserByEmail`, SMTP in der Cloud, Seite zum Passwort-Setzen | E55 |
```

Der Punkt „Mitarbeitende bearbeiten und deaktivieren" ist genau das, was Branch 019 als Nächstes angeht.

## 3. Glossar und CLAUDE.md

Datei: `GLOSSARY.md`

```diff
+**Startpasswort**:
+Das Passwort, das ein Admin beim Anlegen einer Mitarbeiter:in vergibt und ihr persönlich weitergibt.
+Mindestens 12 Zeichen.
+_Vermeiden_: Einmalpasswort, Initialpasswort, Einladung (das wäre der Weg per E-Mail)
```

Ein neuer Fachbegriff bekommt sofort einen Glossareintrag – inklusive der Wörter, die man **nicht** verwenden soll. „Einmalpasswort" etwa wäre falsch, weil das Passwort nicht automatisch verfällt.

`schema.md` verweist jetzt auf E1–**E55**, und `CLAUDE.md` beschreibt den Dialog (`staffForm.template.ts` + `createStaffMemberDialog.ts`) sowie `openModal()` mit `className` und `close()`.

## Was wurde erreicht?

Phase 12 ist abgeschlossen und nachvollziehbar dokumentiert: was entschieden wurde, warum, was verworfen wurde, wie getestet wurde und wo die Umsetzung vom Plan abwich. Die nächsten Schritte stehen schon in der Liste.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../018_2026-12-16_staff-create.md) · [Nächster Commit →](../019_2026-12-16_staff-edit/001_2026-12-16_feature-vorgehen-in-claude-md.md)
