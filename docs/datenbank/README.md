# Datenbank-Schema Hotelanwendung — Entscheidungsprotokoll

> **Status:** Entscheidungsbaum vollständig (E1–E31), am 2026-08-17 freigegeben; fortgeschrieben bis E54 (2026-11-25), Phase 11 umgesetzt am 2026-12-02
> **Stand:** 2026-11-25
>
> **Dokumente in diesem Ordner:**
>
> - `README.md` (hier) — **warum** es so aussieht: Verlauf, Prompts, Entscheidungen, Begründungen
> - [`schema.md`](./schema.md) — **was** gebaut wird: ERD, Tabellen, Funktionen, RLS. Normativ.
> - [`umsetzungsplan.md`](./umsetzungsplan.md) — **wie** es gebaut wird: Phasen 1–10 für eine
>   spätere Session
> - `schema-uebersicht.html` — Quelle der Artifact-Seite (Ableitung, nicht normativ)
>
> **Ableitungen (E9), beide nicht normativ:**
>
> - Artifact-Seite: https://claude.ai/code/artifact/fa7408b2-1386-48d8-941e-6b2dbdb061f1
> - FigJam-Board: https://www.figma.com/board/q0zJHQCd90iaKyWZt2TiqE
>   (farblich getrennt: **blau** Stammdaten · **ocker** Preise · **petrol** Buchungsvorgang ·
>   **grau** Fremdsystem `auth.users`)
>   **Zweck:** Grundlage für den Call. Hier steht **was** entschieden wurde, **warum**, und **was
>   bewusst verworfen** wurde — inklusive der Original-Prompts, damit die Herleitung nachvollziehbar
>   bleibt und wir im Call nicht bei Null anfangen.

---

## 1. Methode

Das Schema wird nicht "hingeschrieben", sondern als **Entscheidungsbaum** erarbeitet
(`/grill-me`-Session). Jede Entscheidung hängt an Vorentscheidungen. Gearbeitet wird in **Runden**:
pro Runde werden nur die Fragen gestellt, deren Voraussetzungen bereits geklärt sind. Fragen, deren
Antwort von einer noch offenen Frage abhängt, kommen bewusst **später** — sonst rät man.

Das ist der eigentliche Lerneffekt: **Datenmodellierung ist eine Kette von Trade-offs, nicht eine
Liste von Tabellen.**

---

## 2. Ausgangslage (Ist-Zustand des Projekts)

Erhoben am 2026-08-17 aus dem Repo:

| Aspekt        | Befund                                                                                  |
| ------------- | --------------------------------------------------------------------------------------- |
| Frontend      | Vanilla TypeScript SPA, Vite, Tailwind 4, **kein** Framework                            |
| Routing       | eigener Router (`src/router/router.ts`), Views erben von `src/views/AbstractView.ts`    |
| Datenzugriff  | `src/shared/services/supabase.ts` — Browser spricht **direkt** mit Supabase             |
| Auth          | keine                                                                                   |
| Schema        | eine Tabelle `posts` (Spike), **keine** `supabase/migrations/`, kein Supabase-CLI-Setup |
| Admin         | `src/views/LayoutViews/AdminLayout.ts` existiert als Hülle                              |
| Doku-Workflow | `.projekt-tagebuch/` (committet), `.tutorials/` (lokal, gitignored)                     |

**Konsequenz für die Modellierung:** Es gibt **kein Backend**. Jede Geschäftsregel, die verlässlich
gelten muss, muss deshalb in der Datenbank liegen — nicht im TypeScript-Code, den jeder Client
umgehen kann. Dieser Satz ist der roteste Faden im ganzen Dokument.

---

## 3. Original-Prompts (verbatim)

Absichtlich unverändert übernommen, inkl. Tippweise — im Call ist die Formulierung der Frage
oft aufschlussreicher als die Antwort.

### Runde 0 — Auftrag

> ich moechte fuer die Anwendung ein erstes Datenbank Schema erstellen. Kannst du dies visualisieren?
>
> - das Hotel hat Zimmerkategorien
> - das Hotel hat Zimmer, jedes Zimmer gehoert zu einer bestimmten Zimmerkategorie
> - das Hotel hat Buchungen
> - wir muessen die Verfuegbarkeit der Zimmer ermitteln und beruecksichtigen
> - wir haben Kunden, die Buchungen vornehmen
> - zimmer koennen ggf. unterschiedliche Preise zu unterschiedlichen Zeiten haben.
> - als Datenbank dient supabase
> - spaeter soll es Kundenkonten geben, in dem die Kunden ihre Buchungen sehen und verwalten koennen
> - ebenfalls spaeter soll es Mitarbeiter mit verschiedenen Berechtigungen geben, die ueber eine
>   Adminumgebungen Buchungen verwalten usw. koennen
>
> Wie kann ich an die Sache herangehen? Es muss so gestaltet werden, dass die Datenbank erweiterbar ist
>
> Ebenfalls sollen die Grundsatze guter software architektur beruecksichtigt werden

### Runde 1 — Antworten auf die Wurzelfragen

> zu 1, a
> zu 2, vorerst wird es nur ein Hotel geben, eine Erweiterung auf mehrere Hotels ist denkbar und soll
> moglichst einfach zu implementieren sein
> zu 3, a
> zu 4, a
> zu 5, wie vorgeschlagen
> zu 6, b, wie vorgeschlagen, geht das ueber Realtime Database oder subscription?
> zu 7, a wie vorgeschlagen
> zu 8, wie vorgeschlagen
> zu 9, a, b, und c das Besprechen von Design und entscheidungen ist dann wesentlich einfacher
>
> Bitte erstelle auch eine Art Readme, die den Verlauf unserer Konversation festhaelt und Entscheidungen
> begruendet, besonders meine Propts sind wichtig, so dass wir im Call moeglichst zu den gleichen
> Ergebnissen kommen

### Runde 2 — Antworten auf die Folgefragen

> zu 10, wie von dir vorgeschlagen
> zu 11, wie von dir vorgeschlagen
> zu 12, wie von dir vorgeschlagen
> zu 13, wie von dir vorgeschlagen
> zu 14, wie von dir vorgeschlagen
> zu 15, 1,2 und 7
> zu 16, wie von dir vorgeschlagen

### Runde 3 — Antworten

> zu 17, wie von dir vorgeschlagen
> zu 18, wie von dir vorgeschlagen
> zu 19, wie von dir vorgeschlagen
> zu 20, wie von dir vorgeschlagen
> zu 21, wie von dir vorgeschlagen
> zu 22, wie von dir vorgeschlagen
> zu 23, wie von dir vorgeschlagen

### Runde 4 — Antworten (Q24 revidiert die Empfehlung)

> zu 24, Buchungsversuche sollen gar nicht moeglich sein. Wenn an einem Tag keine Buchung mehr
> moeglich ist, soll das Dutam im Kalender durchgestrichen sein, und eine Fehlermeldung als tooltip
> erscheinen, an welchem Tag keine Buchung moeglich ist.
> zu 25, b, wie von dir vorgeschlagen
> zu 26, wie von dir vorgeschlagen
> zu 27, wie von dir vorgeschlagen

### Runde 5 — Antworten

> zu 28, wie von dir vorgechlagen, der Kunde soll nur sehen, und den Grundbekommen Buchung nicht
> moeglich
> zu 29, wie von dir vorgeschlagen
> zu 30, wie von dir vorgeschlagen
> zu 31, wie von dir vorgeschlagen

---

## 4. Entschieden (Runde 1)

### E1 — Ergebnis dieser Session: nur Dokument, kein SQL

**Entscheidung:** Diagramm + begründetes Dokument. Noch **keine** Migrationsdateien, noch **kein**
Anwenden auf die Supabase-Instanz.

**Begründung:** Erst Modell verstehen, dann Code. Ein Schema, das man geschrieben hat, bevor man die
Trade-offs benannt hat, wird nicht mehr hinterfragt — es wird zur Legacy, sobald es läuft.

**Wichtig — kein Widerspruch zu E7:** E1 betrifft _diese_ Session, E7 den _Umsetzungsweg_. Sobald das
Modell steht, entsteht es als Migration im Repo, nicht als Klickerei im Dashboard.

### E2 — Ein Hotel, aber die Multi-Hotel-Tür bleibt billig

**Entscheidung (User-Formulierung maßgeblich):** "vorerst wird es nur ein Hotel geben, eine
Erweiterung auf mehrere Hotels ist denkbar und soll möglichst einfach zu implementieren sein."

**Begründung:** Vorauseilende Mandantenfähigkeit (`hotel_id` in jeder Tabelle, in jedem Join, in jeder
RLS-Policy) kostet ab heute — und zwar bei _jeder_ Abfrage. Nachträglich einzuziehen ist eine
mechanische Migration: Spalte hinzufügen, Backfill, `NOT NULL`, Constraints.

**Verworfen:** volle Mandantenfähigkeit ab Tag 1 (YAGNI, teuer im Alltag).

**Offen → Runde 2 (Q14):** _Wie_ genau macht man die Erweiterung billig? Kandidat ist eine
`hotels`-Tabelle mit genau einer Zeile, die sich schon heute selbst rechtfertigt, weil das Hotel
ohnehin Daten hat (Name, Adresse, Kontakt, Check-in-Zeiten, Zeitzone) und diese Daten sonst als
Konstanten im Frontend landen.

### E3 — Gebucht wird die **Kategorie**, nicht das Zimmer

**Entscheidung:** Eine Buchung zeigt auf eine Zimmerkategorie (`room_type_id`). Das physische Zimmer
wird optional zugewiesen (`room_id` nullable), typischerweise beim Check-in.

**Begründung:** Das ist das echte Domänenmodell — Hotels verkaufen "Doppelzimmer Premium", nicht
"Zimmer 214". Es hält den Betrieb flexibel (umziehen, tauschen, spät zuweisen).

**Preis der Entscheidung — offen benannt:** Damit kann Postgres Doppelbuchung **nicht** von selbst
verhindern. Bei zimmergenauer Buchung würde ein `EXCLUDE USING gist (room_id, aufenthalt WITH &&)`
Überbuchung physisch unmöglich machen. Bei Kategorie-Buchung ist Verfügbarkeit eine _Zählung_
("Anzahl Zimmer der Kategorie minus überlappende Buchungen pro Tag"), und Zählungen sind unter
Nebenläufigkeit angreifbar (zwei Anfragen zählen gleichzeitig "1 frei").

→ Deshalb ist **Q10 (Überbuchungsschutz) in Runde 2 die direkte Folgefrage.** Das Modell wurde
zugunsten der Domäne gewählt, die Rechnung dafür wird bewusst bezahlt, nicht verdrängt.

### E4 — Eigene `customers`-Tabelle, `auth.users` nur optional verknüpft

**Entscheidung:** `customers` mit `user_id uuid unique references auth.users(id)` **nullable**.
Buchungen zeigen auf `customers`, **nie** direkt auf `auth.users`.

**Begründung:** Zwei Gründe, beide hart:

1. **Fachlich:** Es muss Buchungen ohne Konto geben (Telefon, Rezeption, Gast-Checkout). Ein
   Pflicht-FK auf `auth.users` würde das verbieten. Später kann ein Konto an einen bestehenden
   Kunden angehängt werden, ohne Buchungen anzufassen.
2. **Architektonisch:** `auth.users` gehört Supabase, nicht der Domäne. Ein FK darauf verdrahtet
   Verträge (= Buchungen) an einen fremden Lebenszyklus (Löschen, Anonymisieren, Provider-Wechsel).
   Die Trennung ist der Seam, der die "Kundenkonten später"-Anforderung überhaupt erst billig macht.

**Verworfen:** Buchung → `auth.users` direkt.

### E5 — Preise: Saison-Zeiträume, `rate_plan`-Seam, **eingefrorener** Buchungspreis

**Entscheidung:** drei Teile.

1. Preise pro Kategorie mit Gültigkeitszeitraum (`daterange`), Überlappung per
   Exclusion-Constraint verboten.
2. `rate_plan_id` von Tag 1 vorhanden, zunächst mit **einer** Zeile ("Standard"). Damit sind
   Flex/Nicht-erstattbar/Frühbucher später eine Datenzeile, keine Schemaänderung.
3. **Nicht verhandelbar:** Der gebuchte Preis wird in der Buchung eingefroren (Betrag pro Nacht
   und/oder Gesamtbetrag, plus Währung).

**Begründung zu (3):** Preistabellen sind veränderlich, eine Buchung ist ein **Vertrag**. Würde die
Anwendung den Buchungspreis aus der Preistabelle neu berechnen, änderte sich der Preis einer
bestätigten Buchung rückwirkend, sobald jemand die Saisonpreise pflegt. Das ist kein Bug im Code,
das wäre ein Fehler im Datenmodell.

**Verworfen:** Tagespreis-Zeilen (eine Zeile je Datum) — mächtiger, aber jetzt unnötig; nachrüstbar
als Override-Tabelle. Belegungsabhängige Preise und volle Rate-Plans: später.

### E6 — Vertrauensgrenze: Lesen direkt, **Buchen** über eine Postgres-Funktion (RPC)

**Entscheidung:** Kategorien, Preise und Verfügbarkeit liest der Client direkt (RLS). Das Anlegen
einer Buchung läuft über eine Postgres-Funktion (`supabase.rpc(...)`), die Verfügbarkeitsprüfung und
Insert in **einer** Transaktion ausführt.

**Begründung:** "Prüfe Verfügbarkeit" und "lege Buchung an" als zwei Requests haben eine Lücke
dazwischen — zwei Gäste bekommen das letzte Zimmer. Die Regel "nicht überbuchen" muss dort liegen,
wo sie atomar durchsetzbar ist. Und da es kein Backend gibt (siehe Abschnitt 2), ist das die DB.
Grundsatz: **Die Datenbank ist die letzte Verteidigungslinie, nicht der TypeScript-Code.**

**Verworfen:** alles im Client (nicht absicherbar). **Verschoben:** Edge Functions — erst wenn
externe Effekte dazukommen (Zahlung, Bestätigungsmail), weil die nicht in eine DB-Transaktion gehören.

#### Rückfrage des Users: "geht das ueber Realtime Database oder subscription?"

**Nein — Realtime ist ein anderes Werkzeug, und die Verwechslung ist lehrreich:**

|           | Realtime (Broadcast / Postgres Changes)     | RPC (Postgres-Funktion)                     |
| --------- | ------------------------------------------- | ------------------------------------------- |
| Richtung  | Server → Client, **Push nach** der Änderung | Client → Server, **führt** die Änderung aus |
| Garantien | keine Transaktion, keine Konsistenzprüfung  | eine Transaktion, Constraints, Locks        |
| Zweck     | "sag mir, wenn sich was ändert"             | "tue das hier atomar"                       |

