[← Vorheriger Branch](015_2026-11-25_staff-roles.md) · [📓 Index](000_index.md) · [Nächster Branch →](017_2026-12-10_feat-mitarbentenden-uebersicht-ma.md)

# 016 – Branch `feature/admin-dashboard`

**Erster Commit:** 2026-12-10 · **Commits:** 1 · **Status:** gemergt in `main` (PR #12, 2026-12-10)

## Ziel des Branches

Branch 015 hat Mitarbeitende und Rollen in die **Datenbank** gebracht. Offen blieb laut Doku: „Admin-Login und Routenschutz im Frontend". Genau das liefert dieser Branch – in einem einzigen, umfangreichen Commit:

- **Anmeldung** für Mitarbeitende unter `/admin/login` (Supabase Auth + `is_staff()`).
- **Router-Erweiterungen:** Weiterleitungs-Routen, Routenschutz (`requiresStaff`), leeres Layout für die Login-Seite, Seitentitel.
- **Admin-Layout** nach Figma: Seitenleiste mit Menü und Profil, Kopfzeile mit Abmelden.
- Leere Seiten **Dashboard** und **Mitarbeiterverwaltung**.
- **Aufräumen:** Der Posts-Kurs-Spike (E36) verschwindet samt Drop-Migration.

## Commits

| Nr.                                                                                  | Datum      | Beschreibung                                                               |
| ------------------------------------------------------------------------------------ | ---------- | -------------------------------------------------------------------------- |
| [001](016_2026-12-10_admin-dashboard/001_2026-12-10_admin-login-routenschutz-und-layout.md) | 2026-12-10 | Login, Routenschutz, Admin-Layout, leere Seiten; Posts-Spike entfernt      |

Der Branch zweigt vom Tagebuch-Commit `e96529a` auf `main` ab (direkt nach dem Merge von PR #11). An derselben Stelle liegt auch der Branch `feat-admin-login-dasghboard-emploee-view`, der keine eigenen Commits enthält (siehe Index). Merge in `main` über Pull Request #12 (`130af3a`) am 2026-12-10.

## Zusammenfassung

**Eine Tür zum Verwaltungsbereich.** Ohne Anmeldung landet jeder Aufruf unter `/admin/…` auf der Login-Seite. Die Anmeldung prüft nicht nur das Passwort, sondern auch, ob das Konto aktives Personal ist – sonst wird die Sitzung sofort wieder beendet.

**Der Router wächst mit.** Eine Discriminated Union (`kind: 'static' | 'dynamic' | 'redirect'`) und gemeinsame `RouteOptions` beschreiben neue Fähigkeiten typsicher. Weiterleitungen nutzen `replaceState`, damit der Zurück-Knopf funktioniert. Views navigieren über ein eigenes DOM-Event, ohne den Router zu kennen.

**Schutz im Browser ist Komfort.** Der Routenschutz verhindert, dass Unbefugte die Oberfläche sehen. Die Daten selbst schützen weiterhin die RLS-Policies aus Branch 015.

**Aufräumen mit Migration.** Der Kurs-Spike `posts` wird nicht einfach gelöscht, sondern mit einer neuen Drop-Migration entfernt – so landet jede Datenbank im selben Zustand.

---

[← Vorheriger Branch](015_2026-11-25_staff-roles.md) · [📓 Index](000_index.md) · [Nächster Branch →](017_2026-12-10_feat-mitarbentenden-uebersicht-ma.md)
