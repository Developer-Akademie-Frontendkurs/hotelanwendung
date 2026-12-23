[← Vorheriger Commit](../018_2026-12-16_staff-create/005_2026-12-16_doku-personal-anlegen-e55-phase-12.md) · [↑ Branch-Übersicht](../019_2026-12-16_staff-edit.md) · [📓 Index](../000_index.md)

# docs: add feature workflow to CLAUDE.md

- **Commit:** `447d719`
- **Datum:** 2026-12-16
- **Autor:** Oliver Jung

## Worum geht es?

Der erste Commit des neuen Branches enthält keinen Code, sondern eine **Arbeitsvereinbarung**. In `CLAUDE.md` – der Datei, die der KI-Assistent bei jeder Sitzung liest – wird festgeschrieben, wie ein neues Feature von Anfang bis Ende abläuft. Bisher wurde dieses Vorgehen jedes Mal neu verabredet; jetzt gilt es automatisch.

```text
 CLAUDE.md | 10 ++++++++++
 1 file changed, 10 insertions(+)
```

## Die Änderung

Datei: `CLAUDE.md`

```diff
+## Vorgehen bei neuen Features
+
+Gilt für jedes neue Feature, ohne dass es jedes Mal neu gesagt werden muss:
+
+1. **Branch:** neuen Branch von aktuellem `main` anlegen (`feature/<kurzer-englischer-name>`), außer der User nennt einen anderen Ausgangspunkt.
+2. **Planen:** mit dem Skill `mattpocock-skills:grilling` – offene Entscheidungen klären und das Ergebnis direkt als nummerierte, einzeln committbare Schritte festhalten.
+3. **Umsetzen:** genau einen logischen Schritt umsetzen, dann **anhalten**: kurz zusammenfassen, welche Dateien sich geändert haben, und auf das Review des Users warten. Erst nach Freigabe committen (Conventional Commits wie in der Historie) und pushen, dann den nächsten Schritt beginnen.
+4. **Keine Commits/Pushes ohne ausdrückliche Freigabe** – auch nicht für Kleinigkeiten oder Doku.
+5. **Abschluss:** Ist das Feature fertig und alles freigegeben, einen PR gegen `main` erstellen (`gh pr create`).
```

## Die fünf Schritte im Einzelnen

### 1. Branch von `main`

Jedes Feature bekommt einen eigenen Branch nach dem Schema `feature/<name>` – so wie `feature/staff-create` vorher und `feature/staff-edit` jetzt. Ausgangspunkt ist der **aktuelle** `main`, damit der Branch alle bisherigen Änderungen enthält und später ohne Konflikte zurückfließt.

### 2. Planen per „Grilling"

Bevor Code entsteht, werden offene Fragen in einer Frage-Antwort-Runde geklärt (die Runden 12 und 13 im Entscheidungsprotokoll sind so entstanden). Neu ist die Vorgabe, das Ergebnis **direkt als nummerierte Schritte** festzuhalten, die sich **einzeln committen** lassen. Der Plan ist damit gleichzeitig die Commit-Liste.

### 3. Ein Schritt – dann anhalten

Das ist der Kern der Vereinbarung: Nach jedem logischen Schritt hält der Assistent an, fasst zusammen und wartet auf ein **Review**. Erst danach wird committet. Vorteile:

- Jeder Commit ist klein genug, um ihn wirklich durchzulesen.
- Fehler fallen auf, bevor der nächste Schritt darauf aufbaut.
- Die Historie erzählt eine nachvollziehbare Geschichte – genau das, wovon dieses Tagebuch lebt.

### 4. Nichts ohne Freigabe

Ausdrücklich auch nicht „nur schnell" bei Kleinigkeiten oder Doku. Eine klare Regel ohne Ausnahmen ist leichter einzuhalten als eine mit Ermessensspielraum.

### 5. Pull Request am Ende

Erst wenn alle Schritte freigegeben sind, wird ein PR gegen `main` erstellt – wie bei allen bisherigen Branches.

## Was wurde erreicht?

Der Ablauf, der sich in den letzten Branches bewährt hat, ist jetzt verbindlich festgehalten. Der Branch `feature/staff-edit` ist das erste Feature, das von Anfang an danach entsteht – die folgenden Commits sind die einzeln freigegebenen Schritte aus dem Plan.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../019_2026-12-16_staff-edit.md) · [Nächster Commit →](002_2026-12-23_regeln-zum-bearbeiten.md)
