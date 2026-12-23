[← Vorheriger Commit](001_2026-12-10_mitarbeitende-auflisten.md) · [↑ Branch-Übersicht](../017_2026-12-10_feat-mitarbentenden-uebersicht-ma.md) · [📓 Index](../000_index.md)

# fix(admin): remove unnecessary margin from admin layout

- **Commit:** `1be265e`
- **Datum:** 2026-12-16
- **Autor:** Oliver Jung

## Worum geht es?

Eine einzige Klasse fällt weg – aber sie verändert, wo das ganze Admin-Layout auf sehr breiten Bildschirmen sitzt.

```text
 src/views/LayoutViews/AdminLayout.ts | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
```

## Die Änderung

Datei: `src/views/LayoutViews/AdminLayout.ts`

```diff
             <div class="min-h-screen bg-admin-background font-lato text-admin-ink">
-                <div class="max-w-480 min-h-screen mx-auto flex">
+                <div class="max-w-480 min-h-screen flex">
                     ${this.getSidebarHtml()}
```

## Was bewirkt `mx-auto`?

`mx-auto` setzt `margin-left: auto; margin-right: auto;`. Zusammen mit einer maximalen Breite (`max-w-480`, also 120 rem = 1920 px) **zentriert** das einen Block: Ist das Fenster breiter als 1920 px, verteilt der Browser den Rest gleichmäßig links und rechts.

Für eine Gästeseite ist das üblich. Für ein Verwaltungs-Werkzeug mit fester **Seitenleiste** wirkt es aber seltsam: Die Leiste klebt dann nicht mehr am linken Bildschirmrand, sondern „schwebt" mit Abstand in der Mitte. Ohne `mx-auto` beginnt das Layout immer links; die maximale Breite bleibt erhalten, freier Platz entsteht nur noch rechts.

```text
Fenster 2560 px breit

vorher (mx-auto):   |   320 px   | Sidebar | Inhalt ... |   320 px   |
nachher:            | Sidebar | Inhalt ... |          640 px          |
```

## Was wurde erreicht?

Die Seitenleiste sitzt auf jedem Bildschirm am linken Rand – so, wie man es von Admin-Oberflächen kennt.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../017_2026-12-10_feat-mitarbentenden-uebersicht-ma.md) · [Nächster Commit →](../018_2026-12-16_staff-create/001_2026-12-16_test-gleichzeitige-herabstufung-zeitunabhaengig.md)
