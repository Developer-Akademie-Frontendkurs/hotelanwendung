[← Vorheriger Commit](009_2026-12-02_tests-fuer-mitarbeitende-und-rollen.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [📓 Index](../000_index.md)

# feat(tests): add staff member visibility tests for availability and search functions

- **Commit:** `5c76490`
- **Datum:** 2026-12-02
- **Autor:** Oliver Jung

## Worum geht es?

Die Verfügbarkeitsfunktionen `availability_calendar()` und `search_availability()` geben schon seit Phase 5 **zwei verschiedene Antworten** – je nachdem, wer fragt (Entscheidungen E28 und E37):

- **Gäste** erfahren nur „nicht buchbar" und keine Zahlen. Wie viele Zimmer frei sind oder warum ein Tag gesperrt ist, geht Außenstehende nichts an.
- **Personal** sieht den genauen Grund (z. B. `kein_preis`) und die Anzahl freier Zimmer.

Der Personal-Zweig war aber **toter Code**: `is_staff()` lieferte immer `false`, niemand konnte ihn erreichen (vermerkt als E38). Mit Phase 11 ändert sich das – und dieser Commit testet den Zweig zum ersten Mal.

```text
 supabase/tests/availability.spec.ts | 88 ++++++++++++++++++++++++++++++++++++-
 1 file changed, 86 insertions(+), 2 deletions(-)
```

## Die Änderungen im Detail

Datei: `supabase/tests/availability.spec.ts`

### Neue Importe

```diff
+import type { SupabaseClient } from '@supabase/supabase-js';
 import { afterAll, beforeAll, describe, expect, it } from 'vitest';
-import { anonClient, serviceClient } from './helpers/clients';
-import { createFixture, isoDay, type Fixture } from './helpers/fixtures';
+import { adminCredentials, anonClient, serviceClient, signInClient } from './helpers/clients';
+import { createAuthUser, createFixture, isoDay, type AuthUser, type Fixture } from './helpers/fixtures';
```

Die Hilfsfunktionen aus [Commit 008](008_2026-12-02_test-fixtures-fuer-konten-und-personal.md) werden hier ein zweites Mal genutzt.

### Der Testaufbau

```ts
describe('Fall 4 aus Sicht des Personals (E28, E37, E53)', () => {
    let fixture: Fixture;
    let guest: AuthUser;
    let adminClient: SupabaseClient;
    let guestClient: SupabaseClient;
    const NIGHT = isoDay(80);
    const NEXT = isoDay(81);

    beforeAll(async () => {
        fixture = await createFixture({ roomCount: 2, maxOccupancy: 2, withRatePlan: true });
        await serviceClient.from('room_type_rates').insert({
            room_type_id: fixture.roomTypeId,
            rate_plan_id: fixture.ratePlanId,
            valid_from: isoDay(0),
            valid_to: isoDay(60),
            amount_cents: 12000,
        });
        guest = await createAuthUser();
        [adminClient, guestClient] = await Promise.all([signInClient(adminCredentials.email, adminCredentials.password), signInClient(guest.email, guest.password)]);
    });
```

Die Fixture erzeugt eine Testkategorie mit zwei Zimmern. Der Preis gilt aber nur für die nächsten 60 Tage. Die untersuchte Nacht liegt bei Tag 80 – also **ohne Preis**. Das ist derselbe „Fall 4" wie im bestehenden Testblock darüber (E25: Nacht ohne Preiszeile ist nicht buchbar).

### Was Personal sieht

```ts
it('Personal sieht im Kalender den feinen Grund und die freien Zimmer', async () => {
    const row = await calendarNight(adminClient);
    expect(row.is_available).toBe(false);
    expect(row.unavailable_reason).toBe('kein_preis');
    expect(row.rooms_free).toBe(2);
});
```

Der angemeldete Seed-Admin erfährt: nicht verfügbar, **weil kein Preis** hinterlegt ist, und es wären **2 Zimmer frei**. Genau diese Info braucht die Rezeption, um die Preislücke zu schließen.

### Was Gäste sehen

```ts
it('anonym und angemeldeter Gast bekommen weiterhin die maskierte Antwort', async () => {
    for (const client of [anonClient, guestClient]) {
        const night = await calendarNight(client);
        const search = await searchResult(client);
        expect(night).toMatchObject({ is_available: false, unavailable_reason: 'nicht_buchbar', rooms_free: null });
        expect(search).toMatchObject({ is_bookable: false, unavailable_reason: 'nicht_buchbar', rooms_free: null });
    }
});
```

Derselbe Tag, aber aus Gastsicht: nur `nicht_buchbar`, keine Zimmerzahl. Wichtig ist hier der **angemeldete Gast**: Er hat zwar ein Konto, aber keine Personalzeile – und darf deshalb nicht mehr sehen als ein anonymer Besucher.

## Warum mit dem Seed-Admin und nicht mit dem Service-Role-Key?

Man könnte den Personal-Zweig auch mit dem Service-Client testen – der umgeht ja RLS. Aber: Der Service-Role-Key ist **kein Personal**. Für ihn ist `auth.uid()` `null`, also liefert `is_staff()` `false`, und er bekäme ebenfalls die maskierte Antwort. Nur ein **echt angemeldetes Personalkonto** prüft den Weg, den später die Admin-Oberfläche nimmt.

## Mutationstest

Laut Umsetzungsplan wurde geprüft, ob diese Tests wirklich etwas absichern – mit einem einfachen **Mutationstest**: `is_staff()` testweise fest auf `false` gesetzt → die Personal-Tests werden rot. Fest auf `true` → der Masken-Test wird rot. Ein Test, der bei kaputtem Code grün bleibt, wäre wertlos.

## Was wurde erreicht?

Die zweistufige Verfügbarkeitsauskunft aus E28/E37 ist jetzt von **beiden** Seiten getestet. Code, der monatelang nur auf dem Papier existierte, ist erreichbar und abgesichert.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [Nächster Commit →](011_2026-12-02_typen-fuer-personal-generieren.md)
