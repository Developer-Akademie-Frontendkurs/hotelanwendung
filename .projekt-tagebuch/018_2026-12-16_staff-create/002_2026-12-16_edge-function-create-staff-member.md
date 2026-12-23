[← Vorheriger Commit](001_2026-12-16_test-gleichzeitige-herabstufung-zeitunabhaengig.md) · [↑ Branch-Übersicht](../018_2026-12-16_staff-create.md) · [📓 Index](../000_index.md)

# feat(admin): add create-staff-member edge function

- **Commit:** `5f1d44f`
- **Datum:** 2026-12-16
- **Autor:** Oliver Jung

## Worum geht es?

Admins sollen neue Mitarbeitende anlegen können. Dafür braucht es zwei Dinge auf einmal:

1. ein **Benutzerkonto** in `auth.users` (E-Mail + Startpasswort), und
2. eine **Zeile in `staff_members`** mit Name und Rolle.

Schritt 1 geht nur über die Admin-API von Supabase Auth (`auth.admin.createUser`) – und die verlangt den **Service-Role-Key**. Dieser Schlüssel umgeht sämtliche RLS-Policies und darf deshalb **niemals** in den Browser (Entscheidung E35). Die Lösung: eine **Edge Function** – ein kleines Server-Programm, das bei Supabase läuft, den Schlüssel sicher hält und selbst prüft, ob der Aufrufer Admin ist.

```text
 CLAUDE.md                                          |   3 +-
 README.md                                          |  34 +++-
 eslint.config.ts                                   |   9 +-
 supabase/config.toml                               |   5 +
 .../functions/_shared/createStaffMemberResponse.ts |  19 +++
 supabase/functions/_shared/staffMemberInput.ts     |  57 +++++++
 supabase/functions/create-staff-member/index.ts    | 103 +++++++++++++
 supabase/tests/create-staff-member.spec.ts         | 171 +++++++++++++++++++++
 8 files changed, 397 insertions(+), 4 deletions(-)
```

## Das Gesamtbild

```text
Browser (Admin)                    Edge Function (Deno, bei Supabase)          Datenbank / Auth
───────────────                    ──────────────────────────────────          ────────────────
POST + Access-Token  ───────────▶  1. Token gültig?           → auth.getUser
                                   2. is_admin()?             → rpc (mit Token des Aufrufers)
                                   3. Eingaben prüfen         (_shared/staffMemberInput.ts)
                                   4. Konto anlegen           → auth.admin.createUser
                                   5. staff_members-Zeile     → insert (Service Role)
                                      scheitert? → Konto wieder löschen (Rollback)
                     ◀───────────  201 { id }  oder  { error, fields? }
```

## 1. Gemeinsamer Code: `supabase/functions/_shared/`

Die Eingaberegeln (Name nicht leer, gültige E-Mail, Passwort ≥ 12 Zeichen …) braucht **die Function** (sie hat das letzte Wort) und später auch **das Formular** im Browser (für sofortiges Feedback). Damit die Regeln nicht doppelt gepflegt werden, liegen sie in einem gemeinsamen Ordner.

Hier gibt es einen Haken: Edge Functions laufen unter **Deno**, das Frontend wird von **Vite/tsc** gebaut. Deno verlangt Importe **mit** Endung (`'./x.ts'`), tsc im Projekt **ohne**. Die pragmatische Lösung: Dateien in `_shared/` haben **gar keine eigenen Imports** – dann ist es egal.

Datei: `supabase/functions/_shared/staffMemberInput.ts`

```ts
export const NAME_MAX_LENGTH = 100;
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 12;
// Supabase Auth (bcrypt) ignores everything beyond 72 bytes.
export const PASSWORD_MAX_BYTES = 72;

export type CreateStaffMemberInput = {
    firstName: string;
    lastName: string;
    email: string;
    role: string;
    password: string;
};

export type CreateStaffMemberField = keyof CreateStaffMemberInput;

export type StaffMemberInputResult = { ok: true; input: CreateStaffMemberInput } | { ok: false; fields: CreateStaffMemberField[] };
```

`keyof CreateStaffMemberInput` ergibt den Union-Typ `'firstName' | 'lastName' | 'email' | 'role' | 'password'`. Fehlerhafte Felder werden damit typsicher benannt – ein Tippfehler wie `'fristName'` würde der Compiler ablehnen.

**Warum Bytes beim Passwort?** Supabase speichert Passwörter mit **bcrypt**, und bcrypt beachtet nur die ersten **72 Bytes**. Ein Umlaut wie `ä` belegt in UTF-8 aber 2 Bytes. Deshalb wird mit `new TextEncoder().encode(…).length` in Bytes gezählt, nicht in Zeichen.