Realtime kann eine Buchung nicht _schreiben_ und schon gar nicht prüfen. Es ist ein
Benachrichtigungskanal. **Sinnvoll ist es an anderer Stelle:** die Admin-Umgebung ("neue Buchung
erscheint sofort in der Liste") und das Invalidieren einer Verfügbarkeitsanzeige im Browser.

Wenn Realtime kommt: **Broadcast mit Datenbank-Triggern** (`realtime.broadcast_changes()`),
nicht `postgres_changes`. Supabase empfiehlt Broadcast inzwischen als Standard, weil
`postgres_changes` eine Autorisierungsprüfung **pro Abonnent pro Änderung** macht und
Änderungen single-threaded verarbeitet — das skaliert mit der Zahl der Zuhörer, nicht mit der
Schreibrate. Zusätzlich ist bei einer Verfügbarkeitsanzeige `postgres_changes` fachlich falsch: es
würde **fremde Buchungszeilen** an den Browser pushen. Broadcast erlaubt es, im Trigger nur das zu
senden, was der Client wissen darf ("Kategorie X, Datum Y hat sich geändert").

Quellen: [Realtime: Broadcast from Database](https://supabase.com/blog/realtime-broadcast-from-database) ·
[Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes) ·
[Subscribing to Database Changes](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes)

### E7 — Schema als Code: Supabase CLI + Migrationen im Repo

**Entscheidung:** `supabase/migrations/*.sql` versioniert im Repo, lokale DB via Docker, TypeScript-
Typen generiert (`supabase gen types typescript`).

**Begründung:** Ohne das ist "gute Software-Architektur" beim Datenmodell nicht einlösbar: kein
Review, kein Diff, kein Rollback, keine Reproduzierbarkeit, kein gemeinsamer Stand im Team. Das
Datenmodell ist der langlebigste Teil der Anwendung — es ist der _letzte_ Ort, an dem man auf
Versionierung verzichten sollte. Nebeneffekt: generierte Typen bedeuten, dass ein Schemafehler
zur Compile-Zeit auffällt, statt zur Laufzeit im Browser.

**Verworfen:** Klicken im Dashboard.

### E8 — Konventionen

| Thema           | Entscheidung                                                                                   | Begründung                                                                                                                                                                                                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Benennung       | englisch, `snake_case`, Plural (`room_types`, `bookings`)                                      | konsistent mit bestehendem `posts`, Supabase-/Postgres-Idiomatik, keine Umlaut-/Encoding-Fallen                                                                                                                                                                             |
| Primärschlüssel | `uuid` (`gen_random_uuid()`)                                                                   | IDs sind im Client sichtbar und wandern in URLs; fortlaufende Zahlen verraten Buchungsvolumen und laden zum Durchprobieren ein. Außerdem clientseitig erzeugbar.                                                                                                            |
| Geld            | `integer` in Cent + `currency`                                                                 | niemals `float` — Rundungsfehler in Beträgen sind nicht verhandelbar                                                                                                                                                                                                        |
| Aufenthalt      | halb-offenes Intervall `[check_in, check_out)`, `date`-Spalten + generierte `daterange`-Spalte | "der Abreisetag ist keine Nacht". Halb-offen macht Nächte-Zählung, Überlappungsprüfung und Anschlussbuchungen (Abreise = Anreise) korrekt _by construction_, statt per Off-by-one-Handarbeit. Die generierte `daterange`-Spalte ist die Voraussetzung für GiST-Constraints. |
| Zeitstempel     | `timestamptz` für `created_at`/`updated_at`, `date` für Aufenthaltstage                        | ein Aufenthaltstag ist kein Zeitpunkt und darf nicht durch Zeitzonen wandern                                                                                                                                                                                                |

### E9 — Visualisierung: alle drei Kanäle

**Entscheidung:** (a) Mermaid-ERD im Repo als **Quelle der Wahrheit** + (b) gerenderte HTML-Seite
als Artifact + (c) FigJam-Diagramm über die Figma-Anbindung.

**Begründung des Users:** "das Besprechen von Design und entscheidungen ist dann wesentlich einfacher."

**Wichtige Rangordnung:** (a) ist normativ, (b) und (c) sind **Ableitungen**. Sobald ein Diagramm im
Whiteboard zur Quelle wird, driftet es gegen das Schema — dann diskutiert man ein Modell, das es
nicht gibt. Regel: geändert wird immer erst (a).

---

## 4b. Entschieden (Runde 2)

### E10 — Überbuchungsschutz: Advisory-Lock in der RPC, Inventar-Tabelle als Upgrade-Pfad

**Entscheidung:** Die Buchungsfunktion nimmt zu Beginn einen Transaktions-Advisory-Lock
(`pg_advisory_xact_lock`) und serialisiert damit Buchungsvorgänge. Verfügbarkeit bleibt vollständig
aus `bookings` abgeleitet.

**Begründung:** Eine einzige Wahrheit ist bei einem ersten Schema mehr wert als Durchsatz — und
Durchsatz ist hier kein Thema (Buchungen pro Sekunde ≈ 0, ein Lock kostet nichts). Der Lock ist
trivial korrekt und braucht **keine Pflege**.

**Verworfen / verschoben:**

- **Tages-Inventar-Tabelle** (`room_type_inventory` mit `CHECK (rooms_booked <= rooms_total)`):
  atomar korrekt und der Weg für Kontingente, Stop-Sell und Tagespreise — aber sie ist eine
  **zweite Wahrheit** neben `bookings` und muss gepflegt werden (neues Zimmer → Backfill,
  Kalender in die Zukunft verlängern). Das ist der explizite Upgrade-Pfad, sobald eine dieser
  Funktionen kommt.
- **`SERIALIZABLE` + Retry:** verlagert Retry-Logik in den Client.
- **Hybrid (intern Zimmer automatisch zuweisen, Exclusion-Constraint):** datenbanktechnisch der
  stärkste Schutz und kostenlos — aber es untergräbt E3 operativ und erzeugt
  Bin-Packing-Fragmentierung: eine unglückliche Zuweisung kann eine spätere längere Buchung
  ablehnen, obwohl kategorieweit Platz wäre. Ein Umsatzverlust, der schwer zu erklären ist,
  wenn er auftritt.

### E11 — Buchungsstatus: `text` + `CHECK`, ohne `pending`, Blockier-Regel an einer Stelle

**Entscheidung:**

1. Repräsentation: `text` mit `CHECK`-Constraint.
2. Werte: `confirmed`, `checked_in`, `checked_out`, `cancelled`, `no_show`. **Kein** `pending`.
3. Kapazität blockierend: **alles außer `cancelled`** — definiert an _genau einer_ Stelle
   (SQL-Funktion bzw. Prädikat eines Teilindex), nicht in jeder Abfrage neu.

**Begründung:**

- Kein Postgres-`ENUM`, weil Enum-Werte nachträglich nur _hinzugefügt_, aber nicht sauber entfernt
  oder umbenannt werden können. Das kollidiert frontal mit der Erweiterbarkeitsanforderung aus
  Runde 0.
- `pending` erst mit der Zahlung — sonst entsteht ein Zustand, aus dem nichts herausführt
  (niemand bestätigt, niemand storniert, der Platz ist blockiert).
- Ein No-Show blockiert weiter: die Nacht **war** verkauft. Eine Storno nicht. Dass diese Regel
  einmalig definiert wird, ist der Punkt — sonst driftet sie zwischen Suchmaske, Admin-Liste und
  Buchungsfunktion auseinander, und dann widerspricht die Anwendung sich selbst.

### E12 — Änderungshistorie: `booking_events` append-only ab Tag 1

**Entscheidung:** `booking_events(booking_id, event_type, payload jsonb, actor, created_at)`,
ausschließlich Einfügungen.

**Begründung:** Der Grund, es _jetzt_ zu tun: **eine nachträglich eingebaute Historie hat keine
Vergangenheit.** Die Frage „wer hat diese Buchung wann storniert" kommt garantiert, sobald
Mitarbeitende und Kunden Buchungen verwalten — und die Antwort ist dann entweder vorhanden oder
für immer verloren. Kosten: eine Tabelle.

**Verschoben:** generische Audit-Tabelle per Trigger für _alle_ Tabellen — erst, wenn mehr als
Buchungen auditiert werden muss.

### E13 — RLS jetzt an; Rollen nur als Seam

**Entscheidung:**

1. **RLS wird sofort auf allen Tabellen aktiviert, deny by default.**
2. Zwei zentrale SQL-Funktionen — `is_staff()` und `current_customer_id()` — und **alle**
   RLS-Policies werden ausschließlich über diese geschrieben. v1: `is_staff()` liefert `false`.

**Begründung:**

- „RLS später anschalten" bedeutet „bis dahin offene Datenbank". Der Key liegt im Browser im
  Klartext (`src/shared/services/supabase.ts`) — das ist kein Geheimnis, sondern eine öffentliche
  Kennung. Der Schutz _ist_ RLS, es gibt keinen zweiten.
- Der Funktions-Seam ist die eigentliche Antwort auf „Mitarbeiter mit verschiedenen Berechtigungen
  kommen später": Die Änderung findet dann in **einer** Funktion statt, nicht in dreißig verstreuten
  Policies. Verstreutes `auth.uid()` in Policies ist genau die Kopplung, die spätere Rollen teuer
  macht.

**Verschoben:** `profiles.role` (naher Schritt), Rolle als Custom Claim im JWT via Auth Hook
(Performance-Schritt), volles RBAC mit `roles`/`permissions`/`role_permissions` (nur wenn
Berechtigungen wirklich feingranular werden).

> **Nachtrag 2026-11-25 (E52–E54):** Der „nahe Schritt“ ist geplant, aber als eigene Tabelle
> `staff_members` mit Rollentabelle `staff_roles` statt als `profiles.role`. `is_staff()` liest dort,
> `is_admin()` kommt dazu. Umgesetzt in Phase 11 (2026-12-02).

### E14 — `hotels`-Tabelle mit einer Zeile; `hotel_id` nur auf `room_types` und `rooms`

**Entscheidung:** `hotels` existiert ab Tag 1 mit genau einer Zeile. `hotel_id` steht auf
`room_types` und `rooms`. **Nicht** auf `bookings` — die erben es über die Kategorie.

**Begründung — und die ist wichtiger als die Entscheidung:** Die Tabelle ist **keine Vorbereitung**.
Das Hotel _hat_ heute Stammdaten (Name, Adresse, Kontakt, Check-in-/Check-out-Zeit, Zeitzone). Die
Alternative wäre, sie als Konstanten ins Frontend zu schreiben — womit Impressum, Kontakt und Footer
an Deploys gekoppelt wären. Die Tabelle rechtfertigt sich **heute durch sich selbst**; dass sie die
Multi-Hotel-Migration fast trivial macht, ist Zugabe.

**Das ist das Muster für „billige Erweiterbarkeit":** Sie fällt als Nebenprodukt aus einer
Entscheidung heraus, die sich schon jetzt lohnt — nicht aus Vorratsbau für hypothetische Zukunft.
Dasselbe Muster wie bei `rate_plan_id` (E5) und der `customers`-Trennung (E4).

### E15 — Scope-Zaun: Belegungsgrenzen, Bilder, Zimmersperrungen

**Entscheidung — drin:** (1) `max_occupancy` pro Kategorie, (2) Bilder pro Kategorie,
(7) Zimmersperrungen / Zimmerstatus.

**Draußen:** Ausstattungsmerkmale, Zusatzleistungen, Zahlungen, Stornobedingungen, Gutscheine,
Mehrsprachigkeit, OTA-Anbindung.

> **Nachtrag 2026-09-16:** Die **Zusatzleistungen** sind seit E47 drin (`services` / `booking_extras`).
> Der Zaun hat gehalten, was er versprochen hat: Die Erweiterung war rein additiv.

**Begründung der Aufnahmen:**

- **Belegungsgrenzen** sind keine Zusatzfunktion. Ohne sie ist die Verfügbarkeitsabfrage _fachlich
  falsch_ — „Zimmer für 3 Personen" ist nicht beantwortbar.
- **Bilder** müssen rein, weil die Startseite schon Zimmerbilder zeigt
  (`src/assets/img/double-premium.jpg`); die Alternative sind wieder hartcodierte Pfade im Frontend.
- **Zimmersperrungen** (Renovierung, Defekt) beeinflussen die **Verfügbarkeit**. Ohne sie rechnet
  die Kapazität falsch — derselbe Grund wie bei den Belegungsgrenzen.

**Begründung der Ausschlüsse:** alle additiv nachrüstbar, ohne das bestehende Modell zu ändern.

**Wichtige Folge, die in Runde 3 geklärt werden muss:** Sperrungen hängen am **Zimmer**,
Verfügbarkeit wird aber pro **Kategorie** gezählt (E3/E10). Damit ist die Kapazität einer Kategorie
pro Tag nicht mehr die konstante Zimmeranzahl, sondern „Zimmer der Kategorie minus an diesem Tag
gesperrte Zimmer". → siehe Q18.

### E16 — Gästemodell: Zähler, keine Namensliste

**Entscheidung:** Buchung hält `adults`/`children` als Zähler; Hauptgast ist der verknüpfte
`customer`.

**Begründung:** Die Zähler braucht man ohnehin für die Belegungsprüfung gegen `max_occupancy`
(E15.1). Namen der Mitreisenden braucht man erst im Check-in-/Meldescheinprozess, und `booking_guests`
ist dann eine reine Zusatztabelle ohne jede Änderung am Bestehenden — der billigste denkbare
Nachrüstfall.

---

## 4c. Entschieden (Runde 3) (HIER WEITER)

### E17 — Verfügbarkeit: RPC mit `SECURITY DEFINER`, Rückgabe nur als Aggregat

**Entscheidung:** SQL-Funktion, per RPC aufrufbar, `SECURITY DEFINER` mit fixiertem `search_path`.
Sie gibt **ausschließlich Aggregate** zurück (pro Kategorie: freie Anzahl, Preis für den Zeitraum),
niemals Buchungszeilen.

**Begründung — und das ist ein Datenschutzargument, kein Performanceargument:** Verfügbarkeit im
Browser zu berechnen setzt voraus, dass der Browser die Buchungen **fremder Menschen** lesen darf.
Das wäre ein Datenleck als Architekturentscheidung. Mit `SECURITY DEFINER` bleibt `bookings` für
Anonyme vollständig unlesbar, und der Client erfährt nur „Kategorie X: 2 frei, 340 €".

**Verworfen:** View mit Client-Filter (der Client bekäme die Rohdaten), Berechnung im TypeScript
(dito, plus die Regel läge außerhalb der Datenbank — Widerspruch zu Leitsatz 1).

### E18 — Zimmersperrungen: nur verfügbarkeitsrelevant; Sperrung schlägt Constraint

**Entscheidung:** `room_blocks(room_id, zeitraum, reason)` — Renovierung, Defekt, Dauerbelegung.
**Kein** operativer Zimmerstatus (`clean`/`dirty`), **kein** Housekeeping-Subsystem.

**Konsequenz für die Kapazitätsrechnung:** Kapazität einer Kategorie pro Tag ist nicht `count(rooms)`,
sondern `count(aktive Zimmer der Kategorie) − an diesem Tag gesperrte Zimmer`. Sperrungen hängen am
**Zimmer**, gezählt wird die **Kategorie** — diese zweite Dimension muss die Verfügbarkeitsfunktion
kennen.

**Entscheidung zum Konfliktfall (5 Zimmer, 5 Buchungen, dann wird eines gesperrt):** Die Sperrung
**darf** angelegt werden. Die Buchungsfunktion rechnet Sperrungen mit ein, und das Anlegen einer
Sperrung **warnt**, wenn bestätigte Buchungen dadurch die Kapazität übersteigen.

**Begründung:** Ein Constraint, der die Sperrung verbietet, stellt die Datenbank gegen die
Wirklichkeit — das Rohr ist geplatzt, ob die Datenbank das erlaubt oder nicht. Datenmodelle dürfen
Fakten nicht verbieten; sie dürfen sie nur sichtbar machen. Die Auflösung ist ein Betriebsvorgang
(umbuchen, upgraden, absagen), kein Datenbankfehler.

### E19 — Bilder: Supabase Storage, nur `sort_order`, `alt_text NOT NULL`

**Entscheidung:** Dateien in Supabase Storage (öffentlicher Bucket);
`room_type_images(room_type_id, path, alt_text, sort_order)`; Hauptbild = niedrigste `sort_order`;
`alt_text` ist `NOT NULL`.

**Begründung:**

- **Storage statt Repo:** Bilder sind Redaktionsdaten, nicht Code. Im Repo braucht jedes neue
  Zimmerbild einen Deploy.
- **Kein `is_primary`:** Ein Boolean „genau eines pro Kategorie" ist nur über einen Teilindex
  durchsetzbar, und danach gibt es _zwei_ konkurrierende Sortierbegriffe. „Das erste ist das
  Hauptbild" ist eine Regel weniger und kann nicht inkonsistent werden.
- **`alt_text NOT NULL`:** Optionale Barrierefreiheit wird nicht ausgefüllt. Das Schema ist der
  einzige Ort, an dem sie erzwingbar ist.

### E20 — Eine Buchung = ein Zimmer, plus nullable `booking_group_id`

**Entscheidung:** Eine Buchung bezieht sich auf **genau ein** Zimmer einer Kategorie. Mehrere Zimmer
= mehrere Buchungszeilen, die über eine nullable `booking_group_id` als **ein Vorgang**
zusammengefasst werden. Die RPC legt bei „2 Zimmer" zwei Zeilen in einer Transaktion an.

**Begründung — hier liegt die wichtigste Kostenasymmetrie des Modells:** Der Wechsel zum
PMS-Standardmodell (`bookings` + `booking_items`) bedeutet, **fünf Spalten aus `bookings` in eine
Kindtabelle zu verschieben** (Kategorie, Zimmer, Anreise, Abreise, Preis) und jede Abfrage, jede
Policy und die RPC neu zu schreiben. Das ist der einzige _strukturelle_ Umbau in diesem Modell —
alle anderen Erweiterungen sind additiv.

Die gewählte Variante hält gleichzeitig drei Dinge einfach: die Verfügbarkeitszählung (1 Buchung =
1 Zimmer), die Preis-Einfrierung (ein Preis pro Buchung) und die Policies. Und sie deckt den echten
fachlichen Bedarf („zwei Zimmer, ein Vorgang, eine Bestätigung, eine Rechnung") mit **einer Spalte**.

**Diese Frage hätte in Runde 1 gestellt werden müssen** — sie ist erst durch die Antworten zu
Belegungsgrenzen und Gästezahl (E15, E16) sichtbar geworden. Für den Call ist das der interessantere
Teil: _Entscheidungsbäume wachsen beim Durchgehen, und die teuerste Frage ist nicht automatisch die
erste._

### E21 — Preis eingefroren **pro Nacht**

**Entscheidung:** `booking_nights(booking_id, date, amount_cents)` zusätzlich zum Gesamtbetrag.

**Begründung:** Drei Dinge sind mit einem reinen Gesamtbetrag unmöglich:

1. **Umsatz pro Monat** — ein Aufenthalt vom 29. Juni bis 3. Juli lässt sich aus einer Summe nicht
   aufteilen, und Umsatz pro Nacht ist die zentrale Kennzahl des Hotelgeschäfts (ADR/RevPAR).
2. **Verlängerung/Verkürzung** — welchen Preis hat die vierte Nacht?
3. **Teilstorno.**

Die Nacht ist die natürliche Körnung des Geschäfts; das Schema sollte sie kennen. Kosten: eine
Tabelle mit wenigen Zeilen pro Buchung.

### E22 — Nichts wird gelöscht: `ON DELETE RESTRICT` + Archivierung

**Entscheidung:**

- `ON DELETE RESTRICT` auf allen Referenzen; `archived_at` (bzw. `is_active`) auf `room_types` und
  `rooms` — deaktivieren statt löschen.
- **Buchungen werden nie gelöscht.** Storniert wird per Status (E11).
- `cancelled_at` steht denormalisiert in `bookings`, obwohl die Information auch in
  `booking_events` liegt.

**Begründung:**

- Eine Kategorie, auf die historische Buchungen zeigen, ist nicht löschbar, ohne die Vergangenheit
  zu zerstören. Nur die Datenbank kann das garantieren — „in der Anwendung aufpassen" ist keine
  Garantie.
- Zur Denormalisierung: **Historie und abfragbarer Zustand sind zwei verschiedene Jobs.**
  `booking_events` beantwortet „was ist passiert", `cancelled_at` beantwortet „zeig mir alle
  Stornos im Juli" ohne JSON-Wühlen.
- **`ON DELETE SET NULL` ist die schlechteste Variante** und wurde deshalb ausdrücklich verworfen:
  sie zerstört Daten leise und macht jede historische Auswertung falsch, ohne dass irgendwo ein
  Fehler auftaucht.

### E23 — Menschenlesbare Buchungsnummer ab Tag 1

**Entscheidung:** `booking_reference`, 8 Zeichen, `unique`, aus einem Alphabet **ohne** `I`, `O`,
`0`, `1`.

**Begründung:** UUIDs sind am Telefon unbenutzbar. Nachträglich müsste man Bestandsbuchungen
backfillen _und_ Kunden hätten schon UUIDs in Bestätigungsmails gesehen. Das reduzierte Alphabet ist
der eigentliche Zweck der Spalte: Verwechslungen beim Vorlesen ausschließen.

---

## 4d. Entschieden (Runde 4)

### E24 — Verfügbarkeit **pro Tag** mit Grund; Sperrung im Kalender statt Fehler nach dem Klick

**Entscheidung des Users, die meine Empfehlung überstimmt:** Buchungsversuche auf nicht verfügbare
Tage sollen gar nicht möglich sein. Nicht buchbare Tage werden im Kalender **durchgestrichen**, ein
**Tooltip** nennt den Tag und den Grund.

**Meine Empfehlung war** eine Zeile pro Kategorie mit „frei" als Minimum über den Zeitraum. Das ist
für diese Anforderung **zu grob**: Ein Kalender muss _vor_ der Auswahl wissen, welche einzelnen Tage
wählbar sind. Damit gilt:

- Die Verfügbarkeitsfunktion liefert **eine Zeile pro Tag** (und Kategorie), mit `rooms_free` **und**
  einem maschinenlesbaren `unavailable_reason`.
- Die Aggregation „Minimum über den Zeitraum" bleibt trotzdem nötig — für Ergebnisliste, Preis und
  die Prüfung in der Buchungsfunktion. Sie wandert nicht in den Browser (E17).
- **Kein Datenschutzkonflikt mit E17:** freie Anzahl pro Tag ist weiterhin ein Aggregat, keine
  Buchungszeile.

**Warum das lehrreich ist:** Eine reine UI-Anforderung („durchstreichen mit Tooltip") hat die
Schnittstelle der Datenbankfunktion geändert. Datenmodell und Oberfläche sind nicht unabhängig
voneinander entscheidbar — und es ist billiger, das _jetzt_ zu merken als nach dem Schreiben der
Funktion.

**Wichtige Abgrenzung, die dadurch nicht wegfällt:** Der gesperrte Kalender ist **Komfort, keine
Garantie**. Zwischen Seitenaufbau und Klick kann jemand anders buchen — genau dafür existiert E10.
Die Buchungsfunktion prüft weiterhin vollständig. → Q31.

### E25 — Preislücke = nicht buchbar, plus Prüffunktion

**Entscheidung:** Fehlt für eine Nacht eine Preiszeile, ist die Kategorie an diesem Tag **nicht
buchbar** (`unavailable_reason = 'kein_preis'`). Zusätzlich eine Admin-Prüffunktion „Preislücken der
nächsten 365 Tage".

**Begründung:** Ein Fallback-Basispreis verkauft Zimmer **stillschweigend zum falschen Preis** — und
weil der Preis nach E5 in der Buchung eingefroren wird, ist der Fehler danach unumkehrbar. Nicht zu
verkaufen ist der günstigere Fehler. Ein erzwungener Lückenlosigkeits-Constraint wurde verworfen,
weil er normale Pflegezustände blockiert: man müsste die Zukunft permanent abgedeckt halten, bevor
man irgendetwas ändern darf.

### E26 — Kundenidentität über die E-Mail-Adresse

**Entscheidung:** `customers.email` ist eindeutig und groß-/kleinschreibungsunabhängig. Eine Buchung
ohne Konto verwendet einen bestehenden Kundendatensatz wieder, wenn die E-Mail bekannt ist.

> **Mechanismus in Runde 6 festgelegt (E32):** generierte Spalte `email_normalized`, nicht `citext`
> und nicht der ursprünglich notierte funktionale Index.

**Begründung:** Damit erfüllt sich die Anforderung „später Kundenkonten, in denen Kunden ihre
Buchungen sehen" **von selbst**: Konto anlegen → `user_id` an den bestehenden Kunden hängen → alle
früheren Buchungen sind sichtbar. Die Alternative wäre nachträgliches Zusammenführen von
Kundendatensätzen, und Merge-Logik über Verträge gehört zu den unangenehmsten Migrationen überhaupt.

**Ausdrücklich benannt:** Wer mit fremder E-Mail bucht, öffnet damit kein Datenleck — Buchungen
liest nur ein über `current_customer_id()` authentifizierter Account (E13), und Supabase verifiziert
E-Mail-Adressen bei der Kontoerstellung. Semantik: _wer die Adresse nachweislich kontrolliert, sieht
die darauf gebuchten Aufenthalte._ Branchenüblich. Die Groß-/Kleinschreibungsregel ist nicht
optional — sonst legen `Anna@…` und `anna@…` zwei Kunden an und die ganze Mechanik ist wirkungslos.

### E27 — `booking_groups` als Tabelle, nullable FK, Buchungsnummer bleibt an der Buchung

**Entscheidung:** Tabelle `booking_groups(id, created_at)`; `bookings.booking_group_id` nullable.
Die Buchungsnummer (E23) bleibt an der **einzelnen** Buchung — ein Vorgang mit zwei Zimmern erzeugt
zwei Nummern, beide auf der Bestätigung.

**Begründung:** Tabelle statt nackter `uuid`-Spalte, weil eine Gruppen-ID ohne Fremdschlüssel
verwaisen kann, ohne dass es auffällt — und weil die Tabelle der spätere Anker für Rechnung und
Zahlung ist.

**Bewusst nicht gewählt und wichtig zu wissen:** Eine **verpflichtende** Gruppe, die Kunde,
Buchungsnummer und Gesamtsumme trägt, wäre _der Vorgang_ — und damit exakt das
`bookings` + `booking_items`-Modell, das in E20 verworfen wurde, nur mit anderen Namen. Sollte
später „eine Familie muss **eine** Buchungsnummer bekommen" zur harten Anforderung werden, ist das
der Punkt, an dem E20 fällt. Zwei Reservierungsnummern für zwei Zimmer sind branchenüblich; das
trägt bis dahin.

---

## 4e. Entschieden (Runde 5)

### E28 — Zwei Funktionen, zwei Jobs; Sperrgründe **zweistufig**

**Entscheidung:**

- `availability_calendar(von, bis, erwachsene, kinder, kategorie?)` → **eine Zeile pro Tag**
  (füttert den Kalender).
- `search_availability(anreise, abreise, erwachsene, kinder)` → **eine Zeile pro Kategorie**
  mit Minimum über den Zeitraum und Gesamtpreis (füttert Ergebnisliste; `create_booking` nutzt sie
  intern).
- Interne Sperrgründe: `ausgebucht`, `kein_preis`, `zu_klein`, `vergangenheit`,
  `ausserhalb_horizont`.
- **Zweistufig (Anforderung des Users): Gäste sehen nur „Buchung nicht möglich" plus das
  betroffene Datum.** Die feinen Gründe sind für Admin und Diagnose.

**Begründung der zwei Funktionen:** Bei einer einzigen Tages-Funktion wanderten Preissummierung und
die Blockier-Regel in den Browser — genau die Duplizierung, die E11 („Regel an genau einer Stelle")
und E17 verhindern. Es sind zwei verschiedene Fragen: _„welche Tage darf ich anklicken"_ vs.
_„was kann ich buchen und was kostet es"_.

**Begründung der Zweistufigkeit:** `kein_preis` ist ein **Konfigurationsfehler des Betreibers**, kein
Gastthema — nach außen sieht er wie „nicht verfügbar" aus, nach innen muss er alarmieren. Der Gast
braucht die interne Ursache nicht, und sie preiszugeben verrät Betriebsinterna. Nach innen ist die
Unterscheidung dagegen Gold wert: `ausgebucht` ist Erfolg, `kein_preis` ist ein Fehler — im Kalender
sehen beide identisch aus.

**Umsetzungsinterpretation (bitte im Call bestätigen):** Die Funktion liefert den feinen Code nur,
wenn `is_staff()` wahr ist; sonst einen generischen Wert. Damit überschreitet die Information die
Vertrauensgrenze gar nicht erst — konsequent zu E17.

### E29 — Ein Tageswert bedeutet „diese **Nacht** ist verfügbar"

**Entscheidung:** Die Tagesdaten bedeuten „diese Nacht ist verfügbar". UI-Regel:

- **Anreisetag** wählbar, wenn _diese_ Nacht frei ist.
- **Abreisetag** wählbar, wenn die _vorherige_ Nacht frei ist.

**Begründung — das ist die Auszahlung von E8:** Ein als Nacht ausgebuchter Tag ist als Abreisetag
völlig legitim.

```text
Nacht:        3.   4.   5.   6.
frei?         ✓    ✓    ✓    VOLL
Buchung 3.→6. (3 Nächte, Abreise am 6.)  ← korrekt und buchbar
Tag 6. komplett durchstreichen  →  diese Buchung wird unmöglich
```

Wer den Tag komplett streicht, macht **Anschlussbuchungen** unmöglich (Abreise = Anreise des
Nächsten) — und genau die sind bei hoher Belegung der wertvollste Fall. Halb-offene Intervalle sind
kein Formalismus; sie kosten oder verdienen Geld.

### E30 — Buchungshorizont als Stammdatum: `hotels.booking_horizon_days`

**Entscheidung:** Spalte an `hotels` (z. B. 540 Tage). Die Verfügbarkeitsfunktion respektiert sie und
liefert `ausserhalb_horizont`.

**Begründung:** Wieder das Muster aus E14 — das Hotel _hat_ Betriebsregeln, und die gehören zu seinen
Stammdaten, nicht in ein Frontend-Konstantenmodul. Und ohne diese Grenze ertrinkt die
Preislücken-Prüfung aus E25 in falschen Treffern: für 2034 fehlen naturgemäß Preise, aber die Ursache
ist nicht „Preis fehlt", sondern „so weit im Voraus nehmen wir keine Buchungen an".

### E31 — `create_booking` antwortet strukturiert: Code + Datum + Grund

**Entscheidung:** Bei Ablehnung liefert die Buchungsfunktion einen maschinenlesbaren Fehler
(Fehlercode, betroffenes Datum, Grund) — nicht `false`, nicht nur einen Fehlertext.

**Begründung:** Die Anforderung „Buchungsversuche sollen gar nicht möglich sein" ist im Client nur
**annäherbar**, nie garantierbar: zwischen Seitenaufbau und Klick kann jemand anders das letzte
Zimmer buchen (dafür existiert E10). Genau in diesem seltenen Fall braucht der Gast eine gute
Erklärung — und die Oberfläche muss denselben Tooltip zeigen können wie der Kalender. Ein Fehlertext,
den das Frontend per String-Vergleich auswertet, ist eine Schnittstelle, die beim nächsten
Umformulieren bricht.

**Das ist Leitsatz 1 in konkret:** Die Prüfung im Client ist eine Bitte, die Prüfung in der Datenbank
ist die Regel — und die Regel muss erklären können, warum sie abgewiesen hat.

---

## 4f. Entschieden (Runde 6) — Umsetzung

Diese Runde entstand vor Beginn der Implementierung. Sie ändert an E1–E31 nichts, legt aber fünf
Punkte fest, die dort offen blieben oder erst bei der Umsetzung sichtbar wurden.

### E32 — Case-Insensitivität der E-Mail als **generierte Spalte**

**Entscheidung:** `customers.email` bleibt `text` mit der Originalschreibweise; daneben
`email_normalized text GENERATED ALWAYS AS (lower(email)) STORED NOT NULL UNIQUE`. Gesucht wird
ausschließlich über `email_normalized`.

**Begründung:** E26 erklärt die Case-Insensitivität für nicht verhandelbar, ließ den Mechanismus aber
offen (`citext` oder Unique-Index auf `lower(email)`). Ein funktionaler Index garantiert zwar
Eindeutigkeit, aber `where email = 'Max@Muster.de'` findet die Zeile trotzdem nicht — die Regel
verlagert sich damit in die Disziplin jedes Aufrufers. Als generierte Spalte ist der Vergleich
sichtbar, indiziert und nicht umgehbar. Das ist Leitsatz 7 („by construction statt by
Aufmerksamkeit") auf einen Fall angewendet, in dem E26 ihn selbst schon einfordert.

**Verworfen:**

- **`citext`:** löst dasselbe eleganter, ist aber eine Extension, und die Case-Insensitivität wäre
  eine Eigenschaft des Typs statt eine sichtbare Spalte. Vertretbar, nur nicht gewählt.
- **Normalisierender Trigger** (`email` beim Schreiben kleinschreiben): zerstört die
  Originalschreibweise unwiederbringlich — sie steht in jeder Bestätigungsmail.
- **Funktionaler Index + Disziplin:** E26 bündelt die Kundensuche zwar auf genau eine Stelle
  (`create_booking`), aber „ist ja nur eine Stelle" ist der Satz, nach dem es zwei werden.

### E33 — Advisory-Lock ist **hotelweit**, nicht pro Kategorie

**Entscheidung:** `create_booking` nimmt genau einen Lock:
`pg_advisory_xact_lock(hashtext('booking:' || hotel_id))`.

**Begründung:** Ein Lock pro Kategorie sähe nach mehr Durchsatz aus, verlangt aber, dass eine
Mehrzimmerbuchung über mehrere Kategorien (E20/E27) mehrere Locks hält — und zwar in garantiert
sortierter Reihenfolge, sonst verklemmen sich zwei gleichzeitige Gruppenbuchungen gegenseitig. Das
ist ein Fehler, der nur unter Last auftritt und deshalb im Betrieb entdeckt wird, nicht in der
Entwicklung. Bei einem Hotel mit ~15 Zimmern ist der Durchsatz belanglos (E10 sagt das bereits:
„Buchungen pro Sekunde ≈ 0"), der Deadlock aber real.

**Wichtig für später:** Wer feiner sperren will, löst das falsche Problem. Der benannte Upgrade-Pfad
für Durchsatz ist die Inventartabelle aus E10, nicht eine feinere Lock-Granularität.

### E34 — Sechs Tests, Vitest, eigener Lauf

**Entscheidung:** Die Datenbankschicht bekommt echte Tests: Vitest gegen die lokale Instanz über
`supabase-js`, hinter einem eigenen Skript `pnpm test:db` — **nicht** in `pnpm test`. Zwei Clients:
Service-Role für Fixtures, anon für RLS. Getestet werden sechs Kriterien:

| #   | Kriterium                                                             | beweist  |
| --- | --------------------------------------------------------------------- | -------- |
| 1   | überlappende Sperrung desselben Zimmers wird abgelehnt                | E18      |
| 2   | überlappender Preiszeitraum derselben Kategorie wird abgelehnt        | E5       |
| 3   | **Abreise = Anreise der nächsten Buchung wird akzeptiert**            | E8, E29  |
| 4   | Nacht ohne Preiszeile → `kein_preis`, nicht Preis 0                   | E25      |
| 5   | zwei gleichzeitige Buchungen aufs letzte Zimmer → genau eine gewinnt  | E10, E33 |
| 6   | eingefrorener Preis bleibt nach Änderung der Saisonpreise unverändert | E5, E21  |

**Begründung:** Auswahlkriterium ist nicht „wichtig", sondern **„fällt lautlos aus"**. Ein fehlender
`CHECK` meldet sich nie — es wird irgendwann doppelt gebucht. Test 3 ist der teuerste
Off-by-one-Fehler in Buchungssystemen, Test 5 ist laut E10 der einzige Beleg dafür, dass die
Entscheidung mehr ist als eine Behauptung. Weitere Kriterien des Umsetzungsplans (z. B. `cancelled`
ohne `cancelled_at`, anonymes `select` liefert 0 Zeilen) kommen mit, wenn sie beim Schreiben nichts
kosten — sie sind aber nicht das Versprechen.

**Warum nicht pgTAP:** Test 5 braucht zwei gleichzeitige Sessions. In TypeScript ist das
`Promise.allSettled([rpc(), rpc()])`, in pgTAP eine Übung in `dblink`.

**Warum nicht in `pnpm test`:** Der Standardlauf muss ohne Docker durchlaufen, sonst schlägt er bei
jedem fehl, der nur das Frontend ansieht.

**Bewusst ungeprüft:** die Wirksamkeit des Locks unter realem Lastprofil. Test 5 zeigt, dass
Serialisierung greift, nicht wie sie sich bei hundert Anfragen verhält.

### E35 — Umgebungstrennung: lokal ist die Wahrheit, `VITE_` ist eine Sicherheitsregel

**Entscheidung:**

1. Entwicklung läuft ausschließlich gegen die lokale Instanz (`http://127.0.0.1:54321`). Docker wird
   damit Projektvoraussetzung.
2. `.env` wird aus der Versionskontrolle genommen (`git rm --cached`) und in `.gitignore`
   aufgenommen; committet wird `.env.example` mit den lokalen Standardwerten.
3. Der Service-Role-Key heißt `SUPABASE_SERVICE_ROLE_KEY` — **ohne** `VITE_`-Präfix.

**Begründung:** Zu 3 ist die Regel keine Konvention, sondern ein Schutzmechanismus: Vite bündelt
_alles_ mit `VITE_`-Präfix in den Browser. Ein `VITE_SUPABASE_SERVICE_ROLE_KEY` wäre ein Key, der
RLS umgeht, ausgeliefert an jeden Besucher. Die Namensregel verhindert das, bevor ein Review es
bemerken müsste.

Zu 1: Da die Cloud-Instanz ein Wegwerf-Spike ist, hieße Weiterentwickeln gegen sie, gegen ein Schema
zu arbeiten, das es bald nicht mehr gibt. Nebeneffekt: die lokalen Zugangsdaten sind bei Supabase auf
jeder Maschine identisch und können wörtlich in `.env.example` stehen —
`pnpm install && pnpm db:start && pnpm dev` funktioniert damit ohne Geheimnisse.

**Ausdrücklich benannt:** Der bisherige publishable key bleibt in der Git-Historie. Das ist folgenlos
— er ist öffentlich (siehe E13) — soll aber nicht später für ein Versäumnis gehalten werden.

**Und der Satz, der zu E13/E7 gehört:** In v1 gibt `is_staff()` hart `false` zurück; alles
Administrative läuft über den Service-Role-Key. Der Tag, an dem jemand diesen Key ins Frontend legt,
weil „der Admin-Bereich sonst nicht geht", ist der Tag, an dem RLS wertlos wird. Der Ausweg ist dann
nicht der Key, sondern der in E13 benannte Seam: `is_staff()` an genau einer Stelle ändern.

> **Nachtrag 2026-11-25 (E53, V18), umgesetzt 2026-12-02:** Genau dieser Ausweg ist Phase 11. Dazu kommt ein
> lokaler Admin aus `supabase/seed.sql` (`admin@karawanken-hof.local`). Seine Zugangsdaten gelten
> **nur lokal**: `seed.sql` läuft bei `db reset`, nie bei `db push`. Für die Cloud gilt deshalb:
> **niemals** `supabase db push --include-seed`, und Admins der Cloud entstehen nur über die spätere
> Edge Function.

### E36 — `posts` bleibt, aber als eigene, benannte Spike-Migration

**Entscheidung:** Die Tutorial-Tabelle `posts` bekommt eine eigene, **letzte** Migration mit
Kommentarkopf „Kurs-Spike, nicht Teil der Domäne" plus Seed-Zeilen.

**Begründung:** An ihr hängen drei Views (`PostsView`, `SinglePostView`, `AdminPostsView`) und zwei
Routen. Da die Migrationshistorie bei `hotels` beginnt und nicht die Cloud einfängt, wäre `posts`
lokal sonst nicht vorhanden — die drei Views liefen ab dem ersten `pnpm db:reset` ins Leere. Ein
Kursprojekt, in dem die Hälfte der Routen bricht, ist als Lehrmaterial wertlos. Als eigene, klar
gekennzeichnete Migration bleibt sichtbar, dass sie nicht zur Domäne gehört, und ihr Entfernen ist
später ein `git rm` plus eine Drop-Migration.

**Stand 2026-12-10:** Entfernt. Views, Route `/admin/posts` und `posts.service.ts` sind gelöscht,
die Tabelle fällt mit `…_drop_posts_spike.sql`, die Seed-Zeilen sind raus.

---

## 4g. Entschieden (Runde 7) — bei der Umsetzung

Diese Runde entstand **während** der Phasen 1–7. Jeder Punkt hier ist eine Stelle, an der die
Umsetzung etwas gezeigt hat, das man am Reißbrett nicht sehen konnte.

### E37 — Verfügbarkeit in **drei** Funktionen, und die Zahlen werden mitmaskiert

**Entscheidung:** Ein interner Kern `availability_nights()` liefert rohe Zahlen und feine Gründe;
`availability_calendar()` und `search_availability()` sind maskierte Sichten darauf. Zusätzlich
werden für Gäste **auch `rooms_free` und `total_amount_cents`** unterdrückt, wenn eine Nacht bzw.
Kategorie nicht buchbar ist.

**Begründung, Teil 1 — warum drei statt zwei:** `create_booking` braucht den **genauen** Grund einer
Ablehnung, um den strukturierten Fehler aus E31 zu erzeugen. Es läuft zwar als `SECURITY DEFINER`,
aber `is_staff()` gibt trotzdem `false` zurück — E13 ist rollenbasiert, nicht kontextbasiert. Über
die maskierte Funktion wäre E31 nicht erfüllbar gewesen. Die Forderung des Umsetzungsplans („zwei
Implementierungen derselben Regel wären die eigentliche Fehlerquelle") bleibt erfüllt: alle drei
Aufrufer lesen aus **einer** Quelle.

**Begründung, Teil 2 — warum auch die Zahlen:** E28 verlangt nur die Maskierung des _Grundes_. Aber
`ausgebucht` bedeutet `rooms_free = 0` und `kein_preis` bedeutet `rooms_free > 0`. Wer die Zahl
zeigt und den Grund verbirgt, hat nichts verborgen. Das war eine Lücke in E28, keine Auslegung.

**Nicht maskiert bleiben `vergangenheit` und `ausserhalb_horizont`:** Sie verraten nichts über den
Betrieb, und „so weit im Voraus nehmen wir noch keine Buchungen an" ist eine Auskunft, die dem Gast
hilft, statt ihn raten zu lassen (E30).

### E38 — Admin-Zugang über **EXECUTE-Rechte**, nicht über einen `is_staff()`-Wachposten

**Entscheidung:** `find_rate_gaps()`, `availability_nights()` und `rls_audit()` prüfen intern
**nicht** `is_staff()`. Den Zugang regelt allein das `EXECUTE`-Recht: `service_role` darf, `anon`
und `authenticated` dürfen nicht.

**Begründung:** Ein `if not is_staff() then raise`-Wachposten hätte in v1 **auch den
Service-Role-Key** abgewiesen, denn `is_staff()` gibt für _jede_ Rolle `false` zurück. Die
Funktionen wären damit für niemanden aufrufbar gewesen — eine Prüffunktion, die niemand ausführen
kann, ist keine.

**Bekannte Folge, ausdrücklich benannt:** Damit ist der Staff-Zweig von E28 in v1 **toter Code**.
Die feinen Gründe `ausgebucht`, `kein_preis` und `zu_klein` erreichen niemanden, auch nicht über den
Service-Role-Key, und sind deshalb ungetestet. Der billigste Ausweg wäre eine Zeile in `is_staff()`:
`select auth.role() = 'service_role'`. Das ist eine Änderung am Seam aus E13 und steht bewusst offen.

> **Nachtrag 2026-11-25 (E53):** Der offene Punkt ist entschieden. `service_role` wird **nicht**
> Personal. Die Entscheidung oben (Zugang über EXECUTE-Rechte) bleibt gültig. Mit Phase 11 ist der
> Staff-Zweig **kein toter Code mehr**: Ein angemeldeter aktiver Admin oder `staff` sieht die feinen
> Gründe und die ungedeckten Zahlen. Getestet wird das mit dem angemeldeten Seed-Admin, nicht mit dem
> Service-Role-Key.
>
> **Nachtrag 2026-12-02 (Phase 11 umgesetzt):** Der Staff-Zweig ist jetzt erreichbar und getestet:
> `availability.spec.ts`, Block „Fall 4 aus Sicht des Personals“ — Seed-Admin sieht `kein_preis` und
> `rooms_free`, anon und angemeldeter Gast weiterhin `nicht_buchbar` ohne Zahlen. Noch ungetestet:
> der feine Ablehnungscode von `create_booking()`, wenn Personal bucht (bucht heute niemand).

### E39 — Der Nebenläufigkeitstest braucht **mehr als zwei** gleichzeitige Anfragen

**Entscheidung:** Der Test zu E10 feuert **sechs** gleichzeitige Buchungen auf **drei** Zimmer, nicht
zwei auf eines.

**Begründung — gemessen, nicht vermutet:** Mit probeweise entferntem `pg_advisory_xact_lock` blieb
die Zwei-Anfragen-Variante aus dem Umsetzungsplan **grün**. Zwei HTTP-Anfragen überschneiden sich
nicht zuverlässig genug, um die Lücke zu treffen. Die Sechs-Anfragen-Variante fiel im selben Versuch
sofort um: **alle sechs** Buchungen gingen durch, das Hotel war doppelt überbucht.

**Warum das hier steht und nicht nur im Testkommentar:** Ein Test, der eine Entscheidung belegen
soll, es aber nicht tut, ist schlimmer als kein Test — er täuscht Sicherheit vor. Beide Varianten
stehen jetzt im Code, jede mit dem Vermerk, welche davon trägt.

### E40 — Die Abnahme aus Phase 7 ist eine **Funktion**, keine Checkliste

**Entscheidung:** `rls_audit()` prüft im Katalog: Tabellen ohne RLS, Tabellen ohne jede Policy,
Policies mit direktem `auth.uid()`, `SECURITY DEFINER` ohne fixiertes `search_path`, interne
Funktionen mit `EXECUTE` für `anon`, entzogene Rechte auf `booking_events`, Schreib-Policies auf
`bookings`. Keine Zeilen = bestanden.

**Begründung:** Eine von Hand durchgegangene Checkliste ist genau einmal richtig — an dem Tag, an
dem jemand sie durchgegangen ist. Die nächste Tabelle entsteht in einer späteren Migration, und eine
fehlende Policy erzeugt **keine Fehlermeldung**, sondern nur zu viel Sichtbarkeit. Die Funktion
prüft auch Tabellen, die es heute noch nicht gibt.

**Gegenprobe durchgeführt:** Alle sieben Prüfungen wurden mit absichtlich eingebauten Verstößen
ausgelöst und melden korrekt. Eine Prüffunktion, die nie etwas findet, ist nicht von einer kaputten
zu unterscheiden.

### E41 — `create_booking` überschreibt keine Kundenstammdaten

**Entscheidung:** Findet die Funktion einen Kunden über `email_normalized`, verwendet sie ihn — sie
aktualisiert aber **nicht** Name und Telefonnummer aus der aktuellen Eingabe.

**Begründung:** Wer zum zweiten Mal bucht und den Vornamen anders tippt, soll seinen Datensatz nicht
überschreiben. Stammdatenpflege ist ein eigener Vorgang mit eigener Absicht; eine Buchung ist keine
Gelegenheit, sie beiläufig mitzuerledigen.

**Ebenfalls hier festgehalten:** Mehrere **Kategorien** in einem Vorgang sind noch nicht möglich —
`p_rooms` bucht _n_ Zimmer **derselben** Kategorie und erzeugt dann die `booking_groups`-Zeile aus
E27. Mehrere Kategorien verlangten einen `jsonb`-Parameter mit Positionen; die Struktur ist darauf
vorbereitet (Gruppe + Schleife), aber eine Schnittstelle, die die Oberfläche heute nicht bedienen
kann, wäre Ballast (E15).

> **Nachtrag 2026-09-09:** Der letzte Absatz ist durch **E44** überholt. Die Oberfläche kann die
> Schnittstelle inzwischen bedienen — damit fällt die Begründung, sie nicht zu bauen.

---

## 4h. Entschieden (Runde 8) — Anbindung der Buchungsseite

Diese Runde entstand beim Anschluss der bestehenden Buchungsseite an das Schema (Branch
`verbindung-ui-zu-datenbank`, 2026-09-09). Sie enthält nur **Domänenentscheidungen**; das Vorgehen
und die Frontend-Architektur stehen als V8–V16 im [Umsetzungsplan](./umsetzungsplan.md), dort auch
die vollständige Frage-Antwort-Aufzeichnung.

Drei der fünf Entscheidungen sind Korrekturen an Annahmen aus den Phasen 1–7. Das ist kein Makel des
Schemas, sondern der erwartbare Ertrag der ersten echten Oberfläche darauf: Erst wer die Maske baut,
merkt, welche Felder nirgends hinpassen.

### E42 — Die Rechnungsadresse ist eine **eigene Tabelle**, nicht eine Spaltengruppe am Kunden

> **Revidiert durch E50 (2026-09-26):** Sitzadresse und Rechnungsadressen liegen gemeinsam in
> `customer_addresses`, getrennt durch `kind`. `billing_addresses` wurde nie migriert.

**Entscheidung:** `billing_addresses` mit `customer_id` als 1:n-Beziehung. Spalten: `street`,
`house_number`, `postal_code`, `city`, `country_code` (ISO-3166-1 alpha-2, `check char_length = 2`),
dazu `archived_at` (E22) und die üblichen Zeitstempel. **Kein** `is_default`, **kein** `label`,
**kein** `company`/`recipient_name`.

**Begründung:** Eine Adresse am Kunden wäre dessen **Sitzadresse** — wo er wohnt. Die
Rechnungsadresse ist etwas anderes: wohin die Rechnung geht. Die beiden fallen häufig zusammen und
sind trotzdem nicht dasselbe Feld; wer sie in eine Spaltengruppe legt, kann sie nie wieder trennen,
ohne Daten zu interpretieren. Ein Kunde kann mehrere haben (privat, Firma, Zweitwohnsitz), also ist
es eine Tabelle.

**Warum Straße und Hausnummer getrennt** und nicht als `address_line1` wie bei `hotels`: Das
Formular hat zwei Felder. Zusammenkleben und später wieder auseinanderparsen verliert Information —
und zwar genau bei den Adressen, bei denen es darauf ankommt („Musterstraße 3a/2/17").

**Preis, benannt:** `country_code` statt Freitext heißt, dass die Oberfläche eine Auswahl anbieten
muss (AT/DE/CH/IT/SI) statt eines Eingabefelds. Das ist Absicht — Freitext-Länder sind in jeder
späteren Auswertung wertlos, und „Österreich"/„Oesterreich"/„AT" nebeneinander ist kein Datenbestand,
sondern eine Aufräumaufgabe auf Vorrat.

**Was bewusst fehlt:** `is_default` und `label` sind nur bedienbar, wenn ein Gast seine Adressen
sehen kann. Er kann es in v1 nicht (siehe E43), also wären es Spalten, die niemand füllt.
`company`/`recipient_name` kommen mit der ersten Firmenbuchung — additiv.

### E43 — Die Buchung **verweist** auf die Adresse; benutzte Adressen sind unveränderlich

> **Angepasst durch E51 (2026-09-26):** Die Buchung verweist auf Sitz- **und** optionale
> Rechnungsadresse; `billing_address_id` ist nullable. Die Unveränderlichkeit sitzt in einem Trigger
> statt in der UPDATE-Policy.

**Entscheidung:** `bookings.billing_address_id uuid not null references billing_addresses`. Die
Adressfelder werden **nicht** zusätzlich in `bookings` eingefroren. Stattdessen darf eine
Adresszeile, an der eine Buchung hängt, nicht mehr geändert werden — auch nicht von `is_staff()`.
Durchgesetzt über eine UPDATE-Policy mit `SECURITY DEFINER`-Hilfsfunktion
`billing_address_in_use(uuid)`. Lesen dürfen der Kunde selbst und Mitarbeitende
(`customer_id = current_customer_id() or is_staff()`), schreiben tut in v1 ausschließlich
`create_booking`.

**Begründung:** „Eine Buchung ist ein Vertrag" (Leitsatz 3) gilt für die Rechnungsadresse genauso wie
für den Preis. Zieht der Gast 2027 um, darf sich die Rechnungsadresse der Buchung von 2026 nicht
rückwirkend ändern. Es gibt zwei Wege dorthin — die Fakten kopieren (wie `booking_nights` es mit dem
Preis tut) oder die Zeile unveränderlich machen. Beim Preis war Kopieren richtig, weil er pro Nacht
verschieden ist und aus einer Berechnung stammt. Bei der Adresse ist es Kopieren von sechs Spalten
ohne Gegenwert — und schafft die zweite Wahrheit, die das Schema an anderer Stelle (Tages-Inventar,
E10) ausdrücklich meidet.

**Warum auch Mitarbeitende nicht ändern dürfen:** Eine Rechnungskorrektur ist ein realer Vorgang,
aber sie ist ein *Vorgang* — eine neue Zeile plus ein Eintrag in `booking_events`, nachvollziehbar.
Ein stilles `UPDATE` auf einer Adresse, an der eine bezahlte Buchung hängt, ist keine Korrektur,
sondern eine Änderung der Vergangenheit ohne Spur.

**Preis, benannt, zweifach:** Erstens ist „unveränderlich" hier eine **Policy**, kein Constraint —
der Service-Role-Key umgeht RLS vollständig. Es heißt „kein Weg über die Anwendung", nicht „physisch
unmöglich". Zweitens sieht in v1 **niemand** einen Unterschied: Ohne Login ist
`current_customer_id()` leer und `is_staff()` gibt `false` (E13/E35). Wir entscheiden hier die Regel,
die am Tag der Kundenkonten greift — kein heute sichtbares Verhalten. Praktisch entsteht in v1 pro
Buchung genau eine Adresszeile, weil der Gast seine vorhandenen nicht lesen und also nicht
wiederverwenden kann.

### E44 — `create_booking` bucht **mehrere Kategorien** in einem Vorgang

**Entscheidung:** Die Parameter `p_room_type_id` und `p_rooms` werden durch
`p_positions jsonb` ersetzt: `[{"room_type_id": "…", "rooms": 2}, …]`. Die Funktion prüft **jede**
Position Nacht für Nacht gegen `availability_nights`, legt bei mehr als einer resultierenden Buchung
die `booking_groups`-Zeile an (E27) und schreibt alles in **einer** Transaktion. Die alte Signatur
wird ersetzt, nicht als Überladung danebengestellt. Obergrenze: 8 Zimmer je Vorgang.

**Begründung:** Das ist die Revision des Nachsatzes von E41. Die Begründung dort war nicht „geht
nicht", sondern „die Oberfläche kann es nicht bedienen, also wäre es Ballast (E15)". Die Oberfläche
kann es jetzt: Sie fragt Mengen pro Zimmerart ab. Damit fällt die Begründung, und der vorbereitete
Weg (Gruppe + Schleife) wird gegangen. Der Familienfall „ein Doppelzimmer und ein Einzelzimmer" ist
genau der, für den man Mengen nach Zimmerart angibt — in zwei getrennten Buchungen hieße er: zweimal
das Adressformular ausfüllen, zwei Buchungsnummern für eine Reise.

**Warum der hotelweite Advisory-Lock hier seinen Ertrag abwirft:** Er deckt alle Positionen
gemeinsam ab. Wäre er pro Kategorie gewählt worden, bräuchte eine Zwei-Kategorien-Buchung jetzt zwei
Locks in garantierter Reihenfolge — genau die Verklemmung, die E33 vorausgesehen hat. Die
Entscheidung zahlt sich hier zum ersten Mal aus.

**Ausdrücklich verworfen:** `create_booking` zweimal nacheinander aus dem Frontend aufzurufen. Das
sieht aus wie dasselbe zum Nulltarif, bricht aber die Atomarität — schlägt der zweite Aufruf fehl,
steht die erste Buchung bereits verbindlich in der Datenbank, und niemand hat sie bestellt.

**Preis, benannt:** Der `jsonb`-Parameter kommt in den generierten Typen als `Json` an und verliert
damit die Typsicherheit, die E7/Phase 8 gerade herstellen. Für eine Liste variabler Länge gibt es
dazu keine Alternative (Arrays zusammengesetzter Typen sind über PostgREST schlechter, nicht besser).
Der Ausgleich ist ein handgeschriebener Eingabetyp in der Service-Schicht **plus** Validierung in der
Funktion selbst — die Datenbank bleibt die letzte Verteidigungslinie (Leitsatz 1). Zweiter Preis: Der
strukturierte Fehler aus E31 braucht ein Feld mehr, nämlich **welche** Position gescheitert ist;
sonst weiß die Oberfläche das Datum, aber nicht die Karte, an der sie es anzeigen soll.

### E45 — Die Belegung gilt **pro Zimmer**, nicht pro Reise

> **Revidiert am 2026-09-23 durch E48.** Die Belegung ist seitdem eine Gesamtzahl des Vorgangs.
> Der Text bleibt stehen, weil E48 ohne ihn nicht verständlich ist.

**Entscheidung:** `p_adults`/`p_children` beschreiben die Belegung **eines** Zimmers. „2 Erwachsene"
mit 3 Zimmern sind sechs Personen. Die Oberfläche beschriftet das Feld entsprechend („Gäste pro
Zimmer"). Eine Belegung **je Position** (Doppelzimmer 2 Erwachsene, Einzelzimmer 1 Erwachsener) gibt
es in v1 nicht.

**Begründung:** Die Datenbank hat sich hier längst festgelegt, nur hat es vor der Mengenauswahl
niemand gemerkt: `availability_nights` prüft `max_occupancy` **pro Zimmer** (E15), und
`create_booking` schreibt `p_adults` in **jede** der *n* Buchungszeilen. Die Oberfläche las sich
umgekehrt — ein zentrales „Anzahl der Gäste" über der Seite wirkt wie eine Gesamtzahl. Diese
Doppeldeutigkeit war folgenlos, solange es genau ein Zimmer gab; mit Mengen produziert sie falsche
Suchergebnisse. Die Semantik der Datenbank umzudrehen hieße, `max_occupancy` gegen sich selbst zu
verwenden — also gewinnt die Datenbank, und die Beschriftung wird ehrlich.

**Preis, benannt:** Eine Familie mit zwei Erwachsenen und einem Kind, die ein Doppel- und ein
Einzelzimmer nimmt, kann ihre Belegung in v1 nicht korrekt angeben — sie sucht mit der Belegung, die
für **beide** Zimmer passen muss, und schließt damit Kategorien aus, die für das Einzelzimmer
gereicht hätten. Das ist die bekannte Lücke dieser Runde. Der Ausweg ist ein Feld mehr pro Position
im `jsonb` aus E44, also additiv und ohne Schemaänderung.

### E46 — Die Bestätigung behauptet keine Mail, und sie nennt die Buchungsnummer

**Entscheidung:** Das Bestätigungs-Popup aus dem Entwurf sagt in v1 „Ihre Buchung ist bestätigt."
statt „Bitte bestätigen Sie diese via erhaltener Email." und zeigt **`booking_reference`**,
Zeitraum und Gesamtpreis.

**Begründung:** Der Entwurfstext widerspricht E11. Dort wurde `pending` ausdrücklich verworfen — „ein
Zustand, aus dem nichts herausführt, solange es keine Zahlung gibt". Eine Buchung ist im Moment ihrer
Entstehung `confirmed` und verbindlich. Der Gast aufzufordern, etwas zu bestätigen, was bereits gilt,
wäre falsch; ihn dafür auf eine Mail zu verweisen, die noch niemand versendet, wäre doppelt falsch.
Und ohne Mail und ohne Kundenkonto ist die Buchungsnummer das **einzige**, woran der Gast seine
Buchung je wiederfindet — sie wegzulassen macht die Bestätigung zu einer Höflichkeitsfloskel.

**Der Satz kommt zurück**, sobald der Mailversand steht; ein Kommentar an der Stelle im Code hält
fest, warum er weg ist. Damit ist es eine datierte Abweichung vom Entwurf, kein stiller Umbau.

---

## 4i. Entschieden (Runde 9) — Frühstück als Zusatzleistung

Ausgangslage: Die Buchungsseite soll je Zimmerkategorie eine Checkbox „mit Frühstück" bekommen,
17 € pro Person und Nacht. Die Frage war ausdrücklich, **ob** der Betrag in den Zimmerpreis wandert
oder ein eigener Posten wird.

### E47 — Das Frühstück ist ein eigener Posten, nicht Teil des Zimmerpreises

**Entscheidung:** Zwei neue Tabellen — `services` (Stammdaten: was gilt heute) und `booking_extras`
(Vertrag: was beim Buchen galt) — nach demselben Muster wie `room_type_rates`/`booking_nights`.
`bookings` bekommt `extras_amount_cents` und die generierte Spalte `grand_total_cents`;
`total_amount_cents` behält seine Bedeutung als **Zimmerpreis**. `create_booking` bekommt
`p_with_breakfast boolean`. Preis: 17 € pro Erwachsenem, 8,50 € pro Kind, je Person **und Nacht** —
gefrühstückt wird am Morgen nach jeder gebuchten Nacht, das letzte am Abreisetag.

**Begründung — drei Gründe, von denen jeder allein reicht:**

1. **Der Zimmerpreis kann es nicht ausdrücken.** `room_type_rates.amount_cents` gilt pro **Zimmer**
   und Nacht, das Frühstück kostet pro **Person** und Morgen. Ein Doppelzimmer mit einem statt zwei
   Gästen kostet dasselbe Zimmer, aber ein Frühstück weniger. In einer Preiszeile ist das erst mit
   Belegungspreisen darstellbar (E5) — und die sind ausdrücklich vertagt.
2. **Das Einfrieren wäre unumkehrbar.** `booking_nights` friert den Preis pro Nacht ein (E21). Wäre
   das Frühstück eingebacken, ließe sich an einer bestehenden Buchung nie mehr trennen, was
   Beherbergung und was Verpflegung war — und getrennt ausgewiesen werden muss beides, sobald aus
   der Buchung eine Rechnung wird.
3. **Der Client darf den Preis nicht setzen** (E6, Leitsatz 1). `create_booking` rechnet die Summe
   selbst. Ein Aufschlag, den nur das Frontend kennt, stünde im Checkout und fehlte in der
   angelegten Buchung — der Gast sähe den Rechenfehler auf der Bestätigung. Das ist derselbe Fall,
   den V16 bei der Zeile „Extra Angebot 23 €" schon einmal verhindert hat.

**Ausdrücklich verworfen: ein zweiter Rate-Plan** („Übernachtung mit Frühstück"). Der Seam aus E5
liegt bereit, trägt hier aber nicht: derselbe Konflikt Person/Zimmer wie unter 1., dazu jede Saison
und jede Kategorie doppelt zu pflegen — eine Preisänderung müsste an zwei Stellen passieren, und
eine vergessene wäre stillschweigend ein falscher Preis. Der Rate-Plan-Seam ist für **andere
Konditionen desselben Zimmers** gedacht (flexibel / nicht erstattbar), nicht für eine zusätzliche
Leistung.

**Warum `total_amount_cents` seine Bedeutung behält:** Die Spalte war bisher deckungsgleich mit der
Summe der `booking_nights`. Diese Invariante umzudefinieren hieße, jede bestehende Abfrage, jeden
Test und die Rückgabe von `create_booking` still etwas anderes meinen zu lassen. Der volle Betrag
bekommt deshalb einen **eigenen Namen** (`grand_total_cents`, generiert) — damit gibt es keine
Stelle mehr, an der „die Summe" zweideutig ist.

**Erwachsene und Kinder sind zwei Positionen**, nicht eine Summe: Es sind zwei Preise, auf einer
Rechnung stehen deshalb zwei Zeilen, und aus einem zusammengezogenen Betrag ließe sich „2 Erwachsene
und 1 Kind" später nicht mehr zurückrechnen. Die Datenbank kennt nur die *Anzahl* der Kinder, kein
Alter — eine Altersgrenze wäre eine eigene Entscheidung.

**Preis, benannt:** `p_with_breakfast` gilt für **alle** Zimmer eines Aufrufs, also für eine
Kategorie. Genau das ist die Granularität der Checkbox. Frühstück je **einzelnem** Zimmer verlangte
`booking_items` (E20/E27) — der einzige teure Umbau, und er wird dafür nicht angefasst. Sobald E44
`p_room_type_id`/`p_rooms` durch `p_positions jsonb` ersetzt, wandert der Wert als Feld in die
Position; das ist derselbe Weg, den E45 für die Belegung je Position beschreibt.

**Damit fällt ein Punkt hinter dem Scope-Zaun (E15) weg** — additiv, wie dort behauptet: Keine
bestehende Tabelle ändert ihre Bedeutung, und der nächste Zusatz (Zustellbett, Kinderbett) ist ein
`INSERT` in `services`, keine Migration.

## 4j. Entschieden (Runde 10) — Belegung als Gesamtzahl

Ausgangslage: Beim Entwurf der Zusatzleistungen (Kinderbett „höchstens eines je Zimmer, aber als
Gesamtzahl") stellte sich heraus, dass die Oberfläche die Gästezahl als **Gesamtzahl** meint — „1 Kind"
heißt ein Kind, nicht eines pro Zimmer. E45 hatte das Gegenteil festgelegt.

### E48 — Die Belegung ist eine **Gesamtzahl** des Vorgangs (revidiert E45)

**Entscheidung:** `p_adults`/`p_children` beschreiben den **ganzen** Vorgang. Umgesetzt zusammen mit
E44 in `20260923101000_occupancy_total.sql`:

1. **Prüfung erst an der Auswahl.** Eine Gruppe passt, wenn die Summe aus Zimmer × `max_occupancy`
   über **alle** gewählten Positionen mindestens Erwachsene + Kinder ist. `search_availability`
   sortiert deshalb keine Kategorie mehr als `zu_klein` aus — eine Double Suite ist für vier
   Personen nicht zu klein, sie braucht zwei Zimmer. Verbindlich prüft `create_booking`; die
   Oberfläche zeigt vorher „Noch n Personen ohne Bett".
2. **Jedes Zimmer braucht einen Erwachsenen.** Zimmer ≤ Erwachsene, sonst `ungueltige_belegung`. Der
   Mengenwähler deckelt entsprechend und nennt den Grund.
3. **Der Kalender fragt das ganze Hotel.** Eine Nacht ist buchbar, wenn die Gruppe in die freien
   Zimmer mit Preis passt — gerechnet von `group_capacity()` mit den größten Zimmern zuerst und
   höchstens min(Erwachsene, 8) Zimmern. `zu_klein` heißt jetzt: auch leer reicht das Hotel nicht.
4. **Die Datenbank verteilt die Gäste auf die Zimmer**, weil `bookings.adults/children` weiterhin
   je Zimmerzeile gelten und `max_occupancy` dort die harte Grenze bleibt. Regel: Zimmer in der
   Reihenfolge der Positionen; jedes bekommt einen Erwachsenen, dann die übrigen Erwachsenen
   reihum, dann die Kinder reihum, jeweils bis `max_occupancy`. Die Aufteilung ist vorläufig — die
   Rezeption kann sie ändern. Die Gesamtbelegung steht zusätzlich im `created`-Ereignis.
5. **Frühstück gilt für alle Gäste des Vorgangs**, nicht je Kategorie: `p_with_breakfast` ist ein
   Parameter des Vorgangs. Jede Zimmerzeile trägt das Frühstück **ihrer** Gäste; die Summe ist
   genau der Betrag, den der Gast vorher gesehen hat. Die Checkbox wandert von der Zimmerkarte unter
   die Liste.

**Begründung:** Eine Gästezahl, die mit der Zimmerzahl multipliziert wird, lädt zu falschen
Suchergebnissen und falschen Preisen ein (sechs Frühstücke für drei Personen). Die in E45 benannte
Lücke — „ein Doppel- und ein Einzelzimmer für eine Familie" — ist mit Gesamtzahlen der Normalfall
statt der Ausnahme.

**Ausdrücklich verworfen:** die Gesamtbelegung nur an `booking_groups` zu speichern (größerer
Schemaeingriff, und `max_occupancy` wäre je Zeile nicht mehr prüfbar) sowie eine Aufteilung durch den
Gast (ein neues Bedienelement für eine Frage, die die Rezeption ohnehin klärt).

**Preis, benannt:** Die Verteilung ist eine Regel der Datenbank, keine Aussage des Gastes. Wer genau
in welchem Zimmer schläft, weiß die Buchung nicht. Und E44 ist damit ohne die Rechnungsadresse aus V13
umgesetzt: `create_booking` wird für `billing_addresses` noch einmal ersetzt.

### E49 — Zusatzleistungen je Vorgang

**Entscheidung:** Unter der Zimmerliste steht die Sektion „Zusatzleistungen" mit dem Frühstück (E48)
und fünf Leistungen je Vorgang. Umgesetzt in `20260923102000_services_per_booking.sql` und `seed.sql`:

| Code | Leistung | `charge_basis` | Preis (Seed) |
| --- | --- | --- | --- |
| `CHILD_BED` | Kinderbett | `per_unit` | 0 € — nur mit Kind, höchstens eines je Zimmer |
| `GARAGE` | Tiefgarage (1 Stellplatz) | `per_night` | 15 € |
| `PET` | Haustier (1 Tier) | `per_stay` | 10 € |
| `LATE_CHECKOUT` | Late Check-out bis 15 Uhr | `per_stay` | 0 € — nach Verfügbarkeit |
| `MASSAGE` | Massage, 50 Minuten | `per_stay` | 75 € — Termin vor Ort |

1. **Einmal je Vorgang, an der ersten Buchung.** Ein Häkchen heißt „für den Aufenthalt", nicht „je
   Zimmer". Die Posten hängen an der ersten Buchungszeile, weil `booking_extras` an `booking_id`
   hängt und ein Stellplatz sich nicht auf drei Zimmer aufteilen lässt.
2. **Drei neue Bezugsgrößen statt neuer Spalten:** `per_night` (Nächte), `per_stay` (1), `per_unit`
   (gewählte Menge). Das hatte der Kommentar an `charge_basis` in E47 so vorausgesagt.
3. **0 € ist erlaubt.** Kinderbett und Late Check-out kosten nichts, müssen aber als Posten dastehen —
   sonst weiß niemand, dass das Bett bereitstehen muss.
4. **`guest_kind = 'none'`** für Leistungen, die nicht pro Person rechnen. Die Regel steht in
   `create_booking`, weil ein Tabellen-`CHECK` nicht in `services` nachsehen kann.
5. **`create_booking(…, p_services jsonb)`**, z. B. `[{"code":"GARAGE"},{"code":"CHILD_BED","quantity":2}]`.
   Abgelehnt werden `BREAKFAST` in der Liste (eigener Parameter), doppelte Codes, Mengen ≠ 1 außerhalb
   von `per_unit` (`ungueltige_leistung`), unbekannte Codes (`leistung_unbekannt`, maskiert) und ein
   Kinderbett ohne Kind oder über min(Kinder, Zimmer) (`ungueltige_belegung`).
6. **Hinweis statt Kapazitätsprüfung.** Tiefgarage, Massage und Late Check-out haben in Wirklichkeit
   begrenzte Kapazität. v1 bucht und berechnet sie, die Beschreibung sagt „nach Verfügbarkeit" bzw.
   „Termin vor Ort". Eine echte Prüfung wäre ein eigenes Inventar.

**Ausdrücklich verworfen:** das Zustellbett (es hätte `max_occupancy` erhöhen müssen und damit Suche,
Kalender und Buchung berührt) und Icons in der Datenbank (Darstellung, zugeordnet über `code` im
Frontend wie die Ausstattung über `slug`).

**Preis, benannt:** Die Kinderbett-Regel hängt am Code `CHILD_BED`, nicht an einer Spalte. Kommt eine
zweite Leistung mit derselben Grenze, wird daraus eine Spalte.

---

## 4k. Entschieden (Runde 11) — Sitzadresse und optionale Rechnungsadresse

Ausgangslage: Beim Anbinden des Adressformulars kam eine fachliche Unterscheidung dazu, die E42 nur
als Begründung kannte: Die **Sitzadresse** gehört zum Kunden (wo er wohnt), die **Rechnungsadresse**
ist optional. Ein Kunde hat genau eine Sitzadresse, aber über die Zeit mehrere Rechnungsadressen
(Zweitwohnsitz, Firma A, später Firma B). Je Buchungsvorgang gibt es eine Sitzadresse und höchstens
eine Rechnungsadresse. Fehlt sie, geht die Rechnung an die Sitzadresse. Kundenidentität bleibt die
E-Mail (E26), einen Abgleich über Name und Adresse gibt es nicht.

### E50 — Sitz- und Rechnungsadressen in **einer** Tabelle `customer_addresses` (revidiert E42)

**Entscheidung:** `customer_addresses` mit `kind in ('residence', 'billing')`. Spalten wie in E42
(`street`, `house_number`, `postal_code`, `city`, `country_code`, `archived_at`), dazu `company`
(„Firma / z. Hd.“, nur bei `billing`) und die generierte Spalte `match_key`. Umgesetzt in
`20260926101000_customer_addresses.sql`.

1. **Eine aktive Sitzadresse je Kunde** über einen partiellen Unique-Index
   (`where kind = 'residence' and archived_at is null`). Ein Umzug archiviert die alte Zeile.
2. **Jede Adresse je Kunde und Art nur einmal**, auch archiviert: Unique-Index auf
   `(customer_id, kind, match_key)`. Wer zurückzieht, bekommt die alte Zeile zurück.
3. **`country_code` aus einer festen Liste** (AT/DE/CH/IT/SI) über `is_supported_country()`, einmal
   im `CHECK` und einmal in `create_booking`. Ein neues Land ist eine Zeile in der Funktion, keine
   Tabelle `countries` für fünf Werte.
4. **`company` jetzt statt „mit der ersten Firmenbuchung“ (E42):** Der häufigste Grund für eine
   abweichende Rechnungsadresse *ist* eine Firma. Ohne das Feld stünde auf der Rechnung an die
   Firmenadresse der Privatname.

**Begründung:** Beide sind Adressen desselben Kunden mit denselben sechs Spalten. Zwei Tabellen
hätten dieselbe Struktur doppelt. Die drei Regeln (eine Sitzadresse, mehrere Rechnungsadressen,
Rechnungsadresse optional) stehen damit im Schema: Index, 1:n, nullable Fremdschlüssel.

**Verworfen:** Sitzadresse als Spalten an `customers`. Sie wäre überschreibbar, und die Rechnung
einer alten Buchung, die an die Sitzadresse ging, hätte nach einem Umzug rückwirkend eine andere
Anschrift (Leitsatz 3). Ebenfalls verworfen: die Sitzadresse in eine `billing`-Zeile zu kopieren,
wenn keine Rechnungsadresse angegeben ist. Dann ließe sich nicht mehr unterscheiden, ob der Gast eine
abweichende Rechnungsadresse wollte.

### E51 — Die Buchung verweist auf Sitz- und optionale Rechnungsadresse; Stammdaten „neueste gewinnt“ (passt E43 an)

**Entscheidung:**

1. **`bookings.residence_address_id`** (Pflicht für jede neue Buchung) und
   **`bookings.billing_address_id`** (nullable, `null` = Rechnung an die Sitzadresse). Beide als
   zusammengesetzte Fremdschlüssel `(adresse, customer_id)`: Eine Buchung kann nur auf Adressen
   *ihres* Kunden zeigen. Alle Zimmer eines Vorgangs zeigen auf dieselben Adressen.
2. **Pflicht als `CHECK … NOT VALID`:** Die Buchungen vor dieser Migration haben keine Adresse und
   können keine bekommen. Erfinden wäre schlimmer als leer. Postgres prüft den `CHECK` bei jedem
   neuen `INSERT`/`UPDATE`, nur nicht rückwirkend.
3. **Unveränderlich per Trigger statt Policy:** Eine Adresse, an der eine Buchung hängt, darf
   inhaltlich nicht mehr geändert werden, auch nicht mit dem Service-Role-Key.
   **Archivieren** bleibt erlaubt, denn genau das passiert bei jedem Umzug. Die UPDATE-Policy aus E43
   hätte beides verboten und wäre vom Service-Role-Key umgangen worden.
4. **`create_booking` bekommt elf Skalarparameter (V13):** Sitzadresse (Pflicht, trotz Default, weil
   Parameter mit Default hinten stehen müssen) und Rechnungsadresse (alles oder nichts). Fehlende oder
   halbe Angaben und unbekannte Länder → `ungueltige_adresse`, für Gäste sichtbar wie
   `ungueltige_belegung`. Umgesetzt in `20260926102000_create_booking_addresses.sql`.
5. **Wiederverwenden statt duplizieren:** Gleich heißt gleich nach `trim`, Kleinschreibung und
   zusammengefassten Leerzeichen (`address_match_key()`). „Hauptstr.“ und „Hauptstraße“ bleiben
   verschieden. Mehr Unschärfe wäre Raten, und eine Adresse zu viel schadet weniger als zwei falsch
   zusammengelegte. Rechnungsadressen werden nie archiviert, weil ein Kunde mehrere zugleich hat.
6. **Name und Telefon: die neueste Eingabe gewinnt.** Bisher blieb der erste Datensatz stehen. Die
   E-Mail behält ihre ursprüngliche Schreibweise (E32).

**Preis, benannt:** Ohne Login kann **jeder, der die E-Mail eines Kunden kennt**, mit einer Buchung
dessen Namen, Telefon und aktive Sitzadresse ändern. Alte Buchungen sind geschützt, denn ihre
Adressen sind unveränderlich. Die Stammdaten sind es nicht. Das wird mit den Kundenkonten
abgesichert, nicht vorher.

---

## 4l. Entschieden (Runde 12) — Mitarbeitende und Rollen

Ausgangslage: Für eine spätere Administrationsoberfläche braucht die Datenbank Mitarbeitende und
Rollen. Bisher gab `is_staff()` hart `false` zurück, und alles Administrative lief über den
Service-Role-Key (E13, E35). Diese Runde legt nur die **Grundlage in der Datenbank** fest. Nicht
dazu gehören der Admin-Login im Frontend, der Routenschutz für `/admin*`, die Oberfläche zur
Benutzerverwaltung, die Edge Function für `auth.admin.*` und ein feingranulares RBAC.
Umgesetzt in **Phase 11** des Umsetzungsplans (2026-12-02). Begriffe stehen im
[`GLOSSARY.md`](../../GLOSSARY.md) im Projektwurzelverzeichnis.

Grilling-Runde vom 2026-11-25 (Q1–Q12, alle Empfehlungen angenommen):

| #   | Frage                                       | Entscheidung                                                                                  |
| --- | ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Q1  | Tabellenname, Abgrenzung zu Kunden           | `staff_members`; keine generische `profiles`-Tabelle; das Kundenprofil bleibt `customers`      |
| Q2  | Rollen als Enum, Check oder Tabelle?         | Nachschlagetabelle `staff_roles`, FK von `staff_members.role`                                  |
| Q3  | Was darf `staff` heute?                      | Alles, was `is_staff()` heute freigibt. Upgrade-Pfad: Fähigkeitsfunktionen (E53)               |
| Q4  | Gast und Mitarbeiter:in zugleich?            | Ja, beide Tabellen sind unabhängig                                                            |
| Q5  | Schutzregel für Admins                       | Invariante „mindestens ein aktiver Admin“ **und** Selbstschutz, beides per Trigger (E54)        |
| Q6  | Löschen oder deaktivieren?                   | Beides erlaubt für Admins; Normalfall ist `is_active = false`; Auth-Konto bleibt               |
| Q7  | Spalte `email`                               | bleibt, wird per Trigger aus `auth.users` gefüllt und nachgezogen; nicht von Hand schreibbar    |
| Q8  | `is_staff()` auch für `service_role`?         | Nein. E38 bleibt bei EXECUTE-Rechten                                                          |
| Q9  | `(select is_staff())` in alten Policies?     | Nicht jetzt; neue Policies ja; Upgrade-Pfad benannt                                           |
| Q10 | Seed-Zugangsdaten                            | `admin@karawanken-hof.local` / `admin-lokal-1234`, in `.env.example` (V18)                     |
| Q11 | Ablage der Doku                              | E52–E54 hier, Phase 11 im Umsetzungsplan, `GLOSSARY.md`, `schema.md`                          |
| Q12 | Zuschnitt der Tests                          | `staff-members.spec.ts` + Staff-Fälle in `availability.spec.ts`, drei neue angemeldete Clients |

### E52 — Mitarbeitende in **`staff_members`**, Rollen in **`staff_roles`**, getrennt von `customers`

**Entscheidung:**

1. `staff_members` mit `id uuid primary key references auth.users(id) on delete cascade`, `role`
   (FK auf `staff_roles.code`), `first_name`, `last_name`, `email`, `is_active boolean not null
   default true`, `created_at`, `updated_at` (Trigger `set_updated_at()`, E8).
2. `staff_roles (code text primary key, label text not null)` mit den Zeilen `admin` und `staff`.
   Eine neue Rolle ist eine neue Zeile, kein `ALTER TYPE`. Später kann `role_permissions` hier
   andocken.
3. **Keine** generische `profiles`-Tabelle. Das Kundenprofil ist und bleibt `customers` (E4). Ein
   Benutzerkonto kann Kunde, Mitarbeiter:in oder beides sein. Die Tabellen wissen nichts
   voneinander.
4. `email` dient der Anzeige in der späteren Oberfläche, die `auth.users` nicht lesen kann.
   Maßgeblich bleibt `auth.users`: Ein Trigger setzt `email` bei jedem Insert und Update aus
   `auth.users`, egal was der Aufrufer schickt. Ein Trigger auf `auth.users`
   (`after update of email`) zieht die Adresse nach.
5. `delete` auf `staff_members` heißt nur „hat keine Personalrechte mehr“. Das Benutzerkonto bleibt
   bestehen. Der Normalfall in der Oberfläche wird `is_active = false` sein (E22: nichts verschwindet
   ohne Not).

**Begründung:** Der Name folgt dem Muster von `customers`: Die Zeile *ist* das Personalmitglied, kein
„Profil“ davon. Eine gemeinsame `profiles`-Tabelle für Gäste und Personal würde genau die Trennung
wieder aufheben, die E4 billig gemacht hat. Gäste existieren ohne Konto, Personal nie. Für die
Nachschlagetabelle spricht, dass Abteilungsrollen angekündigt sind (Rezeption, Housekeeping,
Buchhaltung …). Werte aus einem Postgres-Enum lassen sich nur umständlich wieder entfernen.

**Verworfen:** `profiles` für alle Konten. `role` als Enum. `role` als `text` mit `CHECK`.
`email` ohne Synchronisation, also eine Kopie, die veraltet.

**Bekannte Folge:** Ein Auth-Benutzer, der in `booking_events.actor_user_id` vorkommt, lässt sich
nicht löschen (FK ohne `on delete`). Für die spätere Edge Function heißt das: Deaktivieren statt
Löschen ist nicht nur Konvention.

### E53 — `is_staff()` und `is_admin()` lesen `staff_members`; „Personal“ heißt vorerst **alle Rechte**

**Entscheidung:**

1. Neuer Seam `current_staff_member_id()`: liefert die `id` des angemeldeten Benutzers, **wenn** es
   eine **aktive** Zeile in `staff_members` gibt, sonst `null`. Das ist der einzige Ort, an dem
   `auth.uid()` zu einem Personalmitglied wird, analog zu `current_customer_id()` (E13). Policies
   für „das eigene Profil“ benutzen ihn, damit `rls_audit()` kein `auth.uid()` findet.
2. `is_staff()` = `current_staff_member_id() is not null`, also aktiv, egal mit welcher Rolle.
3. `is_admin()` = aktiv **und** `role = 'admin'`.
4. Alle drei Funktionen sind `SECURITY DEFINER` mit `set search_path = ''`. Das ist neu für
   `is_staff()`, sonst würde die Policy auf `staff_members` sich über `is_admin()` selbst aufrufen
   (dieselbe Rekursion wie bei `current_customer_id()`). `EXECUTE` erhalten `anon`,
   `authenticated` und `service_role`, denn Policies rufen sie für jeden Aufrufer auf.
5. `service_role` ist **kein** Personal: `auth.uid()` ist dort `null`, also liefern beide
   Funktionen `false`. E38 bleibt unverändert gültig (Zugang zu Admin-Funktionen über
   EXECUTE-Rechte).
6. Neue Policies schreiben `(select public.is_admin())` usw., damit die Funktion einmal pro Abfrage
   läuft statt pro Zeile. Die rund 25 bestehenden Policies mit nacktem `public.is_staff()` bleiben
   **vorerst** so.

**Begründung:** Das ist genau der Schritt, für den E13 den Seam gebaut hat. Eine Funktion wird
geändert, und jede Policy im Schema gilt sofort mit. Dass `staff` heute alles darf, was hinter
`is_staff()` liegt, ist bewusst grob. Es gibt nur zwei Rollen, und Personal anlegen kann nur ein
Admin, für den es noch keine Oberfläche gibt. Feinere Rechte schon jetzt hieße, alle Policies
umzuschreiben, und das sprengt den Rahmen.

**Umsetzung (2026-12-02):** `is_admin()` prüft nicht `auth.uid()` direkt, sondern über
`current_staff_member_id()`. So bleibt die Zuordnung Konto → Personal an genau einer Stelle, und
„aktiv“ ist mitgeprüft. Folge, bewusst so: Wer deaktiviert ist, sieht auch die eigene Zeile nicht mehr.

**Was sich durch die Änderung sofort ändert (bewusst geprüft):**

| Stelle                                                                           | vorher                    | nachher (angemeldet als aktives Personal)       |
| -------------------------------------------------------------------------------- | ------------------------- | ----------------------------------------------- |
| Schreib-Policies auf Stammdaten, Preisen, Leistungen, Bildern, Storage, `posts`  | niemand außer Service-Key | jede:r Mitarbeiter:in                           |
| Lese-Policies auf `customers`, Adressen, `bookings`, Nächte, Extras, Events      | nur eigene                | alle                                            |
| `mask_reason()`, `availability_calendar()`, `search_availability()` (E28, E37)   | immer maskiert            | feine Gründe und ungedeckte Zahlen              |
| `create_booking()` → `reject_booking()`                                          | Code maskiert             | feiner Code, wenn Personal bucht                |
| anonym, angemeldeter Gast, `service_role`                                        | —                         | **unverändert**: `is_staff()` = `false`         |

**Upgrade-Pfad (benannt, nicht gebaut):** Sobald eine dritte Rolle dazukommt (z. B. `reception`,
`housekeeping`), wird **vorher** `is_staff()` in **Fähigkeitsfunktionen** aufgeteilt, z. B.
`can_manage_catalog()`, `can_manage_rates()`, `can_read_bookings()`, `can_manage_staff()`. Sie
werden nach demselben Seam-Prinzip gebaut, und Policies fragen dann Fähigkeiten ab, nie Rollen.
Ohne diesen Schritt bekäme jede neue Rolle automatisch alle Rechte. Wird es noch feiner, folgt
`role_permissions` an `staff_roles` (E13, „volles RBAC“). Die Rolle als JWT-Claim per Auth Hook
bleibt der Performance-Schritt aus E13. Ebenso offen bleibt, die alten Policies auf
`(select …)` umzustellen.

**Verworfen:** Fähigkeitsfunktionen schon jetzt. `is_staff()` liefert `true` für `service_role`
(der Ausweg aus E38 ist mit echten Konten überflüssig). Rollenprüfung direkt in Policies.

### E54 — Es gibt **immer** mindestens einen aktiven Admin; niemand entzieht sich selbst die Admin-Rechte

**Entscheidung:** Ein `before update or delete`-Trigger auf `staff_members` setzt zwei Regeln durch.

1. **Invariante:** Eine Änderung, nach der es keinen aktiven Admin mehr gäbe, wird abgelehnt. Das gilt
   fürs Herabstufen (`role` weg von `admin`), fürs Deaktivieren (`is_active = false`) und fürs
   Löschen, auch fürs Löschen über die Kaskade von `auth.users`. Der Trigger nimmt vorher einen
   transaktionsweiten Advisory-Lock (wie E33). Zwei Admins, die sich gleichzeitig gegenseitig
   herabstufen, würden eine bloße Zählprüfung sonst beide bestehen. Fehlercode: `letzter_admin`.
2. **Selbstschutz:** Ein angemeldeter Admin darf **sich selbst** nicht herabstufen, nicht
   deaktivieren und nicht löschen. Fehlercode: `eigene_admin_rechte`. Für Aufrufe ohne Benutzer
   (Seed, `service_role`, die spätere Edge Function) greift nur die Invariante.

Die Codes sind deutsch, weil es Werte sind, die die Datenbank vorgibt (wie `ausgebucht`). Sie werden
mit `raise exception … using errcode = 'P0001'` geworfen, damit Tests und die spätere Oberfläche sie
sicher erkennen.

**Begründung:** Die Invariante schützt das System: Ohne aktiven Admin gibt es keinen Weg zurück außer
über den Service-Role-Key, also genau den Weg, den E35 aus dem Alltag verbannt. Der Selbstschutz ist
billiger Unfallschutz in der Oberfläche. Er allein reicht aber nicht: Zwei Admins können sich
gegenseitig herabstufen, und eine Kaskade von `auth.users` kennt keinen „selbst“. Ein `CHECK`
kann keine Aussage über andere Zeilen treffen, deshalb ein Trigger.

**Verworfen:** nur Selbstschutz (siehe oben). Nur die Prüfung in der späteren Edge Function, denn
dann wäre die Regel eine Absprache, keine Regel (Leitsatz 1).

---

## 4m. Entschieden (Runde 13) — Mitarbeitende anlegen

Ausgangslage: Phase 11 hat Mitarbeitende und Rollen in der Datenbank angelegt, Login, Routenschutz
und die Liste der Mitarbeitenden gibt es im Frontend. Eine Zeile in `staff_members` braucht aber
vorher ein Benutzerkonto in `auth.users`, und das kann nur der Service-Role-Key anlegen (E35).
Umgesetzt in **Phase 12** des Umsetzungsplans (2026-12-16).

Grilling-Runde vom 2026-12-16 (Q1–Q15, alle Empfehlungen angenommen):

| #   | Frage                              | Entscheidung                                                                                             |
| --- | ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Q1  | Wo wird angelegt?                  | Edge Function `create-staff-member`, prüft selbst `is_admin()`, Rollback des Kontos bei Fehler (E55)     |
| Q2  | Wie bekommt die Person Zugang?     | Startpasswort, das der Admin vergibt und persönlich weitergibt. Keine Einladung per E-Mail               |
| Q3  | Felder                             | Vorname, Nachname, E-Mail, Rolle (aus `staff_roles`), Startpasswort. Neu angelegt ist immer aktiv        |
| Q4  | E-Mail schon vergeben?             | Immer ablehnen (`email_vergeben`) – auch wenn das Konto zu einem Kunden gehört                           |
| Q5  | Oberfläche                         | Dialog über `openModal()` in der Mitarbeiterverwaltung, danach Liste neu laden                           |
| Q6  | Gestaltung                         | Kein Figma – bestehender Admin-Stil                                                                      |
| Q7  | Validierung                        | In der Function **und** im Formular, dieselben Regeln; Fehler als deutsche Codes mit Prüffunktion        |
| Q8  | Branch                             | `feature/staff-create` von `main`                                                                        |
| Q9  | Passwortregeln                     | mindestens 12 Zeichen (höchstens 72 Byte, Grenze von bcrypt). Globale Supabase-Einstellung bleibt        |
| Q10 | Passwortfeld                       | Ein Feld mit Anzeigen/Verbergen, ohne Wiederholung, ohne Generator                                       |
| Q11 | Passwortwechsel beim ersten Login? | Nicht jetzt – Folgeaufgabe                                                                               |
| Q12 | Vorauswahl der Rolle               | `staff`, damit niemand aus Versehen Admin wird                                                           |
| Q13 | Rückmeldung                        | Erfolgshinweis über der Liste (`role="status"`)                                                          |
| Q14 | Tests                              | Integrationstests der Function (`pnpm test:db`) und Unit-Tests der Validierung und der Antwortauswertung |
| Q15 | Schnitt                            | Vier Schritte (Function, Service, Oberfläche, Doku), je ein Commit nach Freigabe                         |

### E55 — Mitarbeitende entstehen über die Edge Function `create-staff-member`, mit Startpasswort

**Entscheidung:**

1. Die Edge Function `supabase/functions/create-staff-member` legt das Benutzerkonto per
   `auth.admin.createUser` an (`email_confirm: true`, Startpasswort) und danach die Zeile in
   `staff_members`. Scheitert die Zeile, löscht sie das Konto wieder (Rollback). Ob die Rolle
   existiert, prüft sie nicht vorher – das entscheidet der Fremdschlüssel (`23503` →
   `ungueltige_eingabe` mit Feld `role`).
2. Sie prüft den Aufrufer **selbst**: gültige Sitzung (`auth.getUser`) → sonst `nicht_angemeldet`
   (401), dann `is_admin()` mit dem Token des Aufrufers → sonst `keine_berechtigung` (403).
   `verify_jwt = false` in `config.toml`, weil die Gateway-Prüfung die neuen `sb_…`-Keys nicht als
   JWT versteht.
3. Antworten: `201 { id }` oder `{ error, fields? }` mit den Codes `nicht_angemeldet`,
   `keine_berechtigung`, `ungueltige_eingabe`, `email_vergeben`, `serverfehler`. Deutsch wie die Codes
   der Datenbank (E54).
4. Eingaberegeln und Antwortvertrag liegen in `supabase/functions/_shared/` und werden von Function,
   Frontend und Tests gemeinsam genutzt – reines TypeScript ohne eigene Importe.
5. Den **ersten Admin der Cloud** legt man einmalig über das Supabase-Dashboard an (Konto unter
   _Authentication_, dann Zeile in `staff_members`). Die Function selbst verlangt schon einen Admin.

**Begründung:** Ein Konto in `auth.users` anzulegen geht nur mit dem Service-Role-Key, und der gehört
nie in den Browser (E35). Eine SQL-Funktion, die direkt in `auth.users` schreibt, umginge Supabase
Auth (Passwort-Hashing, Bestätigung). Die Rechteprüfung in der Function ersetzt RLS nicht, sondern
ergänzt sie: Die Function schreibt mit dem Service-Role-Key, RLS greift dort nicht. Das Startpasswort
ist einfacher als eine Einladung (kein SMTP, keine Seite zum Passwort-Setzen, lokal sofort testbar).
Der Preis: Der Admin kennt das Passwort, bis die Person es ändert.

**Verworfen:** Einladung per E-Mail (`inviteUserByEmail`) – vorerst, siehe Folgeaufgaben. Ein
bestehendes Konto zur Mitarbeiter:in machen (Q4) – ein Admin könnte so fremde Konten übernehmen.
`verify_jwt = true` – lehnt mit den neuen Keys jeden Aufruf ab.

**Folgeaufgaben:** Passwortwechsel beim ersten Login erzwingen, „Passwort ändern“, Einladung per
E-Mail, Mitarbeitende bearbeiten und deaktivieren (E52: Deaktivieren statt Löschen).

---

## 5. Offene Punkte

| #   | Frage | hängt an |
| --- | ----- | -------- |

**Die Frontier ist leer** — alle Entscheidungen des Entscheidungsbaums sind getroffen (E1–E55).
E52–E54 (Mitarbeitende und Rollen) sind seit 2026-12-02 **umgesetzt** (Phase 11 im Umsetzungsplan).

Der zuvor offene Punkt ist erledigt: Die **Umsetzungsinterpretation in E28** (feine Sperrgründe nur
für `is_staff()`) wurde in der Grilling-Runde vom 2026-09-02 ausdrücklich bestätigt. Ebenfalls dort
entschieden: die Behandlung der bestehenden Cloud-Instanz (Wegwerf-Spike, Migrationshistorie beginnt
bei `hotels`, **kein** `db pull`) — mit Datenverlust-Potenzial und deshalb ausdrücklich freigegeben.
Der Zeitpunkt für RLS (früh, direkt nach Phase 2) und der Seed-Umfang (minimal) stehen im
Umsetzungsplan, weil sie Vorgehen sind und nicht Domäne.

Bewusst hinter dem Zaun (E15) und damit **kein** Teil dieses Schemas: Ausstattungsmerkmale,
Zahlungen, Stornobedingungen, Gutscheine, Mehrsprachigkeit, OTA-Anbindung,
Housekeeping-Abläufe. Alle additiv nachrüstbar.

Benannte Upgrade-Pfade, die aus Entscheidungen folgen: Tages-Inventar-Tabelle (E10), volles RBAC
(E13), `booking_guests` (E16), `bookings` + `booking_items` (E20/E27), Belegungspreise und weitere
Rate-Plans (E5), Belegung **je Position** statt je Vorgang (E45), Absicherung der Kundenstammdaten über
Kundenkonten (E51), Bestätigungsmail und damit der ursprüngliche Popup-Text (E46),
Fähigkeitsfunktionen statt `is_staff()` **bevor** eine dritte Rolle kommt (E53), `(select …)` in den
alten `is_staff()`-Policies und Rolle als JWT-Claim (E53).

---

## 6. Leitsätze, die sich durch alle Entscheidungen ziehen

Für den Call als Zusammenfassung auf einer Folie:

1. **Die Datenbank ist die letzte Verteidigungslinie.** Ohne Backend gilt: was der Client prüfen
   könnte, ist keine Regel — nur eine Bitte. (E6)
2. **Erweiterbar ≠ alle Achsen offen.** Erweiterbarkeit heißt "die spätere Änderung ist eine
   mechanische Migration", nicht "jede Möglichkeit ist heute schon eingebaut". (E2, E5)
3. **Eine Buchung ist ein Vertrag.** Ihre Fakten (Preis, Zeitraum, Kategorie) werden festgeschrieben,
   nicht neu berechnet. (E5)
4. **Fremde Systeme nicht in die Domäne verdrahten.** `auth.users` gehört Supabase. (E4)
5. **Modelliere die Domäne, nicht die einfachste Implementierung** — und benenne den Preis dafür
   sofort und laut. (E3 → Q10)
6. **Schema als Code, oder es existiert nicht überprüfbar.** (E7)
7. **Korrektheit by construction schlägt Korrektheit by Aufmerksamkeit.** Halb-offene Intervalle,
   Cent-Integers, Constraints statt Konventionen. (E8)

---

## 7. Änderungshistorie

| Datum      | Änderung                                                                                                                                                                                                                            |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-08-17 | Ausgangslage erhoben, Runde 1 (E1–E9) entschieden und begründet, Realtime-Rückfrage geklärt, Runde 2 aufgesetzt                                                                                                                     |
| 2026-08-17 | Runde 2 (E10–E16) entschieden und begründet, Runde 3 aufgesetzt                                                                                                                                                                     |
| 2026-08-17 | Runde 3 (E17–E23) entschieden und begründet, Runde 4 aufgesetzt                                                                                                                                                                     |
| 2026-08-17 | Runde 4 (E24–E27): Q24 revidiert die Empfehlung — Verfügbarkeit pro Tag statt Minimum. Runde 5 aufgesetzt                                                                                                                           |
| 2026-08-17 | Runde 5 (E28–E31) entschieden. Entscheidungsbaum vollständig, Frontier leer                                                                                                                                                         |
| 2026-08-17 | **Freigabe erteilt.** `schema.md` (ERD + Tabellen + Funktionen + RLS) und `umsetzungsplan.md` (Phasen 1–10) erstellt                                                                                                                |
| 2026-08-17 | Artifact-Seite und FigJam-Board veröffentlicht; FigJam nach Domänen eingefärbt (Stammdaten / Preise / Buchungsvorgang / Fremdsystem)                                                                                                |
| 2026-09-02 | Grilling-Runde zur **Umsetzung**: Runde 6 (E32–E36) entschieden und begründet; E28 bestätigt; Cloud-Instanz als Wegwerf-Spike freigegeben; `schema.md` um E32/E33 korrigiert; Umsetzungsplan um die Vorgehensentscheidungen ergänzt |
| 2026-09-02 | Phasen 1–7 umgesetzt und getestet (91 Tests). Runde 7 (E37–E41) aus der Umsetzung heraus entschieden; `schema.md` um Trigger, Teilindizes, `is_blocking_status` im Prädikat und die internen Funktionen nachgeführt                 |
| 2026-09-09 | Grilling-Runde 8 zur **Anbindung der Buchungsseite**: E42–E46 entschieden. E44 revidiert den Nachsatz von E41 (mehrere Kategorien je Vorgang). Fragen/Antworten und V8–V16 im Umsetzungsplan, Phasen 8/9 dort ausgearbeitet, Phase 7b und 9b ergänzt |
| 2026-09-26 | Runde 11: **E50/E51** — Sitzadresse und optionale Rechnungsadresse in `customer_addresses` (revidiert E42), Verweise an `bookings`, Unveränderlichkeit per Trigger (passt E43 an), `create_booking` mit Adressparametern, Stammdaten „neueste gewinnt“ |
| 2026-09-16 | Runde 9: **E47** — Frühstück als eigener Posten (`services`, `booking_extras`, `bookings.extras_amount_cents`/`grand_total_cents`, `p_with_breakfast`). Zusatzleistungen damit aus dem Scope-Zaun E15 heraus; `schema.md` um beide Tabellen und die RLS-Zeilen ergänzt |
| 2026-11-25 | Runde 12: **E52–E54** — Mitarbeitende (`staff_members`) und Rollen (`staff_roles`), `is_staff()`/`is_admin()`/`current_staff_member_id()` lesen die Tabelle, Admin-Invariante per Trigger. Nachträge in E13, E35, E38. Phase 11 und V18 im Umsetzungsplan, `GLOSSARY.md` neu, `schema.md` ergänzt. **Nur geplant, nicht umgesetzt** |
| 2026-12-02 | **Phase 11 umgesetzt:** Migration `20261202101000_staff_members.sql`, lokaler Seed-Admin (V18), `staff-members.spec.ts` (23 Fälle) und Staff-Fälle in `availability.spec.ts`. Nachträge in E38 (Staff-Zweig getestet) und E53 (`is_admin()` über `current_staff_member_id()`). `schema.md` ohne „geplant“ |
| 2026-12-16 | Runde 13: **E55** — Mitarbeitende anlegen über die Edge Function `create-staff-member` (Startpasswort, Rollback, `verify_jwt = false`, Rechteprüfung in der Function). **Phase 12 umgesetzt:** Function, Service, Dialog in der Mitarbeiterverwaltung, `create-staff-member.spec.ts` (13 Fälle) |
