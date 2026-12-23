[← Vorheriger Branch](016_2026-12-10_admin-dashboard.md) · [📓 Index](000_index.md) · [Nächster Branch →](018_2026-12-16_staff-create.md)

# 017 – Branch `feat-mitarbentenden-uebersicht.ma`

**Erster Commit:** 2026-12-10 · **Commits:** 2 · **Status:** gemergt in `main` (PR #13, 2026-12-16)

## Ziel des Branches

Die Seite **Mitarbeiterverwaltung** bekommt Inhalt: eine Tabelle aller Mitarbeitenden. Weil diese Seite Personaldaten zeigt, ist sie nur für **Admins** – der Router lernt dafür eine zweite Schutzstufe (`requiresAdmin`), und der Menüpunkt bleibt für alle anderen unsichtbar.

Ein zweiter, kleiner Commit korrigiert die Position des Admin-Layouts auf sehr breiten Bildschirmen.

## Commits

| Nr.                                                                                        | Datum      | Beschreibung                                                                         |
| ------------------------------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------ |
| [001](017_2026-12-10_feat-mitarbentenden-uebersicht-ma/001_2026-12-10_mitarbeitende-auflisten.md)            | 2026-12-10 | Tabelle aller Mitarbeitenden, `requiresAdmin`, Lade-/Fehler-/Leer-Zustände, Tests    |
| [002](017_2026-12-10_feat-mitarbentenden-uebersicht-ma/002_2026-12-16_admin-layout-zentrierung-entfernen.md) | 2026-12-16 | Admin-Layout nicht mehr zentrieren (`mx-auto` entfernt)                              |

Der Branch baut auf `feature/admin-dashboard` (Branch 016) auf und wurde nach dessen Merge über Pull Request #13 (`eeb70ad`) am 2026-12-16 in `main` übernommen. Keine weiteren Merge-Commits.

## Zusammenfassung

**Zwei Schutzstufen.** Nicht angemeldet → Login-Seite; angemeldet, aber kein Admin → Dashboard. Die Prüfung im Router ist dafür auf eine Funktion umgebaut, die die eigentliche Prüffunktion als Parameter bekommt.

**Saubere Schichten.** Der Service lädt die Daten (inklusive Rollenbezeichnung per Embedded Select) und übersetzt snake_case nach camelCase. `staffList.ts` sortiert mit deutscher Sortierreihenfolge und formatiert das Datum – getestet mit Vitest. Das Template erzeugt nur noch Markup, jeder Datenbankwert läuft durch `escapeHtml()`.

**Robuste Oberfläche.** Laden, Fehler (mit „Erneut versuchen" per Event Delegation) und leere Liste sind eigene Zustände. Admin-Menüpunkte starten versteckt und erscheinen erst nach bestätigtem `is_admin()` – ohne Aufblitzen.

---

[← Vorheriger Branch](016_2026-12-10_admin-dashboard.md) · [📓 Index](000_index.md) · [Nächster Branch →](018_2026-12-16_staff-create.md)