```ts
/** Trims names, lower-cases the email and reports every invalid field. The role is only checked for presence – whether it exists decides the database. */
export function validateStaffMemberInput(value: unknown): StaffMemberInputResult {
    const record: Record<string, unknown> = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
    const text = (key: CreateStaffMemberField): string => {
        const raw = record[key];
        return typeof raw === 'string' ? raw : '';
    };

    const input: CreateStaffMemberInput = {
        firstName: text('firstName').trim(),
        lastName: text('lastName').trim(),
        email: text('email').trim().toLowerCase(),
        role: text('role').trim(),
        // Never trimmed: spaces are valid password characters.
        password: text('password'),
    };

    const fields: CreateStaffMemberField[] = [];
    if (!isValidName(input.firstName)) fields.push('firstName');
    if (!isValidName(input.lastName)) fields.push('lastName');
    if (input.email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(input.email)) fields.push('email');
    if (input.role === '') fields.push('role');
    if (input.password.length < PASSWORD_MIN_LENGTH || new TextEncoder().encode(input.password).length > PASSWORD_MAX_BYTES) fields.push('password');

    return fields.length === 0 ? { ok: true, input } : { ok: false, fields };
}
```

Lehrreich an dieser Funktion:

- **`value: unknown`** – Der Request-Body kommt aus dem Netz. Er kann alles sein: `null`, eine Zahl, ein Objekt mit falschen Typen. `unknown` zwingt dazu, jeden Wert zu prüfen, bevor man ihn benutzt.
- **Validieren *und* normalisieren in einem Schritt:** Die Funktion liefert nicht nur „gültig/ungültig", sondern die **bereinigten** Daten (getrimmt, E-Mail klein). Wer `ok: true` bekommt, arbeitet nur noch mit `input` weiter.
- **Alle Fehler sammeln** statt beim ersten aufzuhören: Das Formular kann so alle falschen Felder auf einmal markieren.
- **Passwort wird nie getrimmt** – ein Leerzeichen am Ende ist ein gültiges Passwortzeichen.

Datei: `supabase/functions/_shared/createStaffMemberResponse.ts`

```ts
export const CREATE_STAFF_MEMBER_ERROR_CODES = ['nicht_angemeldet', 'keine_berechtigung', 'ungueltige_eingabe', 'email_vergeben', 'serverfehler'] as const;

export type CreateStaffMemberErrorCode = (typeof CREATE_STAFF_MEMBER_ERROR_CODES)[number];

export function isCreateStaffMemberErrorCode(value: unknown): value is CreateStaffMemberErrorCode {
    return typeof value === 'string' && (CREATE_STAFF_MEMBER_ERROR_CODES as readonly string[]).includes(value);
}
```

Ein bewährtes TypeScript-Muster: **Ein Array `as const` ist die einzige Quelle.** Daraus entsteht per `(typeof X)[number]` der Union-Typ, und die Prüffunktion (`value is …`, ein **Type Guard**) nutzt dasselbe Array zur Laufzeit. Typ und Prüfung können so nie auseinanderlaufen. Die Codes sind – wie die der Datenbank (`ausgebucht`, `letzter_admin`) – deutsch.

## 2. Die Function selbst

Datei: `supabase/functions/create-staff-member/index.ts`

```ts
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { validateStaffMemberInput, type CreateStaffMemberInput } from '../_shared/staffMemberInput.ts';
```

Deno lädt npm-Pakete direkt über das Präfix `npm:` – es gibt kein `node_modules`. Und hier sieht man die `.ts`-Endung im Import, die Deno verlangt.

```ts
Deno.serve(async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
    if (request.method !== 'POST') return respond(405, { error: 'ungueltige_eingabe' });

    try {
        return await handleCreate(request);
    } catch (error: unknown) {
        console.error('create-staff-member:', error);
        return respond(500, { error: 'serverfehler' });
    }
});
```

`OPTIONS` beantwortet den **CORS-Preflight**: Bevor der Browser einen `POST` mit `Authorization`-Header an eine andere Domain schickt, fragt er per `OPTIONS` nach, ob das erlaubt ist. Ein äußeres `try/catch` sorgt dafür, dass jeder unerwartete Fehler als sauberes `500 serverfehler` zurückkommt – Details landen nur im Server-Log, nicht beim Aufrufer.

### Wer ruft an? – zwei Prüfungen

