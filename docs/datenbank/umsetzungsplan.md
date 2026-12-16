# Umsetzungsplan — Datenbank-Schema Hotelanwendung

> **Zweck:** Diese Datei ist so geschrieben, dass die Umsetzung in einer **späteren Session**
> aufgesetzt werden kann, ohne die Grilling-Unterhaltung wiederholen zu müssen.
>
> **Vorher lesen:** [README.md](./README.md) (Entscheidungen E1–E55 mit Begründung) und
> [schema.md](./schema.md) (normatives Schema).
>
> **Regel für die Umsetzung:** `schema.md` ist die Quelle der Wahrheit. Weicht der Plan davon ab,
> gilt `schema.md` — oder es wird zuerst dort geändert (und in `README.md` begründet).

---

## 0. Einstieg in die nächste Session

Kopiervorlage für den ersten Prompt:

> Lies `docs/datenbank/README.md`, `docs/datenbank/schema.md` und
> `docs/datenbank/umsetzungsplan.md`. Wir setzen Phase **N** um. Halte dich an die Entscheidungen
> E1–E55 und die Vorgehensentscheidungen V1–V18; wenn dir etwas widersprüchlich vorkommt, frag
> nach, statt zu raten.

**Branch- und Commit-Schnitt (V6):** Phasen 1–7 laufen auf **einem** Themenbranch
(`datenbank-anbindung`), **ein Commit pro Phase**. Kein Branch und kein PR pro Phase — die Phasen
bauen aufeinander auf und sind einzeln nie lauffähig, sieben PRs wären Zeremonie ohne Nutzen.
(Der frühere Verweis auf `FORK-WORKFLOW.md` ist entfernt: diese Datei existiert im Repo nicht.)

**Zustand der Umgebung (nachgeprüft am 2026-09-02):**

| | Stand |
| --- | --- |
| Docker | vorhanden (Server 29.7.2, containerized) — Voraussetzung für die lokale Supabase-Instanz |
| Supabase CLI | **nicht installiert**; `supabase@2.116.0` per npm erreichbar → Phase 1, Schritt 1 |
| Container-Registry | erreichbar (kein Firewall-Block) |
| `supabase/`-Verzeichnis | existiert nicht |
| Supabase-Client im Code | `src/shared/services/supabase.ts`, URL + publishable key **hart im Code** |
| `.env` | existiert und ist **in Git getrackt**; Variablen heißen `VITE_SUPABASE_URL`, `VITE_SUPABASE_API_KEY` |
| Tests | genau eine Datei (`src/_testing-spike/math.spec.ts`), keine `vitest.config.ts` |
| Zimmerbilder | genau zwei: `double-premium.jpg`, `double-suite.jpg` — der Seed richtet sich danach (V4) |
| `FORK-WORKFLOW.md` | **existiert nicht** (der frühere Verweis in diesem Plan war tot) |

---

## 0b. Vorgehensentscheidungen (Grilling-Runde 2026-09-02)

Domänenentscheidungen stehen als E1–E51 in `README.md`. Was hier steht, ist **Vorgehen** — es ändert
das Schema nicht, aber es bestimmt, wie diese Umsetzung abläuft.

| # | Entscheidung | Begründung in Kurzform |
| --- | --- | --- |
| **V1** | Diese Umsetzung umfasst **Phase 1–7**. Phase 8–9 (Typen, Service-Schicht, Kalender-UI) und Phase 10 (Cloud) sind vertagt. | Phase 8 hängt an Typen, die es erst nach Phase 7 gibt; Phase 9 ist UI-Arbeit mit eigenem Rhythmus. |
| **V2** | Die bestehende Cloud-Instanz ist ein **Wegwerf-Spike**. Die Migrationshistorie beginnt bei `hotels`; **kein** `supabase db pull`. | Ein `db pull` würde die Spike-Tabelle `posts` für immer als Migration 0 zementieren. Freigegeben trotz Datenverlust-Potenzial — die Instanz enthält nur Tutorial-Daten. |
| **V3** | **RLS geht direkt nach Phase 2 an**, nicht erst in Phase 7. Seeds laufen über den Service-Role-Key. | Sonst baut man fünf Phasen gegen eine offene Datenbank und weiß beim Anschalten nicht mehr, welche Abfrage aus welchem Grund leer ist. |
| **V4** | **Minimalseed:** 1 Hotel, 3 Kategorien, 8 Zimmer, Rate-Plan `STANDARD`, 12 Monate Preise, **null Buchungen**. `hotels.booking_horizon_days` im Seed auf **365**. | Der Horizont-Default 540 würde bei 12 Monaten Preisen ~5 Monate „nicht buchbar" erzeugen — korrekt laut E25, sieht aber aus wie ein Bug. Horizont und Preisabdeckung müssen sich decken. |
| **V5** | Testumfang und -werkzeug: siehe **E34**. | Steht in der E-Reihe, weil die Auswahl der sechs Kriterien direkt an Domänenentscheidungen hängt. |
| **V6** | Ein Themenbranch, **ein Commit pro Phase**. | Sieben PRs für sieben aufeinander aufbauende Migrationen sind Zeremonie ohne Nutzen. |
| **V7** | Dokumentation wird **vor** der ersten Migration fortgeschrieben, nicht danach. | Migrationen kann man später lesen, Begründungen nicht rekonstruieren. Genau deshalb existiert `README.md`. |

> **Nachtrag 2026-09-09 zu V1:** Phase 8 und 9 sind **nicht mehr vertagt** — sie sind der Inhalt des
> Branches `verbindung-ui-zu-datenbank`, zusammen mit den neuen Phasen 7b und 9b. Vertagt bleibt
> allein Phase 10 (Cloud). Siehe 0c und V8–V16.

---

## 0c. Grilling-Runde 8 (2026-09-09) — Anbindung der Buchungsseite

Ausgangslage: Die Phasen 1–7 stehen, die Buchungsseite existiert als Oberfläche, und ein Teil davon
ist bereits angeschlossen (Zimmerliste über `room_types` + `search_availability`, Bilder über
Storage). Diese Runde klärt, was „die Buchungsseite mit der Datenbank verbinden" vollständig heißt.

**Was beim Erheben des Ist-Standes gefunden wurde** — jeder Punkt hat eine Frage ausgelöst:

| Lücke | Bezug |
| --- | --- |
| Keine generierten Typen (`src/shared/types/` existierte nicht), Client untypisiert | Phase 8 |
| Keine Service-Schicht — die View ruft `supabase.from`/`.rpc`/`.storage` direkt | Phase 8.4 (dort ausdrücklich verboten) |
| Kalender kennt `availability_calendar` nicht: `selectable: !isPast` — Ausgebuchtes ist wählbar | Phase 9 |
| Keine Zimmerauswahl — `room_type_id` landet nirgends | im Plan nicht vorgesehen |
| Checkout ist Figma-Attrappe („Double Suite", „732 €", „Maxime Musterfrau") | im Plan nicht vorgesehen |
| `submit()` endet in `console.log`, `create_booking` wird nie gerufen | im Plan nicht vorgesehen |
| Rechnungsadress-Formular hat **kein Ziel im Schema** — `customers` hat keine Adressspalten | → E42 |
| Kalender blättert unbegrenzt vorwärts, `booking_horizon_days` = 365 | E30 |
| Gästezahl doppeldeutig: pro Zimmer (Datenbank) vs. gesamt (Oberfläche) | → E45 |
| Popup-Text verspricht eine Bestätigungsmail; `bookings` kennt kein `pending` | E11 → E46 |

### Fragen und Antworten

Fünf Runden, 30 Fragen. `README.md` enthält die Begründungen der Domänenentscheidungen (E42–E46),
hier steht, **was** gefragt und entschieden wurde — damit später nachvollziehbar ist, dass es eine
Frage *war*.

| #   | Frage | Entscheidung |
| --- | ----- | ------------ |
| Q1  | Umfang: nur Typen/Service, plus Kalender, oder plus Buchungsabschluss? | **alles** — Phase 8 + 9 + Buchungsabschluss |
| Q2  | Rechnungsadresse: Felder streichen, Attrappe lassen oder Schema erweitern? | **eigene Tabelle** `billing_addresses`, 1:n zum Kunden (E42) |
| Q3  | Generierte Typen und was aus `room.interface.ts` wird | `db:types`, DB-nahe Interfaces ableiten, View-Typen bleiben handgeschrieben (V8) |
| Q4  | Zuschnitt der Service-Schicht | drei Dateien, `supabase` nur noch dort (V9) |
| Q5  | Wo lebt der Buchungsentwurf? | `bookingState` wird der vollständige Entwurf, kein `sessionStorage` (V10) |
| Q6  | Eine Seite oder drei Schritt-Routen? | **eine Seite** (V11) |
| Q7  | Testumfang | **vorerst keine Tests**, werden später nachgezogen (V12) |
| Q8  | Spaltenzuschnitt der neuen Tabelle | Straße/Hausnummer getrennt, `country_code` ISO-2, nur `archived_at` (E42) |
| Q9  | Buchung ↔ Adresse: Verweis oder eingefrorene Kopie? | **Verweis**, Zeile unveränderlich (E43) |
| Q10 | Wie kommt die Adresse in `create_booking`? | **Skalarparameter**, kein `jsonb` (V13) |
| Q11 | Wie viel Kalender laden wir wann? | ganzer Horizont einmal je Belegung, im Speicher gecacht (V14) |
| Q12 | Wie wählt der Gast ein Zimmer aus? | *überholt durch Q26* — Mengenwähler statt Auswahl-Button |
| Q13 | Fehlerform an der Service-Naht | Ablehnung als **Ergebnis** (Result-Union), Infrastrukturfehler werfen (V15) |
| Q14 | Was passiert nach erfolgreicher Buchung? | **Popup** nach Figma-Entwurf, später zusätzlich Mail |
| Q15 | „Extra Angebot 23 €" | *präzisiert in Q18* |
| Q16 | Popup-Text widerspricht E11, Buchungsnummer fehlt | Text angepasst, Buchungsnummer ergänzt (E46) |
| Q17 | Popup-Mechanik und Ort der Komponente | `src/shared/ui/modal.ts`, `<dialog>`, genau ein Ausgang (V16) |
| Q18 | Extra-Zeile sichtbar oder nur im Code? | Bausteine bleiben, Zeile wird **nicht gerendert** (V16) |
| Q19 | Pflichtfelder und Absende-Button | Button aktiv, Prüfung beim Klick; Gästezahl verpflichtend; Datenschutz bleibt Text (V16) |
| Q20 | Buchungshorizont im Kalender | vorwärts kappen, Grenze aus `hotels.booking_horizon_days` (V14) |
| Q21 | Auswahl bei geänderter Gästezahl | *ersetzt durch Q27* |
| Q22 | RLS der neuen Tabelle | *präzisiert in Q28/Q30* |
| Q23 | Commit-Schnitt | *ersetzt durch Q29* |
| Q24 | Eine Kategorie mit Menge, oder mehrere Kategorien je Vorgang? | **mehrere Kategorien**, `p_positions jsonb` (E44) |
| Q25 | Gästezahl pro Zimmer oder pro Reise? | **pro Zimmer** (E45) |
| Q26 | Umsetzung der Zimmerauswahl | Mengenwähler je Karte, Obergrenze 8 Zimmer (V16) |
| Q27 | Auswahl bei geändertem Zeitraum/geänderter Gästezahl | Zeitraum behalten, Mengen zurücksetzen, Hinweis zeigen (V16) |
| Q28 | Wer darf die Rechnungsadresse lesen und ändern? | Kunde selbst **und** Mitarbeitende (E43) |
| Q29 | Commit-Schnitt mit Positionen | **fünf Commits** (V17) |
| Q30 | „Ändern dürfen" gegen „eine Buchung ist ein Vertrag" | Ändern nur auf **unbenutzten** Adressen, auch für Staff (E43) |

**Zwei Fragen haben eine frühere Antwort umgeworfen** — das ist der Ertrag der Runde, nicht ihr
Makel: Q24 hat Q12 („`p_rooms` fest auf 1") kassiert, und Q30 hat gezeigt, dass Q28 und Q9 sich
widersprachen. Beide Widersprüche wären sonst als Code entstanden und erst beim Debuggen aufgefallen.

### Vorgehensentscheidungen V8–V18

| #   | Entscheidung | Begründung in Kurzform |
| --- | ------------ | ---------------------- |
| **V8** | `pnpm db:types` erzeugt `src/shared/types/database.types.ts`; Client als `createClient<Database>`. DB-nahe Typen werden **abgeleitet** (`Database['public']['Functions'][…]['Returns'][number]`, `Tables<'room_types'>`), reine View-Typen (`RoomCard`, `RoomAmenity`, `RoomCardAvailability`) bleiben handgeschrieben. `post.interface.ts` fällt weg. | Phase 8.3: handgeschriebene Tabellentypen driften. View-Typen sind keine Tabellen und driften nicht — sie pauschal mitzugenerieren gäbe es gar nicht. |
| **V9** | Drei Dateien unter `src/shared/services/`: `availability.service.ts` (`availability_calendar`, `search_availability`), `booking.service.ts` (`create_booking`), `roomTypes.service.ts` (Stammdaten, Bild-URLs, Hoteldaten). **`supabase` wird außerhalb von `services/` nicht mehr importiert** — auch nicht für `getPublicUrl`. **Stand 2026-10-28:** Umgesetzt mit anderem Zuschnitt: `catalog.service.ts` (alle Lesezugriffe der Buchungsseite samt `buildRoomCards`), `booking.service.ts` (`create_booking`) und `posts.service.ts` (Kurs-Spike, E36). Die Regel selbst gilt unverändert. | Phase 8.4 verlangt es. Eine Regel mit einer Ausnahme für „nur schnell die Bild-URL" ist nach einer Woche keine Regel mehr. Kalender und Zimmerliste lesen dieselben Stammdaten, deshalb ein Katalog-Service statt zweier Dateien, die sich gegenseitig bräuchten. |
| **V10** | `bookingState` wird der vollständige Buchungsentwurf (Zeitraum, Belegung, Mengen je Kategorie, Kontakt- und Rechnungsdaten). `this.guests` verlässt die View. **Kein** `sessionStorage`. | Sonst muss die Zusammenfassung ihre Werte aus zwei Quellen zusammenklauben. Gegen Persistenz spricht nicht der Aufwand, sondern die Fehlerklasse: ein wiederhergestellter Entwurf mit abgelaufener Verfügbarkeit. |
| **V11** | Es bleibt **eine** Seite `/buchung`. `BookingStep` wird Fortschrittsanzeige und Sprungziel, kein Router-Konzept. | Der Kommentar in `bookingState` beschreibt eine Absicht, das Markup eine Tatsache — und die Tatsache ist fertig gebaut und entspricht dem Entwurf. |
| **V12** | ~~**Vorerst keine Tests** für die Frontend-Seite; werden später nachgezogen.~~ **Nachgezogen (Stand 2026-10-28):** `pnpm vitest run src` prüft 210 Fälle in 15 Dateien: die Fachlogik (`roomQuantity`, `services`, `breakfast`, `summary`, `address`, `messages`, `domain/calendar` samt E29-Regel, `domain/validation`, `domain/draft`), den Store (`bookingState`), die Services (`catalog.service` samt `buildRoomCards`, `booking.service` samt Ablehnungs-Parser), `format` und `escapeHtml`. `pnpm test:db` deckt die RPCs weiter ab, inzwischen auch Adressen (E50/E51) und Zusatzleistungen. Ungetestet bleibt die View selbst (`Booking.ts`, Templates): sie ist nur im Browser geprüft. | Ausdrücklich so entschieden (Q7). Dass die Tests ohne Umbau nachgezogen werden konnten, ist der Ertrag von V16, letzter Punkt: Die Regeln waren schon eigenständige Funktionen. |
| **V13** | Die Rechnungsadresse kommt als **fünf Skalarparameter** in `create_booking`, nicht als `jsonb`. | Skalare erscheinen in den generierten Typen benannt und typisiert. Das `jsonb` aus E44 ist kein Gegenbeispiel: eine Liste variabler Länge lässt sich nicht als Skalare ausdrücken, eine feste Adresse schon. |
| **V14** | Kalender: **einmal** der ganze Horizont je Belegungskombination, im Speicher gecacht (Schlüssel `${adults}-${children}`); Nachladen nur bei geänderter Belegung. Vorwärtsblättern endet bei `hotels.booking_horizon_days`. | 365 Zeilen sind für Postgres nichts, und das Blättern wird sofort. Monatsweises Nachladen macht jeden Monatswechsel zu einem Ladezustand — die Variante, die man später wieder ausbaut. Die Horizontgrenze kommt aus den Stammdaten, nicht als Konstante ins Frontend (E30). |
| **V15** | `bookingService.createBooking()` liefert `{ ok: true, data } \| { ok: false, error: { code, date, roomTypeId, message } }`. Lesezugriffe **werfen** weiterhin. Der Service parst `error.details` als JSON und fällt bei unparsbarem Inhalt auf `error.message` zurück. | Eine ausgebuchte Nacht ist ein erwartetes Ergebnis, kein Ausnahmefall — und die Oberfläche braucht `datum` und Kategorie, um den Hinweis an der richtigen Stelle zu zeigen (E31). Bei Lesezugriffen gibt es keine fachliche Ablehnung, nur kaputte Infrastruktur. |
| **V16** | Oberfläche: Mengenwähler je Zimmerkarte (0 bis `min(rooms_free, 8 − bereits gewählte)`), Hervorhebung ab Menge > 0, Auswahlleiste mit Summe; Bestellzeilen je Kategorie mit Menge > 0; Absende-Button immer aktiv mit Prüfung beim Klick; Gästezahl verpflichtend; Datenschutzhinweis bleibt Text; Extra-Angebot-Zeile wird nicht gerendert; Bestätigung über `src/shared/ui/modal.ts` (`<dialog>`, genau ein Ausgang). Wählbarkeits- und Zusammenführungsregeln werden als **eigenständige Funktionen** herausgezogen. | Details und Begründungen in Phase 9/9b. Das Herausziehen der Regeln passiert trotz V12 — es kostet nichts und ist die Voraussetzung dafür, dass die Tests später ohne Umbau nachgezogen werden können. |
| **V17** | ~~**Fünf Commits**~~ auf `verbindung-ui-zu-datenbank`, jeder für sich lauffähig (anders als die Phasen 1–7). Danach ein Tagebuch-Eintrag. **Stand 2026-10-28:** Es sind deutlich mehr Commits geworden, weil E47–E51 und das Review (`docs/reviews/2026-09-30_verbindung-ui-zu-datenbank.md`) dazwischenkamen. Geblieben ist „jeder Commit lauffähig“ und der Tagebuch-Eintrag. | Siehe „Commit-Schnitt" unten. Der Tagebuch-Eintrag, weil dieser Branch drei Entscheidungen enthält, die man aus Migrationen nicht rekonstruiert (V7). |
| **V18** | Der lokale Admin entsteht in `supabase/seed.sql` (`auth.users` + `auth.identities` + `staff_members`) mit `admin@karawanken-hof.local` / `admin-lokal-1234`. Dokumentiert in `.env.example` als `LOCAL_ADMIN_EMAIL`/`LOCAL_ADMIN_PASSWORD` (ohne `VITE_`) und in der Projekt-README. Die Tests lesen die Werte aus der `.env`. **Nie** `supabase db push --include-seed`. | Bekannte, feste Zugangsdaten sind lokal ein Komfort und in der Cloud ein offenes Tor. `seed.sql` läuft nur bei `db reset`. Diese Grenze wird hier und in Phase 10 ausdrücklich festgehalten, damit sie keine Annahme bleibt (E35, E53). |

### Commit-Schnitt

| # | Inhalt | Phase |
| - | ------ | ----- |
| 1 | Migration `billing_addresses` samt RLS und `billing_address_in_use()` | 7b |
| 2 | Migration `create_booking` neu: Positionen **und** Rechnungsadresse in einem Schritt | 7b |
| 3 | Typen generieren, Service-Schicht, bestehende Zugriffe umziehen — **Verhalten unverändert** | 8 |
| 4 | Kalender aus `availability_calendar`, E29-Regel, Horizont-Kappung | 9 |
| 5 | Mengenwähler, Checkout, `create_booking`, Bestätigungs-Popup | 9b |

Commit 2 fasst beide Änderungen an `create_booking` zusammen, weil beide dieselbe Funktion ersetzen —
zwei `drop`/`create`-Runden hintereinander helfen niemandem.

> **Nachtrag 2026-10-28 — tatsächlicher Schnitt.** Die Tabelle oben ist der Plan vom 2026-09-09.
> Umgesetzt wurde in dieser Reihenfolge (Commits auf `verbindung-ui-zu-datenbank`):
>
> | Plan | Tatsächlich | Commit(s) |
> | ---- | ----------- | --------- |
> | 1 | `customer_addresses` statt `billing_addresses` (E50), siehe Phase 7b | `04be98d` |
> | 2 | in **drei** Schritten: Positionen + Gesamtbelegung (E44, E48), Leistungen je Vorgang (E49), Adressen (E51). Die Begründung „nur eine `drop`/`create`-Runde“ hielt nicht, weil E48–E51 erst nach Commit 2 entschieden wurden. | `f959c92`, `5cdbbc9`, `04be98d` |
> | 3 | Service-Schicht und Store in Etappen über das Review (D4–D7), generierte Typen zuletzt (F1, F2) | `d04fce0` … `17a26ff` |
> | 4 | Kalender aus `availability_calendar`, E29-Regel, Horizont (F3) | `8276f2b` |
> | 5 | Mengenwähler vorgezogen (`2e05149`), Checkout und Buchen (`2900cdf`, `bb243ce`), Auswahlleiste (F4) und Ablehnungshinweise (F5) zuletzt | `2e05149` … `006ce87` |
>
> Phase 8 kam damit **nach** 9b statt davor. Das Risiko, das die geplante Reihenfolge vermeiden
> sollte – Oberfläche gegen untypisierte Zugriffe –, hat sich gezeigt: Erst der typisierte Client
> fand `p_services` (readonly) sowie `p_phone`/`p_billing_company` (`null` statt weglassen).

> **Nachtrag 2026-09-16 — Mengenwähler vorgezogen (Grilling-Runde 9).** Der Mengenwähler aus
> Phase 9b, Punkt 1 ist **vor** den Commits 1–4 umgesetzt worden, als eigener Commit auf demselben
> Branch. Er ist ohne Migration, Typen und Service-Schicht lauffähig, und die Commits 3 und 4
> fassen sein Markup nicht an. Frontend-only heißt hier wörtlich: die Mengen stehen in
> `bookingState` (erster Schritt von V10, geschlüsselt nach `room_type_id`), aber noch in keinem
> Aufruf — `create_booking` bekommt sie erst mit Commit 2 und 5. Mitgeliefert sind auch Punkt 1
> von V16.6 (Abgleich der Mengen nach jeder neuen Suche) und die Hervorhebung gewählter Karten;
> Auswahlleiste (9b.2) und Bestellzeilen (9b.4) bleiben bei Commit 5.
>
> **Mitgezogen: die Belegung ist verpflichtend** (V16.7, vorgezogen aus Phase 9b, Punkt 7).
> `DEFAULT_ADULTS`/`DEFAULT_CHILDREN` sind entfernt — ohne gewählte Erwachsenenzahl läuft
> `search_availability` nicht, es gibt also keinen Preis, keinen Restbestand und keinen Wähler,
> und der `weiter`-Knopf des Kalenders bleibt gesperrt. Pflicht ist allein die Erwachsenenzahl
> (Auswahl ab 1); ein leeres Kinderfeld **ist** „keine Kinder" — das ist keine geratene Belegung,
> sondern die Abwesenheit von Kindern, weshalb die frühere 0-Option im Kinderfeld entfallen ist.
> Der Hinweis am Feld erscheint erst, sobald der Zeitraum steht.
>
> Die Obergrenze bleibt bei **8** Zimmern (`MAX_ROOMS_PER_BOOKING` in
> `src/views/BookingView/roomQuantity.ts`) — eine abweichende Zahl in der Oberfläche wurde
> erwogen und verworfen, weil der Gast die Ablehnung sonst erst beim Absenden erfährt. Mit dem
> Minimalseed (8 Zimmer in 3 Kategorien, V4) kann die Grenze nie greifen; sie ist trotzdem
> umgesetzt, weil der Seed nicht die Regel ist.

---

## Phase 1 — Werkzeuge und Projektgerüst (E7, E35)

**Ziel:** Schema als Code, lokal reproduzierbar, ohne die Cloud-Instanz anzufassen.

1. Supabase CLI als Dev-Dependency (nicht global — sonst hat jede Maschine eine andere Version):
   `pnpm add -D supabase`
2. `pnpm supabase init` → erzeugt `supabase/config.toml`
3. `pnpm supabase start` → lokale Postgres-Instanz in Docker
4. Skripte in `package.json` ergänzen:
   `db:start`, `db:stop`, `db:reset` (`supabase db reset` — spielt alle Migrationen + Seed neu ein),
   `db:diff`, `db:types` (`supabase gen types typescript --local`)
5. Umgebung trennen (E35):
   - `git rm --cached .env`, `.env` in `.gitignore` aufnehmen
   - `.env.example` committen — mit den **lokalen** Werten (`http://127.0.0.1:54321` + der lokale
     anon key; beide sind bei Supabase auf jeder Maschine identisch und kein Geheimnis)
   - `.env` lokal auf die Werte der lokalen Instanz setzen; `pnpm dev` zeigt ab jetzt **nicht** mehr
     auf die Cloud (V2)
   - `src/shared/services/supabase.ts` auf `import.meta.env` umstellen
   - Der Service-Role-Key heißt `SUPABASE_SERVICE_ROLE_KEY` — **ohne** `VITE_`-Präfix
6. Testgerüst anlegen (E34): `pnpm test:db` als eigenes Skript, eigene Vitest-Config, zwei Clients
   (Service-Role für Fixtures, anon für RLS). `pnpm test` bleibt unverändert und darf **nie** Docker
   voraussetzen.

**Zu Schritt 5, damit keine Verwirrung entsteht:** Der publishable/anon key ist **kein Geheimnis**
und darf im Browser stehen — das Verschieben in `.env` dient der *Umgebungstrennung* (lokal / Cloud),
nicht der Geheimhaltung. Der Schutz ist RLS (E13), nicht die Verborgenheit des Keys. Die
`VITE_`-Regel schützt dagegen sehr wohl etwas: Vite bündelt jede `VITE_`-Variable in den Browser,
und der Service-Role-Key umgeht RLS vollständig.

**Ab hier ist Docker Projektvoraussetzung** — das gehört ins README des Repos, nicht nur hierher.

**Fertig, wenn:** `pnpm db:reset` fehlerfrei durchläuft, `pnpm dev` gegen die lokale Instanz
funktioniert und `pnpm test` ohne laufendes Docker grün ist.

---

## Phase 2 — Stammdaten (E14, E3, E15, E19, E22)

Eine Migration pro fachlichem Schritt, nicht eine große. Migrationen sind unveränderlich, sobald sie
geteilt sind — ab dann wird nur noch vorwärts migriert.

1. `hotels` + eine Seed-Zeile
2. `room_types` (inkl. `max_occupancy`, `archived_at`)
3. `rooms`
4. `room_type_images` + Storage-Bucket `room-images` (öffentlich lesbar, Schreiben nur `is_staff()`).
   Die Bilddateien selbst kommen über `supabase/scripts/seed-storage.mjs` in den Bucket — SQL kann
   keine Binärdateien hochladen, und ein Reset leert den Storage mit. Das Skript hängt deshalb an
   `pnpm db:reset` und ist idempotent (`upsert`).
5. `room_blocks` inkl. `EXCLUDE`-Constraint
6. Seed (V4, minimal): 1 Hotel mit `booking_horizon_days = 365`, **3** Kategorien, **8** Zimmer.
   Es existieren genau zwei Zimmerbilder (`double-premium.jpg`, `double-suite.jpg`) — die dritte
   Kategorie bleibt bewusst ohne Bild, denn „Kategorie ohne Bild" ist ein Fall, den die UI später
   ohnehin aushalten muss.
7. **RLS jetzt aktivieren (V3)**, nicht erst in Phase 7: `is_staff()` (v1 `false`),
   `current_customer_id()`, `ENABLE ROW LEVEL SECURITY` auf den bereits existierenden Tabellen samt
   Policies. Jede spätere Tabelle bekommt ihre Policies in derselben Migration, in der sie entsteht.
   Phase 7 prüft danach nur noch das Gesamtbild.

**Fertig, wenn:** überlappende Sperrungen für dasselbe Zimmer von der Datenbank **abgelehnt** werden
(Test 1 aus E34 — der Fehler ist das erwartete Ergebnis).

---

## Phase 3 — Preise (E5, E8, E25)

1. `rate_plans` + Seed-Zeile `STANDARD`
2. `room_type_rates` inkl. `daterange`-Generierung und `EXCLUDE`-Constraint
3. `find_rate_gaps(tage int)`
4. Seed: Saisonpreise für die nächsten 12 Monate — deckungsgleich mit
   `booking_horizon_days = 365` (V4), damit keine Lücke entsteht, die nur nach einem Fehler aussieht

**Fertig, wenn:** zwei überlappende Preiszeiträume für dieselbe Kategorie und denselben Rate-Plan
abgelehnt werden (Test 2 aus E34) **und** `find_rate_gaps(365)` eine absichtlich gerissene Lücke
findet.

---

## Phase 4 — Kunden und Buchungen (E4, E11, E16, E20–E23, E26, E27, E32)

1. ~~`citext`-Extension~~ — **entfällt (E32).** Stattdessen: `customers.email_normalized` als
   `GENERATED ALWAYS AS (lower(email)) STORED NOT NULL UNIQUE`
2. `customers`
3. `booking_groups`
4. `bookings` inkl. aller `CHECK`s, generierter `stay`-Spalte und Teil-`EXCLUDE`
5. `booking_nights`
6. `booking_events`
7. `booking_reference`-Generator (8 Zeichen, Alphabet ohne `I O 0 1`, Kollisionsbehandlung)
8. `is_blocking_status(text)` — `IMMUTABLE`
9. Indizes aus `schema.md`, Abschnitt 5

**Fertig, wenn:** zwei Buchungen mit **demselben zugewiesenen Zimmer** und überlappendem Zeitraum
abgelehnt werden, eine Buchung mit `status = 'cancelled'` ohne `cancelled_at` abgelehnt wird, und
eine Buchung mit Abreise = Anreise der nächsten **akzeptiert** wird (Test 3 aus E34, der halb-offene
Fall aus E8/E29 — er ist der wichtigste in diesem Satz).

---

## Phase 5 — Verfügbarkeit (E17, E18, E24, E28, E29, E30)

1. `availability_calendar(von, bis, erwachsene, kinder, kategorie?)` → eine Zeile **pro Nacht**
2. `search_availability(anreise, abreise, erwachsene, kinder)` → eine Zeile **pro Kategorie**
   (Minimum über den Zeitraum + Gesamtpreis)
3. Beide `SECURITY DEFINER`, fixiertes `search_path`, `EXECUTE`-Rechte gezielt vergeben
4. Sperrgründe zweistufig: feine Codes nur bei `is_staff()`, sonst generisch

**Kapazitätsformel und Tagessemantik: siehe `schema.md`, Abschnitt 3.** Nicht neu erfinden.

**Fertig, wenn diese vier Fälle stimmen:**

| Testfall | Erwartung |
| --- | --- |
| Kategorie mit 3 Zimmern, 3 blockierende Buchungen in einer Nacht | `rooms_free = 0`, Grund `ausgebucht` |
| dieselbe Nacht, eine Buchung storniert | `rooms_free = 1` |
| ein Zimmer der Kategorie an dieser Nacht gesperrt | `rooms_free` um 1 kleiner (E18) |
| Nacht ohne Preiszeile | nicht buchbar, Grund `kein_preis` — **nicht** Preis 0 (E25). Test 4 aus E34 |

Zusätzlich: anonyme Aufrufe erhalten **niemals** `kein_preis`/`zu_klein`, sondern den generischen
Grund (E28), und Anfragen jenseits `booking_horizon_days` liefern `ausserhalb_horizont` (E30).

---

## Phase 6 — Buchen (E6, E10, E21, E26, E31, E32, E33)

1. `create_booking(...)` nach dem Ablauf in `schema.md`, Abschnitt 3 — der Advisory-Lock ist
   **hotelweit** (`hashtext('booking:' || hotel_id)`), nicht pro Kategorie (E33)
2. Strukturierter Fehler: Code + Datum + Grund (E31)
3. Mehrere Zimmer: `booking_groups`-Zeile + *n* `bookings` in **einer** Transaktion
4. `booking_nights` aus den Saisonpreisen einfrieren
5. `booking_events`-Eintrag `created`

**Fertig, wenn:** ein Nebenläufigkeitstest zwei gleichzeitige Buchungen auf das **letzte** Zimmer
abfeuert und **genau eine** gewinnt, während die andere einen strukturierten Fehler bekommt
(Test 5 aus E34). Dieser Test ist der Kern von E10 — ohne ihn ist die Entscheidung nur behauptet.

Zusätzlich: eine zweite Buchung mit derselben E-Mail in **anderer Schreibweise** erzeugt **keinen**
zweiten Kundendatensatz (E26/E32), und der eingefrorene Preis bleibt unverändert, nachdem die
Saisonpreise anschließend geändert wurden (Test 6 aus E34 — der Test, der beweist, dass eine Buchung
ein Vertrag ist).

---

## Phase 7 — RLS: Abnahme des Gesamtbilds (E13)

Mit **V3** ist RLS bereits seit Phase 2 aktiv, und jede Tabelle hat ihre Policies in derselben
Migration bekommen, in der sie entstand. Phase 7 aktiviert also nichts mehr — sie **prüft** und
schließt die Lücken, die beim schrittweisen Bauen entstanden sind.

Die Prüfung ist als Funktion umgesetzt und nicht als Checkliste (E40): `rls_audit()` meldet
Tabellen ohne RLS, Tabellen ohne jede Policy, Policies mit direktem `auth.uid()`,
`SECURITY DEFINER` ohne fixiertes `search_path`, interne Funktionen mit `EXECUTE` für `anon`, nicht
entzogene Rechte auf `booking_events` und Schreib-Policies auf `bookings`. **Keine Zeilen =
bestanden** — und die Prüfung gilt auch für Tabellen, die es heute noch nicht gibt.

1. `rls_audit()` anlegen und gegen absichtliche Verstöße gegenprüfen (eine Prüffunktion, die nie
   etwas findet, ist nicht von einer kaputten zu unterscheiden)
2. Befunde abarbeiten, bis die Funktion null Zeilen liefert
3. Verhaltensprobe zusätzlich zur Katalogprüfung: die Katalogabfrage sagt, dass die Regeln **da**
   sind, die Verhaltensprobe sagt, dass sie **wirken**

**Fertig, wenn:** ein anonymer Client `select * from bookings` mit **0 Zeilen** (nicht mit einem
Fehler) beantwortet bekommt und ein direktes `insert into bookings` abgelehnt wird — Buchen geht nur
über die RPC.

**Der Satz, der hierher gehört (E35):** In v1 gibt `is_staff()` hart `false` zurück. Damit läuft
alles Administrative über den Service-Role-Key, der **nie** in den Browser darf. Der Tag, an dem
jemand ihn ins Frontend legt, weil „der Admin-Bereich sonst nicht geht", ist der Tag, an dem RLS
wertlos wird. Der Ausweg ist dann nicht der Key, sondern der Seam aus E13: `is_staff()` an genau
einer Stelle ändern.

---

## Phase 7b — Schema-Nachträge für die Buchungsseite (E43, E44, E48–E51) — umgesetzt

**Ziel:** Alles, was die Oberfläche braucht und im Schema noch fehlt — als Migrationen, vorwärts.
Die Migrationen der Phasen 1–7 werden **nicht** angefasst; sie sind geteilt und damit unveränderlich.

> **Umgeschrieben am 2026-10-28.** Ursprünglich stand hier eine Tabelle `billing_addresses` nach E42
> mit einer Funktion `billing_address_in_use()` in der UPDATE-Policy. E50 hat die Tabelle durch
> `customer_addresses` ersetzt (Sitz- **und** Rechnungsadresse), E51 die Policy-Sperre durch einen
> Trigger (auch der Service-Role-Key kann eine benutzte Adresse nicht mehr ändern). Die alte Fassung
> steht in der Git-Historie dieser Datei.

### Commit 1 — `customer_addresses` (E50, E51)

Umgesetzt in `20260926101000_customer_addresses.sql`:

1. Tabelle `customer_addresses` nach E50: `customer_id` (`on delete restrict`), `kind in ('residence',
   'billing')`, `company` (nur bei `billing`), `street`, `house_number`, `postal_code`, `city`,
   `country_code` (`is_supported_country()`: AT/DE/CH/IT/SI), `archived_at`, die generierte Spalte
   `match_key` (`address_match_key()`), Zeitstempel + `set_updated_at`-Trigger wie überall.
2. Zwei Unique-Indizes: höchstens **eine aktive Sitzadresse** je Kunde (partiell, `archived_at is
   null`) und jede Adresse je Kunde und Art nur **einmal** (`customer_id, kind, match_key`) — die
   Grundlage der Wiederverwendung in `create_booking`.
3. Trigger `guard_customer_address_update` statt `billing_address_in_use()` (E51.3): Sobald eine
   Buchung auf die Adresse zeigt, ist ihr Inhalt unveränderlich, **Archivieren** bleibt erlaubt. Der
   Trigger gilt für jede Rolle, eine Policy hätte der Service-Role-Key umgangen.
4. RLS nach E43: `select` und `update` für den Kunden selbst und Mitarbeitende, **kein** `insert`,
   **kein** `delete`. Angelegt wird nur in `create_booking`.
5. `bookings.residence_address_id` (Pflicht als `CHECK … NOT VALID`, weil Altbuchungen keine Adresse
   haben) und `bookings.billing_address_id` (nullable), beide als zusammengesetzte Fremdschlüssel
   `(adresse, customer_id)` (E51.1–2).

**Fertig, wenn:** `rls_audit()` weiterhin **null Zeilen** liefert. Die Prüffunktion aus Phase 7 gilt
ausdrücklich auch für Tabellen, die es damals noch nicht gab — das war der erste Ernstfall.
Zusätzlich `supabase/tests/customer-addresses.spec.ts` (Review E4): `ungueltige_adresse`, „alles
oder nichts“ bei der Rechnungsadresse, Wiederverwendung über `match_key`, der Trigger und die
zusammengesetzten Fremdschlüssel.

### Commit 2 — `create_booking` neu

1. Alte Funktion `drop`en (Signaturwechsel, keine Überladung — E44).
2. Neue Signatur: `p_positions jsonb`, `p_check_in`, `p_check_out`, `p_adults`, `p_children`,
   `p_email`, `p_first_name`, `p_last_name`, `p_phone`, dazu die fünf Adressparameter aus V13.
3. Eingaben prüfen, bevor irgendetwas passiert: `p_positions` ist ein nicht-leeres Array, jede
   Position hat `room_type_id` (uuid) und `rooms >= 1`, **keine Kategorie doppelt**, Summe der Zimmer
   ≤ 8. Verstöße → `reject_booking('ungueltige_belegung', p_check_in)`.
4. Advisory-Lock **unverändert** hotelweit (E33) — er deckt jetzt alle Positionen mit ab. Das
   Hotel wird über die **erste** Position ermittelt; Positionen aus verschiedenen Hotels sind ein
   Eingabefehler, kein Anwendungsfall (E14).
5. Prüfschleife pro Position × Nacht wie bisher, mit derselben Reihenfolge der Gründe
   (`vergangenheit` → `ausserhalb_horizont` → `zu_klein` → `ausgebucht` → `kein_preis`). Die
   Belegung `p_adults`/`p_children` gilt **pro Zimmer** (E45) und damit für jede Position gleich.
6. `reject_booking` um `room_type_id` im `DETAIL`-JSON erweitern (E44, Preis-Absatz) — die Oberfläche
   muss wissen, an welcher Karte sie den Hinweis zeigt.
7. Rechnungsadresse anlegen: **nach** dem Kunden-Upsert, **vor** den Buchungen, in derselben
   Transaktion. Keine Wiederverwendung bestehender Adressen — in v1 kann der Gast seine vorhandenen
   ohnehin nicht sehen (E43).
8. `booking_groups`-Zeile anlegen, sobald **insgesamt** mehr als eine Buchung entsteht — also auch
   bei zwei Positionen mit je einem Zimmer. Die bisherige Bedingung `p_rooms > 1` reicht nicht mehr.
9. Rückgabe: `booking_group_id`, `bookings[]` (unverändert je Zimmer), `nights`,
   `total_amount_cents` als **Summe über alle Positionen** — die bisherige Formel `v_total * p_rooms`
   ist mit Positionen falsch.
10. `revoke`/`grant`/`comment` neu setzen. Beim `drop` gehen sie mit verloren; das lautlos zu
    vergessen hieße, dass `anon` nicht mehr buchen kann.

**Fertig, wenn:** die Tests aus `supabase/tests/create-booking.spec.ts` auf die neue Signatur
angepasst grün sind — **einschließlich** des Nebenläufigkeitstests (E39, „mehr als zwei gleichzeitige
Anfragen"). Zusätzlich zwei neue Fälle: eine Buchung über **zwei** Kategorien erzeugt **eine** Gruppe
und zwei Buchungen mit korrekter Summe, und eine Position, deren Kategorie ausgebucht ist, lehnt den
**ganzen** Vorgang ab — inklusive der anderen, verfügbaren Position. Das ist der Sinn von „eine
Transaktion".

> **Achtung bei Commit 2:** Hier wird die Funktion angefasst, an der die Kernaussage von E10 hängt.
> Wer den Nebenläufigkeitstest nach dem Umbau nicht laufen lässt, hat die Entscheidung nur noch
> behauptet.
>
> **Nachtrag 2026-09-23 — Commit 2 ohne Rechnungsadresse, dafür mit E48.** Die Positionen (Punkte
> 1–6, 8–10) sind in `20260923101000_occupancy_total.sql` umgesetzt, zusammen mit der Belegung als
> Gesamtzahl (E48, revidiert E45 — Punkt 5 oben gilt damit nicht mehr). Punkt 7 und damit Commit 1
> (`billing_addresses`) stehen noch aus; `create_booking` wird dafür noch einmal ersetzt. Die
> Nebenläufigkeitstests sind nach dem Umbau gelaufen und grün.
>
> **Nachtrag 2026-09-26 (E51) — Punkt 7 umgesetzt.** `20260926102000_create_booking_addresses.sql`
> ersetzt `create_booking` ein weiteres Mal: elf Skalarparameter für Sitz- und optionale
> Rechnungsadresse (V13), `ungueltige_adresse` als neue Ablehnung, Wiederverwendung über `match_key`
> statt „keine Wiederverwendung“ (E51.5) und „neueste gewinnt“ für Name und Telefon (E51.6). Phase 7b
> ist damit abgeschlossen.

---

## Phase 8 — Typen und Service-Schicht (V8, V9, V10, V13, V15)

**Ziel:** Die Naht zwischen Datenbank und Oberfläche entsteht. **Das Verhalten der Seite ändert sich
in dieser Phase nicht** — wer am Ende einen Unterschied im Browser sieht, hat zu viel gemacht.

1. `pnpm db:types` → `src/shared/types/database.types.ts`; `supabase.ts` auf
   `createClient<Database>(…)` umstellen.
2. `room.interface.ts` aufteilen (V8): `RoomAvailability`, `RoomTypeDetail`, `RoomTypeImage` werden
   Ableitungen aus `Database`; `RoomCard`, `RoomCardAvailability`, `RoomAmenity` bleiben, wo sie sind
   — sie beschreiben die Karte, nicht die Tabelle. `post.interface.ts` fällt weg, `Posts.ts` und
   `SinglePost.ts` ziehen mit.
3. Service-Schicht anlegen (V9):
    - `roomTypes.service.ts` — Kategorien samt Bildern, öffentliche Bild-URLs, Hotelstammdaten
      (`check_in_time`, `check_out_time`, Adresse, `booking_horizon_days` für V14/Phase 9).
    - `availability.service.ts` — `availability_calendar`, `search_availability`.
    - `booking.service.ts` — `create_booking` mit dem Result-Union aus V15, handgeschriebenem
      Eingabetyp für `p_positions` und einer schmalen Laufzeitprüfung des `jsonb`-Ergebnisses
      (E44: die generierten Typen sagen dazu nur `Json`).
4. `Booking.ts`, `Posts.ts`, `SinglePost.ts` auf die Services umstellen. Danach findet
   `grep -rn "from.*services/supabase" src/ --include=*.ts | grep -v "src/shared/services/"`
   **nichts** mehr. Diese Zeile ist die Prüfung, nicht der gute Vorsatz.
5. `bookingState` zum vollständigen Entwurf ausbauen (V10): Zeitraum, Belegung, Mengen je Kategorie,
   Kontakt- und Rechnungsdaten. `this.guests` wandert aus der View hinein. `isStepComplete(2|3)`
   bekommt endlich eine echte Bedingung.

**Fertig, wenn:** `pnpm build` (also `tsc`) durchläuft, `pnpm lint` grün ist, die Seite sich exakt
wie vorher verhält — und ein absichtlich in einer Migration umbenanntes Feld nach `pnpm db:types`
einen **Typfehler** erzeugt. Genau das ist der Gegenwert von E7.

> **Nachtrag 2026-10-28 — umgesetzt**, allerdings erst nach Phase 9b (siehe Commit-Schnitt) und
> deshalb nicht „Verhalten unverändert“, sondern als Umbau einer fertigen Seite: Store und Services
> über die Review-Punkte D4–D7, generierte Typen und `posts.service.ts` über F1/F2 (`17a26ff`). Der
> Zuschnitt der Services weicht von Punkt 3 ab (V9, Stand). Das Fertig-Kriterium ist geprüft: Eine
> simulierte Spaltenumbenennung wird zum Typfehler, und die `grep`-Zeile aus Punkt 4 findet nichts.

---

## Phase 9 — Kalender an `availability_calendar` (E24, E28, E29, E30, V14)

1. Kalender aus `availability_calendar` speisen — einmal über den ganzen Horizont je
   Belegungskombination, im Speicher gecacht (V14).
2. **Tagesregel als eigene Funktion** herausziehen, nicht im Render-Zweig verstecken:
   `isSelectableAsCheckIn(night)` = diese Nacht frei; `isSelectableAsCheckOut(night)` = die
   **vorherige** Nacht frei. Welche der beiden gilt, hängt davon ab, ob bereits ein Anreisetag
   gewählt ist. Das Herausziehen passiert trotz V12 (keine Tests jetzt) — es kostet nichts und ist
   die Voraussetzung dafür, dass die Prüfung später ohne Umbau nachgezogen wird.
3. Nicht wählbare Tage durchgestrichen, Tooltip mit Datum und Grund. Für Gäste ist der Grund fast
   immer `nicht_buchbar` (E28/`mask_reason`) — der Text muss also ohne feine Unterscheidung
   auskommen und trotzdem etwas sagen.
4. Vorwärtsblättern bei `hotels.booking_horizon_days` kappen: `canGoNext()` symmetrisch zum
   vorhandenen `canGoPrev()`, Grenze aus den Stammdaten (E30), **nicht** als Konstante im Frontend.
5. Belegungsänderung lädt den Kalender neu; eine dadurch ungültig gewordene Auswahl wird nach der
   Regel aus V16/Phase 9b behandelt.

**Fertig, wenn:** eine ausgebuchte Nacht ihr Datum als **Anreisetag** sperrt und als **Abreisetag**
wählbar lässt. Dieser eine Fall ist die Auszahlung von E8 — stimmt er nicht, verkauft die Seite keine
Anschlussnächte. Zweitens: Der Kalender lässt sich nicht über den Horizont hinaus blättern.

> **Nachtrag 2026-10-28 — umgesetzt** in `8276f2b` (Review F3): `fetchAvailabilityCalendar` und
> `buildNightAvailability` in `catalog.service.ts`, die Tagesregeln in `domain/calendar.ts` mit Tests
> (`calendar.spec.ts`). Abweichung von Punkt 2: `isSelectableAsCheckOut` prüft die **ganze Kette** vom
> Anreisetag bis zur Vornacht, nicht nur die Vornacht — sonst ließe sich ein Zeitraum über eine
> gesperrte Nacht hinweg wählen. Gesperrte Tage tragen `aria-disabled` statt `disabled`, damit der
> Tooltip in allen Browsern erscheint. Beide Fertig-Kriterien im Browser geprüft.

---

## Phase 9b — Zimmerauswahl, Checkout und Buchen (E44, E45, E46, V15, V16)

1. **Mengenwähler** je Zimmerkarte (`−` / Zahl / `+`), Start 0, Obergrenze
   `min(rooms_free, 8 − bereits gewählte Zimmer)`. Nicht buchbare Kategorien zeigen keinen Wähler,
   sondern ihren Grund. Karten mit Menge > 0 werden hervorgehoben.
2. Auswahlleiste unter der Liste („2 Zimmer · 4 Nächte · 1.464 €") mit Sprung zum Checkout.
3. `search_availability` kennt **kein** `p_rooms`: Die Ausgrauung „nur noch 1 Zimmer frei, du willst
   2" rechnet das Frontend aus `rooms_free`. Das ist eine Bequemlichkeit, **keine** zweite Wahrheit —
   verbindlich prüft `create_booking` (Leitsatz 1).
4. Bestellzeilen im Checkout: **eine je Kategorie mit Menge > 0**, gerendert mit dem vorhandenen
   `getOrderRowHtml()`. Damit bekommt auch das Entfernen-Kreuz aus dem Entwurf eine echte Funktion
   (Menge auf 0). Die Zeile „Extra Angebot 23 €" wird **nicht** gerendert (V16): Sie steckt in keiner
   Summe, und eine sichtbare Position, die im Gesamtpreis fehlt, ist ein Rechenfehler vor den Augen
   des Gastes. Bausteine und `ICON_REMOVE` bleiben für die späteren Zusatzleistungen stehen.
5. Zusammenfassung aus echten Daten: Hoteladresse und Uhrzeiten aus `hotels`
   (`check_in_time`/`check_out_time`), Zeitraum und Belegung aus `bookingState`, Preise aus
   `search_availability`. Die Gästezahl wird als **„Gäste pro Zimmer"** beschriftet (E45).
6. **Auswahl invalidieren** (V16/Q27), wenn sich Zeitraum oder Belegung ändern: Zeitraum behalten,
   Mengen dort auf 0 setzen, wo die Kategorie nicht mehr buchbar oder nicht mehr in der Menge
   verfügbar ist, und einen Hinweis über der Liste zeigen („Ihre Auswahl wurde angepasst: Double
   Premium fasst maximal 3 Gäste."). Der Zeitraum ist die teurere Entscheidung des Gastes, die Menge
   die billigere — also fällt die billigere.
7. **Prüfung beim Klick**, nicht per deaktiviertem Button: Pflicht sind Zeitraum, mindestens ein
   Zimmer, Belegung (verpflichtend, kein stiller Suchdefault), Vorname, Nachname, E-Mail sowie
   Straße, Hausnummer, PLZ, Ort, Land der **Wohnadresse** (E51). Die Rechnungsadresse ist optional,
   aber wenn die Checkbox an ist, gilt für sie dasselbe (Firma bleibt optional). Telefon bleibt optional.
   Bei Verstoß: die rote Zeile aus dem Entwurf anzeigen und in das erste ungültige Feld springen.
   Der Datenschutzhinweis bleibt Text — eine echte Einwilligung bräuchte Checkbox **und** eine
   Spalte mit Zeitpunkt und ist ein eigener Vorgang, kein Nebenprodukt.
8. `booking.service.ts` aufrufen und das Ergebnis nach V15 auswerten. Bei Ablehnung: Hinweis am
   Datum **und** an der Kategorie aus dem `DETAIL`-JSON, danach Kalender und Zimmerliste neu laden —
   die Ablehnung heißt, dass sich die Verfügbarkeit geändert hat.
9. Bei Erfolg: `bookingState.reset()`, dann Bestätigung über `src/shared/ui/modal.ts` (`<dialog>` mit
   `showModal()` — Fokusfang und Hintergrundsperre gibt es damit geschenkt). Inhalt nach E46:
   Hirsch-Logo, „Vielen Dank für Ihre Buchung.", „Ihre Buchung ist bestätigt.", „Wir freuen uns auf
   Sie.", **Buchungsnummer**, Zeitraum, Gesamtpreis, Button „zurück zur Homepage". **Genau ein
   Ausgang:** Button, Escape und Klick auf den Hintergrund führen alle zur Router-Navigation nach
   `/`. Jeder Weg, der nur schließt, ließe den Gast auf einem Formular zurück, dessen Buchung bereits
   getätigt ist.
10. Ein Kommentar am geänderten Popup-Satz hält fest, warum er vom Entwurf abweicht und wann er
    zurückkommt (E46).

**Fertig, wenn:** eine Buchung über **zwei** Kategorien durchläuft, das Popup die Buchungsnummer
zeigt, und ein zweiter Versuch auf das **letzte** freie Zimmer eine Ablehnung mit dem richtigen Datum
**und** der richtigen Karte erzeugt.

**Bewusst offen nach dieser Phase:** ~~keine Tests auf der Frontend-Seite (V12)~~ (inzwischen
nachgezogen, siehe V12), keine Bestätigungsmail (E46), keine Belegung je Position (E45), keine
Einwilligung mit Zeitstempel. Alle sind benannt, keine ist versehentlich.

> **Nachtrag 2026-09-16 (E47):** Die **Zusatzleistungen** standen hier ebenfalls als offen. Sie sind
> mit dem Frühstück umgesetzt worden — vorgezogen, weil die Checkbox an der Zimmerkarte hängt und
> damit zu genau dieser Phase gehört. Neu: `services`, `booking_extras`,
> `bookings.extras_amount_cents`/`grand_total_cents`, `create_booking(… p_with_breakfast boolean)`.
> Für die Bestellzeilen (Punkt 4) heißt das: Das Frühstück **wird** gerendert — es steckt jetzt in
> einer Summe, und genau das war die Bedingung, unter der V16 die Zeile „Extra Angebot 23 €"
> zurückgehalten hat.
>
> Offen bleibt an dieser Stelle die **Anbindung des Checkouts** selbst (Punkte 4–9): Die
> Zusammenfassung rechts ist weiterhin die Figma-Attrappe. Die Checkbox schreibt in `bookingState`,
> und `submit()` gibt die Positionen inklusive `withBreakfast` aus — verbunden ist noch nichts.
>
> **Nachtrag 2026-09-26 (E50, E51):** Das Adressformular links ist angebunden, zumindest bis zum
> Entwurf:
>
> - **Aufbau:** „Ihre Daten“ mit Kontaktdaten und **Wohnadresse**. Die Checkbox „Rechnungsadresse
>   weicht von der Wohnadresse ab“ blendet den Block **Rechnungsadresse** mit „Firma / z. Hd.“ ein.
>   Das Land ist ein `<select>` mit AT/DE/CH/IT/SI, vorausgewählt ist AT.
> - **Prüfung** nach Punkt 7 in `address.ts` (`getInvalidFields()`): Fehlende Felder werden per
>   `aria-invalid` rot markiert, das erste bekommt den Fokus, und die rote Zeile erscheint.
> - **Zusammenfassung:** Name und Wohnadresse, dazu die Rechnungsadresse, wenn es eine gibt. Die Werte
>   werden per `textContent` gesetzt, nicht als HTML, weil es Eingaben des Gastes sind.
> - **Platzhalter:** Das Beispiel steht als `placeholder`, nicht als `value`. Es ist **grau**
>   (`placeholder:text-gray-500`) statt in der Schriftfarbe der Eingabe. Mit den Figma-Werten in
>   Eingabefarbe sah ein leeres Formular ausgefüllt aus. Die Beispiele sind kurz genug für die
>   schmalen Felder (PLZ, Hausnummer) und erkennbar erfunden: „Maria Huber“,
>   `maria.huber@beispiel.at`, „Hauptplatz 12a, 9500 Villach“, für die Rechnungsadresse
>   „Beispiel GmbH, Ringstraße 5, 1010 Wien“. „Ihr Vorname“ o. ä. hätte nur die Beschriftung
>   wiederholt und wäre in den schmalen Feldern abgeschnitten worden.
>
> `submit()` gibt Kontaktdaten und Adressen in der Form der `create_booking`-Parameter aus
> (`customer`, `residence`, `billing`). Gebucht wird weiterhin nicht (Punkt 8).
>
> **Nachtrag 2026-09-26 (Punkte 4, 5, 7):** Die Zusammenfassung „Ihre Buchung“ ist keine Attrappe mehr:
>
> - **Hoteladresse und Uhrzeiten** kommen aus `hotels` (`check_in_time`/`check_out_time`), Zeitraum,
>   Zimmer, Frühstück und Leistungen aus `bookingState`, die Preise aus `search_availability`.
> - **Je gewählter Kategorie** ein Block mit Bild, Name und Ausstattung und eine Bestellzeile
>   („2 Zimmer · 2 Nächte“). Dazu kommen Zeilen für Frühstück und Leistungen. Das Entfernen-Kreuz
>   setzt das Zimmer auf 0 bzw. wählt die Leistung ab.
> - **Belegung** als eine Zeile für den ganzen Vorgang („3 Erwachsene, 1 Kind · 2 Nächte“). Seit E48
>   gibt es keine „Gäste pro Zimmer“ mehr, die Beschriftung aus Punkt 5 ist damit überholt.
> - **Summe** in `summary.ts` (`buildOrderLines`, `getOrderTotalCents`): Jede sichtbare Zeile steckt
>   in der Summe. Fehlt einer Zeile der Preis (kein Zeitraum), steht „–“ statt einer Teilsumme.
> - **Prüfung beim Klick** jetzt auch auf Zeitraum, Belegung, mindestens ein Zimmer und genug
>   Betten, mit eigenem Satz je Fall. In das erste Formularfeld springt die Seite nur, wenn das
>   Problem im Formular liegt.
>
> Gebucht wird weiterhin nicht (Punkte 8–9).
>
> **Nachtrag 2026-10-28 — Punkte 2, 8 und 9 umgesetzt, Phase 9b ist abgeschlossen.**
>
> - **Punkt 9** (`bb243ce`): `create_booking` über `booking.service.ts`, bei Erfolg
>   `bookingState.reset()` und das Popup nach E46 über `openModal()` mit Buchungsnummer, Zeitraum und
>   Gesamtpreis; genau ein Ausgang (V16). Der Kommentar aus Punkt 10 steht an
>   `checkout.template.ts`.
> - **Fehlerform nach V15** (Review A2): Nur `P0001` mit `DETAIL`-JSON ist eine Ablehnung, alles
>   andere wirft `BookingFailedError`. Kann die Buchung trotzdem angelegt sein (`outcomeUnknown`),
>   bleibt der Knopf gesperrt, und der Hinweis sagt, dass nicht erneut gebucht werden soll.
> - **Punkt 8** (`006ce87`, Review F5): Bei Ablehnungen, die eine geänderte Verfügbarkeit bedeuten
>   (`nicht_buchbar`, `ausgebucht`, `kein_preis`, `zu_klein`), steht der Hinweis zusätzlich an der
>   Zimmerkarte (`room_type_id`) und am Kalendertag (`datum`, roter Rahmen mit Tooltip); danach
>   werden Kalender (Cache geleert) und Zimmerliste neu geladen.
> - **Punkt 2** (`3ec5315`, Review F4): Auswahlleiste am Ende von Schritt 2 („2 Zimmer · 4 Nächte ·
>   1.464 €“) mit Sprung zu „Ihre Daten“; die Summe ist dieselbe wie in „Ihre Buchung“.
>
> Zum Fertig-Kriterium: Die Ablehnung an Datum und Karte ist im Browser geprüft, allerdings mit einer
> per `room_blocks` nachträglich gesperrten Nacht statt mit einer zweiten Buchung, damit keine Buchung
> liegen bleibt (`booking_events` ist nur anhängbar, E12). Die Buchung über zwei Kategorien samt
> Gruppe und Summe prüft `supabase/tests/create-booking.spec.ts` auf Datenbankebene.

---

## Phase 10 — Erst danach: Cloud

**Entschieden (V2):** Die bestehende Instanz ist ein Wegwerf-Spike. **Kein** `supabase db pull` — die
Migrationshistorie beginnt bei `hotels`. Das war die Entscheidung mit Datenverlust-Potenzial, und sie
ist am 2026-09-02 ausdrücklich freigegeben worden; die Instanz enthält ausschließlich Daten aus dem
`posts`-Tutorial.

1. `pnpm supabase link` gegen das bestehende Projekt (oder ein frisches anlegen)
2. `supabase db push` — die Cloud erhält damit erstmals eine echte Migrationshistorie
3. `posts` kommt per E36 als eigene, letzte Migration mit — nichts weiter zu entscheiden
4. `.env` für die Cloud **nicht** committen (E35); nur `.env.example` ist im Repo
5. **Niemals** `supabase db push --include-seed` (V18): `seed.sql` enthält den lokalen Admin mit
   bekanntem Passwort. Den ersten Admin der Cloud einmalig über das Supabase-Dashboard anlegen, alle
   weiteren Mitarbeitenden über die Edge Function `create-staff-member` (E55)
6. Edge Functions einzeln übertragen: `pnpm supabase functions deploy create-staff-member` (übernimmt
   `verify_jwt = false` aus `config.toml`). `db push` überträgt sie **nicht**

---

## Phase 11 — Mitarbeitende und Rollen (E52–E54, V18) — umgesetzt

> **Stand 2026-12-02: umgesetzt.** Geplant in Grilling-Runde 12 (2026-11-25), umgesetzt in
> Teilschritten (1a–1f, 2, 3a–3c, 4) mit je einem Commit. Abweichungen vom Plan stehen am Ende der Phase.
> Ursprünglich: Begründungen: README E52–E54. Begriffe: [`GLOSSARY.md`](../../GLOSSARY.md).

**Einstieg (Kopiervorlage):**

> Lies `GLOSSARY.md`, `docs/datenbank/README.md` (vor allem E13, E28, E35, E37, E38, E52–E54),
> `docs/datenbank/schema.md` und Phase 11 in `docs/datenbank/umsetzungsplan.md`. Setze Phase 11 um.
> Wenn dir etwas widersprüchlich vorkommt, frag nach, statt zu raten.

**Ziel:** Es gibt Mitarbeitende und Rollen in der Datenbank. Nach `pnpm db:reset` existiert genau ein
lokaler Admin. `is_staff()` entscheidet anhand der Rolle des angemeldeten Benutzers.

**Ausdrücklich nicht in Phase 11:** Admin-Login im Frontend, Routenschutz für `/admin*`, Oberfläche
der Benutzerverwaltung, Edge Function für `auth.admin.*` (später: prüft `is_admin()` des Aufrufers,
dann Service-Role-Key **nur serverseitig**, E35), Fähigkeitsfunktionen und `role_permissions`
(Upgrade-Pfad aus E53), Umstellung der alten Policies auf `(select is_staff())`.

### Branch und Commits

Branch `feature/staff-roles` von `main`. Ein Commit pro Schritt 1–3 (Migration, Seed + Env, Tests),
danach einer für Typen und Doku. Jeder Commit muss für sich `pnpm db:reset` überstehen.

### Schritt 1 — Migration `<datum>101000_staff_members.sql`

Die Reihenfolge innerhalb der Datei ist wichtig, weil die Funktionen die Tabelle brauchen und die
Policies die Funktionen.

1. **`staff_roles`**: `code text primary key`, `label text not null`, `created_at`, `updated_at`
   + Trigger `set_updated_at()`. Seed-Zeilen **in der Migration** (keine Testdaten, sondern
   Stammwerte, die jede Umgebung braucht): `('admin', 'Administration')`,
   `('staff', 'Mitarbeiter:in')`.
2. **`staff_members`**:
   - `id uuid primary key references auth.users(id) on delete cascade`
   - `role text not null references public.staff_roles(code) on update cascade on delete restrict`
   - `first_name text not null`, `last_name text not null`
   - `email text not null`. Kommentar: Anzeige, maßgeblich ist `auth.users` (E52)
   - `is_active boolean not null default true`
   - `created_at`, `updated_at` + Trigger `set_updated_at()`
   - Index auf `role` ist nicht nötig, weil es nur eine Handvoll Zeilen gibt
3. **`current_staff_member_id()`**: `language sql stable security definer set search_path = ''`,
   `select s.id from public.staff_members s where s.id = auth.uid() and s.is_active`.
4. **`is_staff()`** per `create or replace` umstellen: `select public.current_staff_member_id() is
   not null`, jetzt **`security definer`** (E53, Punkt 4). Den Kommentar aus der Foundation-Migration
   per `comment on function` ersetzen („v1: immer false“ stimmt dann nicht mehr).
5. **`is_admin()`**: `security definer`, `set search_path = ''`, `exists (… where id = auth.uid() and
   is_active and role = 'admin')`.
6. Rechte: `revoke all … from public`, danach `grant execute on function` für alle drei an `anon,
   authenticated, service_role`. Policies werden mit den Rechten des Aufrufers ausgewertet.
7. **E-Mail-Synchronisation (E52, Punkt 4):**
   - `staff_members_set_email()` (Trigger `before insert or update`, `security definer`,
     `search_path = ''`): `new.email := (select u.email from auth.users u where u.id = new.id)`.
     Gibt es den Benutzer nicht, scheitert der Insert ohnehin am FK.
   - `sync_staff_member_email()` (Trigger auf **`auth.users`**, `after update of email`,
     `security definer`): `update public.staff_members set email = new.email where id = new.id`.
   - `revoke all … from public, anon, authenticated` für beide Triggerfunktionen.
8. **Unveränderliche `id`:** Im selben `before update`-Trigger oder in einem eigenen Trigger:
   `new.id <> old.id` → Fehler. Ein Profil darf nicht auf ein anderes Konto umgehängt werden.
9. **Schutzregeln (E54):** Triggerfunktion `guard_staff_member_admins()`, `before update or delete`,
   `security definer`, `search_path = ''`:
   - Betroffen ist eine Zeile nur, wenn sie **vorher** ein aktiver Admin war
     (`old.role = 'admin' and old.is_active`) und **danach** keiner mehr ist (Delete, `role` geändert
     oder `is_active = false`). Sonst sofort `return`.
   - **Selbstschutz:** `old.id = auth.uid()` → `raise exception 'eigene_admin_rechte' using errcode
     = 'P0001'`. Ist `auth.uid()` `null` (Seed, `service_role`, Kaskade aus der Edge Function), greift
     das nicht.
   - **Invariante:** `perform pg_advisory_xact_lock(hashtext('staff_members.admins'))`, danach
     zählen: aktive Admins mit `id <> old.id`. Ist das null, dann `raise exception 'letzter_admin'
     using errcode = 'P0001'`.
   - `return` mit `old` bei Delete, sonst mit `new`.
   - Gilt auch für die Kaskade `auth.users` → `staff_members`. Das ist gewollt, denn das Löschen des
     letzten Admin-Kontos scheitert damit.
10. **RLS:**
    - `staff_roles`: `enable row level security`. `select` für `(select public.is_staff())`, `all`
      (insert/update/delete) für `(select public.is_admin())`.
    - `staff_members`: `enable row level security`.
      - `staff_members_select`: `using (id = (select public.current_staff_member_id()) or
        (select public.is_admin()))`
      - `staff_members_insert`: `with check ((select public.is_admin()))`
      - `staff_members_update`: `using ((select public.is_admin())) with check ((select
        public.is_admin()))`
      - `staff_members_delete`: `using ((select public.is_admin()))`
    - **Kein** `auth.uid()` in einer Policy, sonst schlägt `rls_audit()` an (E13).
11. **`rls_audit()` nachziehen** (`create or replace`, komplette Funktion aus
    `20260902121000_rls_audit.sql` übernehmen):
    - Prüfung 3: Den Befundtext auf „statt `current_customer_id()`/`current_staff_member_id()`“
      erweitern.
    - Prüfung 5: Die Liste der internen Funktionen um `staff_members_set_email`,
      `sync_staff_member_email` und `guard_staff_member_admins` ergänzen.
12. **Kommentare** (`comment on`) an Tabellen und Funktionen mit Verweis auf E52–E54, kurz wie in
    den bestehenden Migrationen.

**Bewusst prüfen, nicht nur hoffen (Hinweis aus dem Ticket):** Nach dieser Migration sind die
Staff-Zweige in `mask_reason()`, `availability_calendar()`, `search_availability()` und
`create_booking()` für angemeldetes Personal **aktiv** (Tabelle in E53). An diesen Funktionen
ändert sich nichts. Was sich ändert, ist allein das Ergebnis von `is_staff()`. Die Tests aus
Schritt 3 belegen beide Seiten.

### Schritt 2 — Seed, `.env.example`, README (V18)

1. **`supabase/seed.sql`**, am Anfang (vor den Hotel-Daten), mit fester UUID
   `00000000-0000-4000-8000-00000000a001`:
   - `insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
     email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
     confirmation_token, recovery_token, email_change, email_change_token_new)` mit
     `instance_id = '00000000-0000-0000-0000-000000000000'`, `aud = role = 'authenticated'`,
     `encrypted_password = extensions.crypt('admin-lokal-1234', extensions.gen_salt('bf'))`,
     `raw_app_meta_data = '{"provider":"email","providers":["email"]}'`,
     `raw_user_meta_data = '{}'`. Die vier Token-Spalten bekommen `''` statt `null`, **sonst
     scheitert der Login** in GoTrue mit einem Scan-Fehler auf `NULL`.
   - `insert into auth.identities (id, user_id, provider_id, provider, identity_data,
     last_sign_in_at, created_at, updated_at)` mit `provider = 'email'`, `provider_id` = die
     User-ID als Text, `identity_data = jsonb_build_object('sub', <id>::text, 'email', <email>,
     'email_verified', true)`.
   - `insert into public.staff_members (id, role, first_name, last_name, email)` mit `role =
     'admin'`, Name z. B. „Lokale“ / „Administration“, `email = ''` (der Trigger setzt sie).
   - Kopfkommentar: **nur lokal**, gilt nie für Cloud oder Produktion (E35, V18).
   - Vorher prüfen, ob `pgcrypto` im Schema `extensions` liegt (Supabase-Standard).
2. **`.env.example`**: Block „Lokaler Admin (nur Seed, nur lokal)“ mit `LOCAL_ADMIN_EMAIL=admin@karawanken-hof.local`
   und `LOCAL_ADMIN_PASSWORD=admin-lokal-1234`, **ohne** `VITE_`-Präfix. Das Frontend braucht sie
   nicht, und Vite soll sie nie bündeln. Die eigene `.env` entsprechend ergänzen.
3. **`README.md`** im Projektwurzelverzeichnis: kurzer Abschnitt „Lokaler Admin“ mit den
   Zugangsdaten, dem Hinweis „nur lokal“ und dem Verbot `supabase db push --include-seed` (siehe
   Phase 10).

### Schritt 3 — Tests

1. **`supabase/tests/helpers/clients.ts`**: Funktion `signInClient(email, password)`, die einen
   **frischen** Client (publishable key, `persistSession: false`) erzeugt, ihn per
   `signInWithPassword` anmeldet und zurückgibt. `adminCredentials` aus `LOCAL_ADMIN_EMAIL` und
   `LOCAL_ADMIN_PASSWORD` über das vorhandene `requireEnv`.
2. **`supabase/tests/helpers/fixtures.ts`**: `createAuthUser()` (über
   `serviceClient.auth.admin.createUser`, `email_confirm: true`, zufällige E-Mail unter
   `@test.karawanken-hof.local`) und `createStaffMember(role)` (Auth-Benutzer + Zeile in
   `staff_members` über `serviceClient`). Aufräumen über `auth.admin.deleteUser`, die Kaskade
   entfernt die Zeile. Vorher müssen Admins, die der Test angelegt hat, wieder herabgestuft sein,
   sonst hält die Invariante.
3. **Neu: `supabase/tests/staff-members.spec.ts`**, ein Block je Akzeptanzkriterium:

| # | Fall | erwartet |
| --- | --- | --- |
| 1 | Nach dem Seed: Admins in `staff_members` (über `serviceClient`) | genau **eine** Zeile, `email = LOCAL_ADMIN_EMAIL`, aktiv |
| 2 | Seed-Admin angemeldet: `rpc('is_staff')`, `rpc('is_admin')` | `true`, `true` |
| 3 | anonym: `is_staff`, `is_admin` | `false`, `false` |
| 4 | angemeldeter Gast (Auth-Benutzer ohne `staff_members`-Zeile): `is_staff`, `is_admin` | `false`, `false` |
| 5 | `staff` angemeldet: `is_staff`, `is_admin` | `true`, `false` |
| 6 | deaktivierte:r Mitarbeiter:in (`is_active = false`): `is_staff`, `is_admin` | `false`, `false` |
| 7 | anonym: `select` auf `staff_members` | **0 Zeilen**, kein Fehler |
| 8 | anonym: `insert` in `staff_members` | Fehler (RLS) |
| 9 | angemeldeter Gast: `select` | 0 Zeilen |
| 10 | `staff`: `select` | genau die **eigene** Zeile |
| 11 | `staff`: `insert` einer Zeile | Fehler (RLS) |
| 12 | `staff`: `update` der eigenen `role` auf `admin` und `update` fremder Zeilen | 0 betroffene Zeilen; anschließend über `serviceClient` unverändert. **Achtung:** Ein Update, das RLS ausfiltert, wirft keinen Fehler, deshalb den Zustand prüfen |
| 13 | `staff`: `delete` einer fremden Zeile | 0 betroffene Zeilen, Zeile existiert weiter |
| 14 | Admin: `select` | alle Zeilen |
| 15 | Admin: `insert` für einen bestehenden Auth-Benutzer mit falscher `email` | gelingt; `email` stammt aus `auth.users` |
| 16 | Admin: `update` `role`/`is_active` einer `staff`-Zeile, `delete` einer `staff`-Zeile | gelingt |
| 17 | Seed-Admin stuft sich selbst herab / deaktiviert sich / löscht sich | Fehler `eigene_admin_rechte` |
| 18 | `serviceClient` stuft den Seed-Admin herab, während er der einzige Admin ist | Fehler `letzter_admin` |
| 19 | `serviceClient.auth.admin.deleteUser(seedAdmin)`, während er der einzige Admin ist | scheitert, Admin existiert weiter |
| 20 | zweiter Admin vorhanden: Seed-Admin stuft ihn herab | gelingt (danach zurücksetzen) |
| 21 | Nebenläufigkeit (E54, wie E39): zwei Test-Admins, Seed-Admin vorübergehend über `serviceClient` deaktiviert, beide stufen **gleichzeitig** den jeweils anderen herab | genau **einer** gelingt, der andere bekommt `letzter_admin`; danach Ausgangszustand wiederherstellen |
| 22 | `staff_roles`: `staff` liest, `staff` schreibt, anonym liest | liest / Fehler / 0 Zeilen |
| 23 | E-Mail-Änderung in `auth.users` (über `auth.admin.updateUserById`) | `staff_members.email` folgt |

4. **`availability.spec.ts` ergänzen** (E28/E37, Hinweis aus dem Ticket): An einem Fixture mit einer
   Preislücke (`kein_preis`) liefert `availability_calendar` bzw. `search_availability`
   - für den angemeldeten Seed-Admin den **feinen** Grund und die Zahlen,
   - für anonym und einen angemeldeten Gast weiterhin `nicht_buchbar` ohne Zahlen.
   Damit ist der Staff-Zweig aus E38 erstmals getestet.
5. **`rls-abnahme.spec.ts`**: Muss ohne Änderung grün bleiben. `rls_audit()` liefert keine Zeilen.

### Schritt 4 — Typen, Prüfungen, Doku

1. `pnpm db:reset`, dann `pnpm db:types`. `src/shared/types/database.types.ts` wird **nicht** von
   Hand geändert. Neu sind `staff_members`, `staff_roles`, `is_admin` und `current_staff_member_id`.
2. `pnpm test:db`, `pnpm test`, `pnpm build`, `pnpm lint`. Alles muss ohne Fehler durchlaufen.
3. Doku nachziehen:
   - `schema.md`: Den Abschnitt „geplant (Phase 11)“ in den Normalbestand übernehmen.
   - README: E52–E54 als „umgesetzt“ markieren, Eintrag in der Änderungshistorie.
   - Diesen Phasenkopf auf „umgesetzt“ setzen.
   - `CLAUDE.md`: Abschnitt „Admin-Bereich“ (Rollen existieren in der DB, Frontend-Login noch
     nicht) und Hinweis zu `is_staff()`/`is_admin()` unter „Supabase“.

**Fertig, wenn** die Akzeptanzkriterien des Tickets erfüllt sind:

- [x] `pnpm db:reset` läuft fehlerfrei, danach gibt es genau einen Admin
- [x] Admin-Zugangsdaten → `is_staff()` und `is_admin()` sind `true`
- [x] anonym und angemeldeter Nicht-Mitarbeiter → beide `false`
- [x] anonym: `select` auf `staff_members` liefert 0 Zeilen, `insert` wird abgelehnt
- [x] `staff` ohne Admin-Rolle kann Profile nicht anlegen, ändern oder löschen und keine Rolle ändern
- [x] der letzte aktive Admin kann nicht herabgestuft, deaktiviert oder gelöscht werden
- [x] `rls_audit()` liefert keine Zeilen
- [x] bestehende DB-Tests grün, neue Tests unter `supabase/tests`
- [x] `database.types.ts` neu generiert, `pnpm build` und `pnpm lint` fehlerfrei

**Ergebnis 2026-12-02:** `test:db` 174 Tests grün (vorher 148), `pnpm vitest run` 241, `build` und
`lint` fehlerfrei. Die Schutzregeln sind per Mutation gegengeprüft: ohne Trigger werden die Fälle
17–21 rot, ohne Advisory-Lock (mit vergrößertem Zeitfenster) Fall 21, mit `is_staff()` = fest
`false`/`true` die Staff- bzw. Masken-Fälle in `availability.spec.ts`.

**Abweichungen vom Plan (bewusst):**

- `is_admin()` prüft über `current_staff_member_id()` statt direkt `auth.uid()` — eine Stelle für
  Konto → Personal, „aktiv“ mitgeprüft (Nachtrag in E53).
- Die unveränderliche `id` ist ein eigener Trigger `staff_members_keep_id()` (`before update of id`),
  ebenfalls in Prüfung 5 von `rls_audit()`.
- `rls_audit()` liefert für eine Tabelle mit RLS, aber ohne Policy eine Warnung. Teilschritte 1a–1c
  wurden deshalb erst gemeinsam committet.
- Die Tests räumen über `onTestFinished` auf statt `try/finally` (ESLint `no-unsafe-finally`: ein
  Fehler beim Aufräumen hätte den Testfehler verdeckt). Die neuen Aufräumfunktionen werfen.
- Nebenbei behoben: `rls-abnahme.spec.ts` erwartete seit dem Zimmerslider-Seed 2 statt 3 Bilder.

---

## Phase 12 — Mitarbeitende anlegen (E55) — umgesetzt

> **Stand 2026-12-16: umgesetzt** auf Branch `feature/staff-create`, geplant in Grilling-Runde 13
> (Q1–Q15 in README, Abschnitt 4m). Login, Routenschutz und die Liste der Mitarbeitenden kamen vorher
> (PR #12, #13).

**Ziel:** Ein Admin legt in der Mitarbeiterverwaltung neue Mitarbeitende an – Benutzerkonto mit
Startpasswort plus Zeile in `staff_members` –, ohne dass der Service-Role-Key ins Frontend gelangt.

### Schritte und Commits

| #   | Commit                                                             | Inhalt                                                                                                                                                                        |
| --- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `feat(admin): add create-staff-member edge function`               | Function, `_shared/` (Eingaberegeln, Antwortvertrag), `verify_jwt = false`, ESLint für `supabase/functions`, `create-staff-member.spec.ts`, README-Abschnitt „Edge Functions“ |
| –   | `test(db): make concurrent admin demotion test timing-independent` | Fall 21 aus Phase 11 prüft das Ergebnis statt des zeitlichen Ablaufs (siehe unten)                                                                                            |
| 2   | `feat(admin): add staff creation service and messages`             | `createStaffMember()`, `fetchStaffRoles()` in `staff.service.ts`, Texte in `AdminStaffView/messages.ts`, Unit-Tests                                                           |
| 3   | `feat(admin): add dialog to create staff members`                  | Button, Dialog (`staffForm.template.ts`, `createStaffMemberDialog.ts`), Erfolgshinweis; `openModal()` mit `className` und `close()`                                           |
| 4   | `docs: document staff creation`                                    | E55, diese Phase, GLOSSARY, CLAUDE.md, README                                                                                                                                 |

### Tests

`supabase/tests/create-staff-member.spec.ts` ruft die Function per `fetch` auf und prüft vorab, ob
sie erreichbar ist (sonst eine Meldung statt 503 in jedem Fall):

| Fall                                                                            | erwartet                                                                                                                            |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| ohne `Authorization`, nur mit dem Publishable Key                               | 401 `nicht_angemeldet`                                                                                                              |
| als `staff`, als angemeldeter Gast                                              | 403 `keine_berechtigung`, nichts angelegt                                                                                           |
| kein JSON, leerer Body, kaputte E-Mail + kurzes Passwort, Namen aus Leerzeichen | 400 `ungueltige_eingabe` mit genau diesen Feldern                                                                                   |
| E-Mail eines bestehenden Kontos                                                 | 409 `email_vergeben`, keine `staff_members`-Zeile                                                                                   |
| unbekannte Rolle                                                                | 400 `role`, das schon angelegte Konto ist wieder gelöscht (Rollback)                                                                |
| gültig                                                                          | 201; Namen getrimmt, E-Mail klein, aktiv, Rolle `staff`; Anmeldung mit dem Startpasswort klappt, `is_staff()` ja, `is_admin()` nein |

Unit-Tests: `staffMemberInput.spec.ts` (Regeln, Grenzwerte, 72 Byte bei Umlauten) und
`staff.service.spec.ts` (Auswertung der Antworten, was geworfen wird). Die Oberfläche wurde im
Browser durchgespielt (Fehler an Feldern, `email_vergeben`, Erfolg, Escape, Seitenwechsel bei offenem
Dialog).

**Ergebnis 2026-12-16:** `test:db` 187 Tests grün, `pnpm test` 272, `build` und `lint` fehlerfrei.

**Abweichungen und Funde:**

- `verify_jwt = false` war im Grilling nicht geplant – erst bei der Umsetzung fiel auf, dass das
  Gateway die neuen `sb_…`-Keys nicht versteht (E55, Punkt 2).
- Fall 21 aus Phase 11 war zeitabhängig: Kommt die zweite Herabstufung erst, nachdem die erste
  committet ist, ist ihr Absender kein Admin mehr, RLS blendet die Zeile aus, und das Update trifft
  0 Zeilen **ohne** Fehler. Die Regel hielt, nur der Test erwartete den Trigger-Fehler. Jetzt zählt
  er: genau eine Herabstufung wirkt, die andere scheitert am Trigger **oder** trifft 0 Zeilen.
- Läuft die lokale Instanz schon seit der Zeit vor `supabase/functions/`, antwortet das Gateway mit
  `503 name resolution failed`. Abhilfe: `pnpm db:stop && pnpm db:start`.

**Folgeaufgaben** (siehe „Später“): Passwortwechsel beim ersten Login, „Passwort ändern“, Einladung
per E-Mail, Mitarbeitende bearbeiten und deaktivieren.

---

## Später, ausdrücklich nicht jetzt

Reihenfolge nach Nutzen, jeweils mit der Entscheidung, die den Weg offen gehalten hat:

| Erweiterung | Kosten | Seam aus |
| --- | --- | --- |
| Kundenkonten (Login, „meine Buchungen") | `user_id` verknüpfen, Policies greifen bereits | E4, E13, E26 |
| ~~Mitarbeitende + Rollen~~ → **Phase 11** (`staff_members`, `staff_roles`) | `is_staff()` **eine** Funktion ändern | E13, E52–E54 |
| Fähigkeitsfunktionen statt `is_staff()` (Abteilungsrollen) — **vor** der dritten Rolle | alle Policies auf Fähigkeiten umstellen | E53 |
| ~~Admin-Login, `/admin*`-Schutz, Benutzerverwaltung + Edge Function (`auth.admin.*`)~~ → PR #12, #13, **Phase 12** | | E35, E52–E55 |
| Mitarbeitende bearbeiten und deaktivieren | `update` auf `staff_members` (RLS erlaubt es Admins schon), Trigger E54 greift | E52, E54 |
| Passwortwechsel beim ersten Login erzwingen, „Passwort ändern“ | Markierung am Konto, eigene Seite, Prüfung im Router | E55 |
| Einladung per E-Mail statt Startpasswort | `inviteUserByEmail`, SMTP in der Cloud, Seite zum Passwort-Setzen | E55 |
| Admin-Live-Liste per Realtime **Broadcast** (nicht `postgres_changes`) | Trigger + Kanal | E6 |
| Zahlungen | neue Tabellen + Edge Function für externe Effekte | E6, E11 (`pending`) |
| Weitere Rate-Plans, Belegungspreise | Datenzeilen statt Schemaänderung | E5 |
| Weitere Zusatzleistungen (Parkplatz, Zustellbett) | Datenzeilen in `services`; eine neue `charge_basis` bei anderer Bezugsgröße | E47 |
| `booking_guests` (Namen der Mitreisenden) | reine Zusatztabelle | E16 |
| Tages-Inventar (Kontingente, Stop-Sell) | zweite Wahrheit, Pflegeaufwand | E10 |
| Mehrere Hotels | `hotel_id`-Backfill, Policies erweitern | E2, E14 |
| **`bookings` → `bookings` + `booking_items`** | **struktureller Umbau — der einzige teure** | E20, E27 |

---

## Vormals offene Punkte — Stand 2026-09-02

Alle fünf sind entschieden. Sie bleiben hier stehen, damit nachvollziehbar ist, *dass* sie eine Frage
waren, und nicht rückblickend als selbstverständlich gelten.

| # | Frage | Entschieden |
| --- | --- | --- |
| 1 | E28-Interpretation: feine Sperrgründe nur für `is_staff()` | **bestätigt.** Konsequenz benannt: da `is_staff()` in v1 `false` ist, sieht sie zunächst niemand — `find_rate_gaps()` ist der einzige Weg, eine Preislücke zu bemerken (E35) |
| 2 | Cloud-Instanz: `db pull` oder neu? | **neu** — Wegwerf-Spike, Historie beginnt bei `hotels` (V2) |
| 3 | `citext` oder `UNIQUE (lower(email))`? | **keins von beiden:** generierte Spalte `email_normalized` (E32) |
| 4 | RLS-Zeitpunkt | **früh**, direkt nach Phase 2 (V3) |
| 5 | Seed-Umfang | **minimal** (V4). Damit sind die „Fertig, wenn"-Kriterien nicht aus dem Seed heraus prüfbar — deshalb legt jeder Test seine Fixtures selbst an (E34) |

**Was bewusst ungeprüft bleibt:** die Wirksamkeit des Advisory-Locks unter realem Lastprofil. Test 5
aus E34 zeigt, dass Serialisierung greift — nicht, wie sie sich bei hundert gleichzeitigen Anfragen
verhält. Bei einem Hotel dieser Größe ist das die richtige Lücke; sie soll nur keine Überraschung
sein.
