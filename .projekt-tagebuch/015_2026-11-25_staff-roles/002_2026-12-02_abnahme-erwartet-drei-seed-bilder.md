[← Vorheriger Commit](001_2026-11-25_mitarbeitende-und-rollen-planen.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [📓 Index](../000_index.md)

# test: abnahme erwartet drei seed-bilder (seit zimmerslider)

- **Commit:** `6ca793c`
- **Datum:** 2026-12-02
- **Autor:** Oliver Jung

## Worum geht es?

Bevor die eigentliche Arbeit an Phase 11 beginnt, wird ein **roter Datenbanktest** repariert, der mit Mitarbeitenden gar nichts zu tun hat. Das ist eine gute Gewohnheit: Wer auf einer roten Testsuite weiterbaut, kann später nicht mehr unterscheiden, welcher Fehler alt und welcher neu ist.

```text
 supabase/tests/rls-abnahme.spec.ts | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
```

## Die Änderung im Detail

Datei: `supabase/tests/rls-abnahme.spec.ts`

Die „RLS-Abnahme" prüft, was der **anonyme Client** (also jede beliebige Person im Browser) aus der Datenbank lesen darf. Ein Teil davon zählt die öffentlich sichtbaren Seed-Daten:

```diff
         expect(hotels.data).toHaveLength(1);
         expect(kategorien.data).toHaveLength(3);
         expect(preise.data).toHaveLength(1);
-        expect(bilder.data).toHaveLength(2);
+        expect(bilder.data).toHaveLength(3);
     });
```

### Warum war der Test rot?

Im Branch [`feature/room-slider`](../014_2026-11-25_room-slider.md) bekam die Startseite einen Zimmerslider, der für **jede** der drei Zimmerkategorien ein Bild braucht. Dafür wurde `supabase/seed.sql` um ein drittes Bild in `room_type_images` ergänzt. Der Abnahmetest zählte aber noch die alten zwei Bilder.

Der Fehler lag also nicht im Code und nicht in der Datenbank, sondern in einer **veralteten Erwartung** im Test. Die Lösung ist entsprechend klein: die Zahl anpassen.

> **Merke:** Tests, die feste Anzahlen aus Seed-Daten prüfen, sind nützlich – sie fallen sofort auf, wenn Daten unbeabsichtigt sichtbar werden. Der Preis dafür: Bei jeder _gewollten_ Seed-Änderung muss der Test mitgepflegt werden.

Die Commit-Message nennt die Ursache gleich mit („seit zimmerslider"). Wer später per `git blame` auf diese Zeile stößt, weiß sofort, woher die `3` kommt.

## Was wurde erreicht?

Die Datenbank-Testsuite ist wieder vollständig grün. Damit ist eine saubere Ausgangslage geschaffen: Jeder Test, der in den folgenden Commits rot wird, hat mit Phase 11 zu tun.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [Nächster Commit →](003_2026-12-02_staff-members-und-staff-roles-mit-rls.md)