```ts
const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
if (token === '') return respond(401, { error: 'nicht_angemeldet' });

// Fails for anything that is not a valid user session, including the bare publishable key.
const { data: userData, error: userError } = await serviceClient.auth.getUser(token);
if (userError || !userData.user) return respond(401, { error: 'nicht_angemeldet' });

// Asked with the caller's token, so is_admin() sees the caller (active admin, E53).
const callerClient = createClient(url, requireEnv('SUPABASE_ANON_KEY'), { auth: NO_SESSION, global: { headers: { Authorization: `Bearer ${token}` } } });
const { data: isAdmin, error: adminError } = await callerClient.rpc('is_admin');
if (adminError) throw new Error(`is_admin: ${adminError.message}`);
if (isAdmin !== true) return respond(403, { error: 'keine_berechtigung' });
```

Die Function arbeitet mit **zwei Clients**:

| Client         | Schlüssel                    | Wofür                                                     |
| -------------- | ---------------------------- | --------------------------------------------------------- |
| `serviceClient` | Service Role (umgeht RLS)   | Token prüfen, Konto anlegen, Zeile einfügen               |
| `callerClient`  | Anon-Key + Token des Aufrufers | `is_admin()` – fragt **als** der Aufrufer              |

`is_admin()` liest intern `auth.uid()`. Mit dem Service-Client gäbe es kein `auth.uid()` – die Funktion würde immer `false` liefern. Deshalb wird sie mit dem Token des Aufrufers gefragt.

Die Statuscodes folgen HTTP-Konvention: **401** = „wer bist du?" (nicht angemeldet), **403** = „ich weiß, wer du bist, aber du darfst nicht".

### Anlegen – mit Rollback

```ts
async function createStaffMember(serviceClient: SupabaseClient, input: CreateStaffMemberInput): Promise<Response> {
    const { data: created, error: createError } = await serviceClient.auth.admin.createUser({ email: input.email, password: input.password, email_confirm: true });
    if (createError) {
        if (createError.code === 'email_exists') return respond(409, { error: 'email_vergeben' });
        if (createError.code === 'weak_password') return respond(400, { error: 'ungueltige_eingabe', fields: ['password'] });
        throw new Error(`auth.admin.createUser: ${createError.message}`);
    }

    const userId = created.user.id;
    // `email` is overwritten from auth.users by a trigger; the column only needs a value.
    const { error: insertError } = await serviceClient
        .from('staff_members')
        .insert({ id: userId, role: input.role, first_name: input.firstName, last_name: input.lastName, email: '' });

    if (insertError) {
        // Rollback: no auth account without staff row. The role is not checked beforehand – the foreign key decides.
        const { error: deleteError } = await serviceClient.auth.admin.deleteUser(userId);
        if (deleteError) console.error(`create-staff-member: rollback of ${userId} failed:`, deleteError.message);
        if (insertError.code === FOREIGN_KEY_VIOLATION) return respond(400, { error: 'ungueltige_eingabe', fields: ['role'] });
        throw new Error(`staff_members: ${insertError.message}`);
    }

    return respond(201, { id: userId });
}
```

Das ist der Kern – und ein klassisches Problem verteilter Systeme: **Zwei Schreibvorgänge, keine gemeinsame Transaktion.** Konto und Zeile werden über zwei verschiedene APIs angelegt. Klappt das Konto, die Zeile aber nicht (z. B. unbekannte Rolle), bliebe ein Konto ohne Personalzeile zurück – ein „Waise". Deshalb löscht die Function das Konto in diesem Fall wieder: ein **manueller Rollback** (auch „kompensierende Aktion" genannt).

Weitere Details:

- `email_confirm: true` – das Konto gilt sofort als bestätigt; es wird keine Bestätigungsmail verschickt.
- `email: ''` – Die Spalte wird ohnehin per Trigger aus `auth.users` befüllt (Branch 015, Commit 004).
- **Fremdschlüssel statt Vorab-Prüfung:** Ob die Rolle existiert, prüft die Function nicht selbst. Der Fremdschlüssel `staff_members.role → staff_roles.code` lehnt Unbekanntes mit PostgreSQL-Code **`23503`** ab. Die Datenbank ist die eine Wahrheit – eine eigene Prüfung könnte veralten.

### Warum `verify_jwt = false`?

Datei: `supabase/config.toml`

```toml
# The function checks session and is_admin() itself: the gateway's JWT check does not understand
# the new `sb_…` API keys.
[functions.create-staff-member]
verify_jwt = false
```

Normalerweise prüft das Supabase-Gateway vor jeder Function, ob ein gültiges JWT mitgeschickt wurde. Die neuen API-Keys (`sb_publishable_…`) sind aber keine JWTs – das Gateway würde sie ablehnen. Darum wird die Prüfung abgeschaltet, und die Function prüft **selbst** (siehe oben). Das ist kein Sicherheitsverlust, solange die Function es wirklich tut – und genau das testen die Integrationstests.

