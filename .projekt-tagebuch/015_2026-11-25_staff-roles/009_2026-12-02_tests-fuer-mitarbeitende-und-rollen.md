[← Vorheriger Commit](008_2026-12-02_test-fixtures-fuer-konten-und-personal.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [📓 Index](../000_index.md)

# feat(tests): add comprehensive tests for staff members and roles functionality

- **Commit:** `413a378`
- **Datum:** 2026-12-02
- **Autor:** Oliver Jung

## Worum geht es?

Der Umsetzungsplan aus [Commit 001](001_2026-11-25_mitarbeitende-und-rollen-planen.md) hatte 23 Testfälle vorbereitet. Dieser Commit setzt sie alle in einer neuen Testdatei um. Die Nummern im Testnamen (`'7: anonym sieht 0 Zeilen …'`) entsprechen genau den Nummern im Plan – wer einen roten Test sieht, findet die Begründung sofort in der Doku.

```text
 supabase/tests/staff-members.spec.ts | 254 +++++++++++++++++++++++++++++++++++
 1 file changed, 254 insertions(+)
```

## Aufbau der Datei

Datei: `supabase/tests/staff-members.spec.ts` (neu)

```text
describe 'staff_members: Mitarbeitende und Rollen (E52–E54)'
├── describe 'Seed (V18)'                     → Fall 1
├── describe 'is_staff() und is_admin() (E53)' → Fälle 2–6
├── describe 'RLS: wer sieht und schreibt was' → Fälle 7–16, 22, 23
└── describe 'Schutz der Admins (E54)'         → Fälle 17–21
```

### Kleine Hilfsfunktionen

```ts
const SEED_ADMIN_ID = '00000000-0000-4000-8000-00000000a001';

async function activeAdminIds(): Promise<string[]> {
    const { data, error } = await serviceClient.from('staff_members').select('id').eq('role', 'admin').eq('is_active', true);
    if (error) throw new Error(error.message);
    return (data as { id: string }[]).map((row) => row.id);
}

/** Codes from guard_staff_member_admins() arrive as message with errcode P0001 (E54). */
function expectRaised(error: PostgrestError | null, code: 'eigene_admin_rechte' | 'letzter_admin'): void {
    expect(error?.code).toBe('P0001');
    expect(error?.message).toBe(code);
}

async function roleChecks(client: SupabaseClient): Promise<{ isStaff: unknown; isAdmin: unknown }> {
    const [staff, admin] = await Promise.all([client.rpc('is_staff'), client.rpc('is_admin')]);
    return { isStaff: staff.data, isAdmin: admin.data };
}
```

- `activeAdminIds()` liest **über den Service-Client** – also an RLS vorbei. So prüft der Test den echten Zustand der Datenbank, nicht das, was ein bestimmter Benutzer sehen darf.
- `expectRaised()` prüft die Fehlercodes aus dem Admin-Schutz-Trigger. Der Parametertyp ist eine **Union aus String-Literalen** – ein Tippfehler wie `'letzer_admin'` fällt schon beim Kompilieren auf.
- `roleChecks()` ruft beide Funktionen parallel per `rpc()` auf.

### Vorbereitung: Rollen einmal anmelden

```ts
beforeAll(async () => {
    // Guard against leftovers of an aborted run instead of failing in 15 follow-up tests.
    const admins = await activeAdminIds();
    if (admins.length !== 1 || admins[0] !== SEED_ADMIN_ID) {
        throw new Error(`Erwartet: genau der Seed-Admin ist aktiver Admin, gefunden: ${JSON.stringify(admins)}. Bitte \`pnpm db:reset\` ausführen.`);
    }

    [guest, staff, colleague] = await Promise.all([createAuthUser(), createStaffMember('staff'), createStaffMember('staff')]);
    [adminClient, staffClient, guestClient] = await Promise.all([
        signInClient(adminCredentials.email, adminCredentials.password),
        signInClient(staff.email, staff.password),
        signInClient(guest.email, guest.password),
    ]);
});
```

Die **Vorbedingungsprüfung** am Anfang ist ein gutes Muster: Wurde ein früherer Testlauf abgebrochen und ein Test-Admin blieb übrig, würden sonst 15 Tests mit verwirrenden Meldungen scheitern. Stattdessen gibt es **eine** klare Fehlermeldung mit Lösungsvorschlag.

Danach werden alle Konten erzeugt und angemeldet – parallel per `Promise.all` und **einmal** für die ganze Datei (Anmelde-Limit, siehe [Commit 008](008_2026-12-02_test-fixtures-fuer-konten-und-personal.md)).

## Ausgewählte Testfälle

### Fälle 2–6: Wer ist Personal, wer Admin?

```ts
it('2: Seed-Admin → true, true', async () => {
    expect(await roleChecks(adminClient)).toEqual({ isStaff: true, isAdmin: true });
});

