[← Vorheriger Commit](../017_2026-12-10_feat-mitarbentenden-uebersicht-ma/002_2026-12-16_admin-layout-zentrierung-entfernen.md) · [↑ Branch-Übersicht](../018_2026-12-16_staff-create.md) · [📓 Index](../000_index.md)

# test(db): make concurrent admin demotion test timing-independent

- **Commit:** `12d556f`
- **Datum:** 2026-12-16
- **Autor:** Oliver Jung

## Worum geht es?

Ein Datenbanktest aus Branch 015 war **flaky** – er schlug manchmal fehl, manchmal nicht, ohne dass sich am Code etwas geändert hatte. Dieser Commit macht ihn zuverlässig, indem er das **Ergebnis** prüft statt einer bestimmten **zeitlichen Abfolge**.

```text
 supabase/tests/staff-members.spec.ts | 16 +++++++++++-----
 1 file changed, 11 insertions(+), 5 deletions(-)
```

## Der Testfall

Zwei Admins stufen sich **gleichzeitig** gegenseitig zu `staff` herab. Der Trigger `guard_staff_member_admins` (Branch 015, Commit 005) soll verhindern, dass dabei kein Admin übrig bleibt. Erwartet: Genau eine Herabstufung klappt, die andere nicht.

Bisher prüfte der Test das so:

```ts
const results = await Promise.all([
    firstClient.from('staff_members').update({ role: 'staff' }).eq('id', second.id),
    secondClient.from('staff_members').update({ role: 'staff' }).eq('id', first.id),
]);
const failed = results.filter((result) => result.error !== null);
expect(failed).toHaveLength(1);
expectRaised(failed[0]?.error ?? null, 'letzter_admin');
```

## Warum war das unzuverlässig?

`Promise.all` schickt beide Anfragen los – aber „gleichzeitig" heißt nicht, dass sie sich in der Datenbank wirklich überlappen. Es gibt zwei mögliche Abläufe:

```text
Fall A – überlappend                      Fall B – nacheinander
──────────────────────────────────────    ──────────────────────────────────────────
A: UPDATE B → staff  (Lock)               A: UPDATE B → staff  → COMMIT
B: UPDATE A → staff  (wartet auf Lock)    B: UPDATE A → staff
A: COMMIT                                    RLS: B ist kein Admin mehr
B: Trigger zählt → letzter_admin  ✗          → sieht keine Zeile → 0 Zeilen, KEIN Fehler
```

In **Fall B** kommt die zweite Anfrage erst an, nachdem die erste fertig ist. Ihr Absender ist dann **schon kein Admin mehr**. Die RLS-Policy für `update` erlaubt aber nur Admins das Ändern fremder Zeilen – also „sieht" die Anfrage gar keine passende Zeile. Und hier liegt die Falle:

> **Ein UPDATE, das wegen RLS keine Zeile trifft, ist in PostgreSQL kein Fehler.** Es meldet einfach „0 Zeilen geändert".

Der alte Test erwartete aber genau einen **Fehler** – in Fall B gab es keinen, und der Test schlug fehl, obwohl die Datenbank sich völlig korrekt verhielt.

## Die Lösung

```diff
             const results = await Promise.all([
-                firstClient.from('staff_members').update({ role: 'staff' }).eq('id', second.id),
-                secondClient.from('staff_members').update({ role: 'staff' }).eq('id', first.id),
+                firstClient.from('staff_members').update({ role: 'staff' }).eq('id', second.id).select('id'),
+                secondClient.from('staff_members').update({ role: 'staff' }).eq('id', first.id).select('id'),
             ]);
-            const failed = results.filter((result) => result.error !== null);
-            expect(failed).toHaveLength(1);
-            expectRaised(failed[0]?.error ?? null, 'letzter_admin');
+
+            // Checks the outcome, not the timing. The losing request either overlaps and hits the
+            // trigger (`letzter_admin`) or arrives after the other one committed: then its sender is
+            // no admin anymore, RLS hides every row and the update silently matches 0 rows.
+            const applied = results.filter((result) => result.error === null && result.data.length === 1);
+            const rejected = results.filter((result) => result.error !== null || result.data.length === 0);
+            expect(applied).toHaveLength(1);
+            expect(rejected).toHaveLength(1);
+            if (rejected[0]?.error) expectRaised(rejected[0].error, 'letzter_admin');
             expect(await activeAdminIds()).toHaveLength(1);
```

Drei Schritte:

1. **`.select('id')`** hängt an das Update ein `RETURNING id` an. Die Antwort enthält damit die tatsächlich geänderten Zeilen – und man kann „0 Zeilen" von „1 Zeile" unterscheiden.
2. **„Abgelehnt" heißt jetzt:** Fehler **oder** 0 Zeilen. Beide Fälle A und B werden als Ablehnung gezählt.
3. **Gab es einen Fehler,** muss er weiterhin `letzter_admin` lauten – ein anderer Fehler würde den Test also immer noch rot machen.

Die letzte Zeile bleibt die eigentliche Geschäftsregel: Am Ende gibt es **genau einen** aktiven Admin.

## Was wurde erreicht?

Der Test ist nicht mehr vom Timing abhängig und prüft trotzdem genau das, was zählt. Nebenbei wird ein Verhalten sichtbar, das für die Oberfläche später wichtig wird: **RLS verschluckt verbotene Updates still.** Wer wissen will, ob ein Update wirklich gegriffen hat, braucht `.select(…)` – genau dieses Muster nutzt Branch 019 beim Bearbeiten von Mitarbeitenden.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../018_2026-12-16_staff-create.md) · [Nächster Commit →](002_2026-12-16_edge-function-create-staff-member.md)