## 3. Werkzeuge anpassen

Datei: `eslint.config.ts`

```diff
-        files: ['supabase/tests/**/*.{ts,mts,cts}', '*.config.{ts,mts,cts}'],
+        files: ['supabase/tests/**/*.{ts,mts,cts}', 'supabase/functions/**/*.{ts,mts,cts}', '*.config.{ts,mts,cts}'],
         extends: tseslint.configs.recommended,
     },
+    {
+        // Edge Functions run on Deno.
+        files: ['supabase/functions/**/*.{ts,mts,cts}'],
+        languageOptions: { globals: { Deno: 'readonly' } },
+    },
```

ESLint kennt das globale Objekt `Deno` nicht und würde `Deno.serve` als „undefinierte Variable" melden. Die neue Regel macht es bekannt.

Die `README.md` bekommt einen Abschnitt „Edge Functions": lokales Starten, Logs, Fehlercodes und vor allem **das manuelle Deployment** – Functions kommen nicht mit `supabase db push` in die Cloud, sondern einzeln:

```bash
pnpm supabase functions deploy create-staff-member
```

## 4. Integrationstests (13 Fälle)

Datei: `supabase/tests/create-staff-member.spec.ts` (neu)

```ts
beforeAll(async () => {
    // One clear message instead of a 503 in every test: Kong cannot reach the edge runtime.
    const probe = await callFunction(null, {});
    if (probe.status !== 401) {
        throw new Error(
            `Edge Function nicht erreichbar (${String(probe.status)}: ${JSON.stringify(probe.body)}). Lokale Instanz neu starten: \`pnpm db:stop && pnpm db:start\`.`,
        );
    }
    ...
});
```

Ein **Erreichbarkeits-Check** vorab: Läuft die Edge-Runtime nicht, würden alle 13 Tests mit kryptischen `503`ern scheitern. Stattdessen gibt es eine einzige, hilfreiche Meldung mit Lösungsvorschlag.

Die Tests decken drei Bereiche ab:

```ts
it('als Mitarbeiter:in ohne Admin-Rolle → 403 keine_berechtigung, nichts angelegt', async () => {
    const input = validInput();
    expect(await callFunction(staffToken, input)).toEqual({ status: 403, body: { error: 'keine_berechtigung' } });
    expect(await authUserIdByEmail(input.email)).toBeNull();
});

it('unbekannte Rolle → 400 role, und der schon angelegte Account wird zurückgerollt', async () => {
    const input = validInput({ role: 'gibt-es-nicht' });
    expect(await callFunction(adminToken, input)).toEqual({ status: 400, body: { error: 'ungueltige_eingabe', fields: ['role'] } });
    expect(await authUserIdByEmail(input.email)).toBeNull();
});

it('die neue Person kann sich mit dem Startpasswort anmelden und ist Personal, aber kein Admin', async () => {
    const input = validInput();
    const response = await callFunction(adminToken, input);
    expect(response.status).toBe(201);
    cleanupCreated((response.body as { id: string }).id);

    const client = await signInClient(input.email, input.password);
    const [isStaff, isAdmin] = await Promise.all([client.rpc('is_staff'), client.rpc('is_admin')]);
    expect({ isStaff: isStaff.data, isAdmin: isAdmin.data }).toEqual({ isStaff: true, isAdmin: false });
});
```

- **Berechtigung:** ohne Header, mit Publishable Key, als Mitarbeiter:in, als Gast → jeweils abgelehnt, nichts angelegt.
- **Eingaben:** kaputtes JSON, leerer Body, zu kurzes Passwort, vergebene E-Mail – und der **Rollback** bei unbekannter Rolle.
- **Anlegen:** Die neue Person kann sich wirklich anmelden – ein echter Ende-zu-Ende-Beweis.

Die Tests verwenden bewusst rohes `fetch` statt `supabase.functions.invoke`, um Status und Body **exakt** so zu prüfen, wie die Function sie sendet. `onTestFinished` räumt angelegte Konten nach jedem Test wieder auf.

## Was wurde erreicht?

Das Anlegen von Personal läuft serverseitig, mit eigenem Berechtigungs-Check, sauberem Fehlervertrag und Rollback – und der Service-Role-Key verlässt nie den Server. Die Eingaberegeln liegen so, dass das Frontend sie im nächsten Commit direkt wiederverwenden kann.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../018_2026-12-16_staff-create.md) · [Nächster Commit →](003_2026-12-16_service-und-texte-zum-anlegen.md)