it('5: staff → true, false', async () => {
    expect(await roleChecks(staffClient)).toEqual({ isStaff: true, isAdmin: false });
});

it('6: deaktiviert → false, false', async () => {
    const inactive = await createStaffMember('admin', { isActive: false });
    onTestFinished(inactive.cleanup);

    const client = await signInClient(inactive.email, inactive.password);
    expect(await roleChecks(client)).toEqual({ isStaff: false, isAdmin: false });
});
```

Fall 6 ist besonders wertvoll: Ein **deaktivierter Admin** hat zwar noch die Rolle `admin`, bekommt aber trotzdem `false` – weil beide Funktionen über `current_staff_member_id()` gehen, das `is_active` prüft.

### Fälle 7 und 12: RLS filtert, statt zu blockieren

```ts
it('7: anonym sieht 0 Zeilen — und bekommt KEINEN Fehler', async () => {
    const { data, error } = await anonClient.from('staff_members').select('id');
    expect(error).toBeNull();
    expect(data).toHaveLength(0);
});

it('12: staff ändert weder die eigene Rolle noch fremde Zeilen', async () => {
    // RLS filters an update instead of rejecting it: no error, 0 rows. Check the state.
    const ownRole = await staffClient.from('staff_members').update({ role: 'admin' }).eq('id', staff.id).select('id');
    const foreignRow = await staffClient.from('staff_members').update({ last_name: 'Geändert' }).eq('id', colleague.id).select('id');
    expect(ownRole.data).toEqual([]);
    expect(foreignRow.data).toEqual([]);
    expect((await staffRow(staff.id))?.role).toBe('staff');
    expect((await staffRow(colleague.id))?.last_name).toBe('Personal staff');
});
```

Eine der wichtigsten Lektionen zu RLS: Ein verbotenes `select` oder `update` **wirft keinen Fehler**. RLS wirkt wie eine unsichtbare `where`-Bedingung – die Zeilen sind einfach „nicht da". Ein naiver Test, der nur `expect(error).not.toBeNull()` prüft, würde hier fälschlich durchfallen oder – schlimmer – bei einem kaputten Schutz grün bleiben. Darum prüft Fall 12 zusätzlich über den Service-Client den **tatsächlichen Zustand** danach.

Anders bei `insert` (Fälle 8 und 11): Hier gibt es keine Zeilen zum Ausfiltern, die `with check`-Bedingung schlägt fehl und Postgres antwortet mit Fehler `42501` (`insufficient_privilege`).

### Fall 15: Die E-Mail kommt aus `auth.users`

```ts
it('15: Admin legt an — email stammt aus auth.users, nicht aus der Anfrage', async () => {
    const user = await createAuthUser();
    onTestFinished(user.cleanup);

    const { error } = await adminClient.from('staff_members').insert({ id: user.id, role: 'staff', first_name: 'Neu', last_name: 'Person', email: 'falsch@woanders.example' });
    expect(error).toBeNull();
    expect((await staffRow(user.id))?.email).toBe(user.email);
});
```

Der Test schickt absichtlich eine falsche Adresse – und prüft, dass der Trigger aus [Commit 004](004_2026-12-02_email-sync-und-unveraenderliche-id.md) sie ersetzt hat.

### Fälle 17–19: Der Admin-Schutz

```ts
it('17: Seed-Admin kann sich nicht selbst herabstufen, deaktivieren oder löschen', async () => {
    // A second admin exists, so only the self-protection can refuse.
    const other = await createStaffMember('admin');
    onTestFinished(other.cleanup);

    const demote = await adminClient.from('staff_members').update({ role: 'staff' }).eq('id', SEED_ADMIN_ID);
    const deactivate = await adminClient.from('staff_members').update({ is_active: false }).eq('id', SEED_ADMIN_ID);
    const remove = await adminClient.from('staff_members').delete().eq('id', SEED_ADMIN_ID);
    expectRaised(demote.error, 'eigene_admin_rechte');
    expectRaised(deactivate.error, 'eigene_admin_rechte');
    expectRaised(remove.error, 'eigene_admin_rechte');
});
```

Achte auf den Kommentar: Es wird **extra ein zweiter Admin angelegt**. Ohne ihn könnte auch die Regel „letzter Admin" zuschlagen, und man wüsste nicht, welche der beiden Regeln den Test grün macht. So isoliert der Test genau den Selbstschutz. Fall 18 macht es umgekehrt: Der Service-Client (ohne Benutzer, also kein Selbstschutz) versucht, den einzigen Admin zu entfernen – hier kann nur die Invariante greifen.

```ts
it('19: das Konto des letzten Admins lässt sich nicht löschen (Kaskade)', async () => {
    const { error } = await serviceClient.auth.admin.deleteUser(SEED_ADMIN_ID);
    expect(error).not.toBeNull();
    expect(await activeAdminIds()).toEqual([SEED_ADMIN_ID]);
});
```

Fall 19 belegt, dass auch der Umweg über `auth.users` und `on delete cascade` blockiert ist.

### Fall 21: Die Race Condition

```ts
it('21: zwei Admins stufen sich gleichzeitig gegenseitig herab — genau einer gelingt', async () => {
    const [first, second] = await Promise.all([createStaffMember('admin'), createStaffMember('admin')]);
    // Order matters: reactivate the seed admin first, otherwise the test admins cannot be demoted.
    onTestFinished(async () => {
        const { error } = await serviceClient.from('staff_members').update({ is_active: true }).eq('id', SEED_ADMIN_ID);
        if (error) throw new Error(`Seed-Admin nicht reaktiviert — bitte \`pnpm db:reset\` ausführen: ${error.message}`);
        await Promise.all([first.cleanup(), second.cleanup()]);
    });

    const [firstClient, secondClient] = await Promise.all([signInClient(first.email, first.password), signInClient(second.email, second.password)]);
    // Seed admin out of the way, so first and second are the only active admins.
    const { error: deactivateError } = await serviceClient.from('staff_members').update({ is_active: false }).eq('id', SEED_ADMIN_ID);
    expect(deactivateError).toBeNull();

    const results = await Promise.all([
        firstClient.from('staff_members').update({ role: 'staff' }).eq('id', second.id),
        secondClient.from('staff_members').update({ role: 'staff' }).eq('id', first.id),
    ]);
    const failed = results.filter((result) => result.error !== null);
    expect(failed).toHaveLength(1);
    expectRaised(failed[0]?.error ?? null, 'letzter_admin');
    expect(await activeAdminIds()).toHaveLength(1);
});
```

Das ist der Test für den Advisory Lock aus [Commit 005](005_2026-12-02_schutz-des-letzten-admins.md). Zwei Admins schicken **gleichzeitig** (`Promise.all`) ihr `update`. Erwartet: genau eine Anfrage scheitert, und es bleibt genau ein aktiver Admin.

## `onTestFinished` statt `try/finally`

Viele Tests verändern den globalen Zustand (z. B. ein zusätzlicher Admin). Der muss hinterher **immer** zurückgesetzt werden – auch wenn der Test fehlschlägt. Statt `try { … } finally { cleanup() }` nutzt die Datei Vitests `onTestFinished`:

```ts
const other = await createStaffMember('admin');
onTestFinished(other.cleanup);
```

Der Kopfkommentar der Datei begründet das:

> `onTestFinished` runs even if the test fails, and its own errors do not hide the test's error (unlike a throw in `finally`).

Wirft eine Aufräumfunktion in einem `finally`-Block, **überdeckt** ihr Fehler den eigentlichen Testfehler – man sieht dann nur „Aufräumen fehlgeschlagen" und nicht, warum der Test rot war. ESLint warnt davor mit der Regel `no-unsafe-finally`. `onTestFinished` meldet beide Fehler getrennt.

## Was wurde erreicht?

Alle 23 geplanten Fälle sind umgesetzt. Jede Regel aus E52–E54 – Sichtbarkeit, Schreibrechte, E-Mail-Kopie, Selbstschutz, Invariante, Nebenläufigkeit – ist durch mindestens einen Test abgesichert, und zwar aus Sicht echter, angemeldeter Benutzer.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [Nächster Commit →](010_2026-12-02_personal-sieht-feine-verfuegbarkeit.md)
