-- Seed der lokalen Entwicklungsdatenbank (V4, Minimalseed).
--
-- Laeuft bei jedem `pnpm db:reset` nach allen Migrationen. Bewusst klein:
-- 1 Hotel, 3 Kategorien, 8 Zimmer, zwei Buchungen fuer den Kalender (siehe
-- Ende der Datei). Weitere Buchungen entstehen beim Durchklicken und beweisen
-- damit, dass create_booking laeuft. Tests legen ihre Fixtures selbst an (E34),
-- nicht der Seed.
--
-- Feste UUIDs, damit ein Reset reproduzierbar ist und Links auf Kategorien nach
-- jedem Reset weiter funktionieren.

-- ---------------------------------------------------------------------------
-- Local admin (V18, E52-E54) - LOCAL ONLY, never for cloud or production.
-- ---------------------------------------------------------------------------
--
-- Known credentials are a convenience locally and an open door anywhere else
-- (E35). seed.sql only runs on `db reset`; never `supabase db push --include-seed`.
-- Credentials: LOCAL_ADMIN_EMAIL / LOCAL_ADMIN_PASSWORD in .env.example.
insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
)
values (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-4000-8000-00000000a001',
    'authenticated',
    'authenticated',
    'admin@karawanken-hof.local',
    extensions.crypt('admin-lokal-1234', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now(),
    -- GoTrue cannot scan NULL into these columns: login fails without ''.
    '',
    '',
    '',
    ''
);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values (
    '00000000-0000-4000-8000-00000000a001',
    '00000000-0000-4000-8000-00000000a001',
    '00000000-0000-4000-8000-00000000a001',
    'email',
    jsonb_build_object('sub', '00000000-0000-4000-8000-00000000a001', 'email', 'admin@karawanken-hof.local', 'email_verified', true),
    now(),
    now(),
    now()
);

-- email is filled from auth.users by trigger (E52).
insert into public.staff_members (id, role, first_name, last_name, email)
values ('00000000-0000-4000-8000-00000000a001', 'admin', 'Lokale', 'Administration', '');

insert into public.hotels (id, name, address_line1, postal_code, city, country_code, email, phone, timezone, check_in_time, check_out_time, booking_horizon_days)
values (
    '00000000-0000-4000-8000-000000000001',
    'Karawanken Hof',
    'Karawankenweg 1',
    '9535',
    'Schiefling am Woerthersee',
    'AT',
    'willkommen@karawankenhof.example',
    '+43 4274 000000',
    'Europe/Vienna',
    '15:00',
    '11:00',
    -- 365 statt der Vorgabe 540: der Seed deckt 12 Monate Preise ab (Phase 3).
    -- Ein weiterer Horizont wuerde Monate erzeugen, die im Kalender als "nicht
    -- buchbar" erscheinen - korrekt laut E25, aber nicht von einem Bug zu
    -- unterscheiden. Horizont und Preisabdeckung muessen sich decken (V4).
    365
);

insert into public.room_types (id, hotel_id, name, slug, description, max_occupancy)
values
    (
        '00000000-0000-4000-8000-000000000101',
        '00000000-0000-4000-8000-000000000001',
        'Double Suite',
        'double-suite',
        'Grosszuegige Suite mit getrenntem Wohnbereich und Blick auf die Karawanken.',
        4
    ),
    (
        '00000000-0000-4000-8000-000000000102',
        '00000000-0000-4000-8000-000000000001',
        'Double Premium',
        'double-premium',
        'Doppelzimmer mit Balkon nach Sueden.',
        3
    ),
    (
        -- Bewusst ohne Bild: "Kategorie ohne Bild" ist ein Fall, den die Oberflaeche
        -- ohnehin aushalten muss - und es gibt nur zwei Zimmerbilder im Repo (V4).
        '00000000-0000-4000-8000-000000000103',
        '00000000-0000-4000-8000-000000000001',
        'Einzelzimmer Alpin',
        'einzelzimmer-alpin',
        'Kompaktes Einzelzimmer zur ruhigen Gartenseite.',
        1
    );

-- 8 Zimmer: 3 Suiten, 3 Premium, 2 Einzelzimmer.
insert into public.rooms (hotel_id, room_type_id, room_number)
values
    ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', '201'),
    ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', '202'),
    ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', '203'),
    ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000102', '101'),
    ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000102', '102'),
    ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000102', '103'),
    ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000103', '011'),
    ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000103', '012');

-- Die Bilddateien selbst landen ueber `node supabase/scripts/seed-storage.mjs` im
-- Bucket - eine Migration kann keine Binaerdateien hochladen. Die Zeilen hier
-- beschreiben nur, welches Bild zu welcher Kategorie gehoert.
insert into public.room_type_images (room_type_id, storage_path, alt_text, sort_order)
values
    (
        '00000000-0000-4000-8000-000000000101',
        'double-suite.jpg',
        'Wohnbereich der Double Suite mit Sofa und bodentiefem Fenster zum Bergpanorama',
        0
    ),
    (
        '00000000-0000-4000-8000-000000000102',
        'double-premium.jpg',
        'Doppelzimmer Premium mit Doppelbett und Balkontuer',
        0
    ),
    (
        '00000000-0000-4000-8000-000000000103',
        'einzel-alpin.jpg',
        'Geräumiges Einzelzimmer mit alpinem Ausblick',
        0
    );

-- Amenities for the homepage slider; the order fills the two-column grid row by row.
insert into public.room_type_features (room_type_id, code, label, sort_order)
values
    ('00000000-0000-4000-8000-000000000101', 'BED', 'King-size Bett', 10),
    ('00000000-0000-4000-8000-000000000101', 'AIR_CONDITIONING', 'Klimaanlage & TV', 20),
    ('00000000-0000-4000-8000-000000000101', 'BATHROOM', 'Badewanne, Föhn & eigenes WC', 30),
    ('00000000-0000-4000-8000-000000000101', 'GYM', 'Gym Zugang', 40),
    ('00000000-0000-4000-8000-000000000102', 'BED', 'Queen-size Bett', 10),
    ('00000000-0000-4000-8000-000000000102', 'AIR_CONDITIONING', 'Klimaanlage & TV', 20),
    ('00000000-0000-4000-8000-000000000102', 'BATHROOM', 'Dusche, Föhn & eigenes WC', 30),
    ('00000000-0000-4000-8000-000000000102', 'GYM', 'Gym Zugang', 40),
    ('00000000-0000-4000-8000-000000000103', 'BED', 'Komfort-Einzelbett', 10),
    ('00000000-0000-4000-8000-000000000103', 'AIR_CONDITIONING', 'Klimaanlage & TV', 20),
    ('00000000-0000-4000-8000-000000000103', 'BATHROOM', 'Dusche, Föhn & eigenes WC', 30),
    ('00000000-0000-4000-8000-000000000103', 'GYM', 'Gym Zugang', 40);

-- ---------------------------------------------------------------------------
-- Tarif und Saisonpreise (E5, V4)
-- ---------------------------------------------------------------------------

insert into public.rate_plans (id, hotel_id, code, name, description, is_default)
values (
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000000001',
    'STANDARD',
    'Standardtarif',
    'Flexibel stornierbar bis 14 Tage vor Anreise.',
    true
);

-- 13 Monatsblöcke ab dem aktuellen Monatsanfang — relativ zu current_date und nicht
-- mit festen Datumsangaben, damit ein Reset in sechs Monaten immer noch 12 Monate
-- abdeckt und der Kalender nicht in die Vergangenheit zeigt.
--
-- 13 statt 12: booking_horizon_days = 365 reicht vom heutigen Tag aus in den
-- 13. Monat hinein. Ein Block zu wenig wäre eine Preislücke am Horizontrand — also
-- genau der Fall, der laut E25 wie ein Bug aussieht, ohne einer zu sein.
insert into public.room_type_rates (room_type_id, rate_plan_id, valid_from, valid_to, amount_cents)
select
    basis.room_type_id,
    '00000000-0000-4000-8000-000000000201',
    monat::date,
    (monat + interval '1 month')::date,
    -- Saisonfaktor über den Kalendermonat. Ganzzahlige Cent, nie float (E8).
    round(
        basis.grundpreis_cents
        * case extract(month from monat)
            when 7 then 1.35   -- Juli
            when 8 then 1.35   -- August
            when 12 then 1.30  -- Weihnachten/Silvester
            when 2 then 1.20   -- Semesterferien / Ski
            when 5 then 1.10
            when 6 then 1.10
            when 9 then 1.10
            else 1.0
          end
    )::int
from generate_series(
        date_trunc('month', current_date),
        date_trunc('month', current_date) + interval '12 months',
        interval '1 month'
     ) as monat
cross join (
    values
        ('00000000-0000-4000-8000-000000000101'::uuid, 24000),  -- Double Suite
        ('00000000-0000-4000-8000-000000000102'::uuid, 16500),  -- Double Premium
        ('00000000-0000-4000-8000-000000000103'::uuid, 9500)    -- Einzelzimmer Alpin
) as basis (room_type_id, grundpreis_cents);

-- ---------------------------------------------------------------------------
-- Zusatzleistungen (E47)
-- ---------------------------------------------------------------------------
--
-- Das Fruehstueck ist die erste Zeile in `services` und damit der Beleg, dass der
-- Zusatz Daten sind und keine Schemaaenderung: Ein zweiter Zusatz (Zustellbett,
-- Kinderbett) ist ein weiteres INSERT, keine Migration.
insert into public.services (id, hotel_id, code, name, description, sort_order, charge_basis, amount_cents, child_amount_cents)
values (
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000001',
    'BREAKFAST',
    'Frühstück',
    'Reichhaltiges Buffet mit regionalen Produkten, täglich ab 7 Uhr.',
    10,
    -- Pro Person und Nacht: gefruehstueckt wird am Morgen nach jeder gebuchten Nacht.
    'per_person_night',
    1700,
    -- Kinder zur Haelfte. NULL waere "kein eigener Preis" und damit voller Preis -
    -- der Rabatt steht hier als Zahl, nicht als Regel im Quelltext.
    850
);

-- Zusatzleistungen je Vorgang (E49). Preise sind Platzhalter und per UPDATE
-- aenderbar - verbindlich ist, was create_booking beim Buchen einfriert (E21).
insert into public.services (id, hotel_id, code, name, description, sort_order, charge_basis, amount_cents)
values
    -- Hoechstens eines je Zimmer, nur mit Kind (E49). 0 ist hier eine Konfiguration:
    -- das Bett kostet nichts, muss aber bereitstehen.
    ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000001',
     'CHILD_BED', 'Kinderbett', 'Babybett mit Bettwäsche, höchstens eines je Zimmer.', 20, 'per_unit', 0),
    ('00000000-0000-4000-8000-000000000303', '00000000-0000-4000-8000-000000000001',
     'GARAGE', 'Tiefgarage', 'Ein Stellplatz in der hauseigenen Tiefgarage.', 30, 'per_night', 1500),
    ('00000000-0000-4000-8000-000000000304', '00000000-0000-4000-8000-000000000001',
     'PET', 'Haustier', 'Ein Hund oder eine Katze, inklusive Decke und Napf.', 40, 'per_stay', 1000),
    ('00000000-0000-4000-8000-000000000305', '00000000-0000-4000-8000-000000000001',
     'LATE_CHECKOUT', 'Late Check-out', 'Abreise bis 15 Uhr – nach Verfügbarkeit, wir bestätigen vor Ort.', 50, 'per_stay', 0),
    ('00000000-0000-4000-8000-000000000306', '00000000-0000-4000-8000-000000000001',
     'MASSAGE', 'Massage', 'Eine Ganzkörpermassage à 50 Minuten – den Termin vereinbaren wir vor Ort.', 60, 'per_stay', 7500);

-- ---------------------------------------------------------------------------
-- posts (E36) - Kurs-Spike, nicht Teil der Domaene
-- ---------------------------------------------------------------------------
--
-- Zwei Zeilen genuegen, damit /posts eine Liste und /posts/:id einen Treffer zeigt.
-- Feste IDs, damit ein Link aus dem Tutorial nach jedem Reset noch funktioniert.
insert into public.posts (id, title, description)
values
    ('00000000-0000-4000-8000-000000000901', 'Willkommen im Karawanken Hof', 'Der erste Beitrag aus dem Supabase-Tutorial.'),
    ('00000000-0000-4000-8000-000000000902', 'Frühling in den Alpen', 'Ein zweiter Beitrag, damit die Liste nicht nur aus einer Zeile besteht.');

-- ---------------------------------------------------------------------------
-- Buchungen fuer den Kalender
-- ---------------------------------------------------------------------------
--
-- Ohne Buchungen gibt es lokal keinen ausgebuchten Tag, und das Durchstreichen
-- im Kalender laesst sich nicht nachstellen. Relativ zu current_date, damit die
-- Naechte nach jedem Reset in der Zukunft liegen. Ueber create_booking statt per
-- INSERT, damit Naechte, Preise und Zimmerzuteilung genau wie beim Gast entstehen.
--
-- 1. Alle 8 Zimmer in den Naechten +14 und +15: fuer jede Belegung "nicht buchbar".
-- 2. Alle 3 Suiten in der Nacht +21: bleibt frei, weil die Gruppe in die anderen
--    Kategorien passt - eine volle Kategorie sperrt keinen Tag. Erst ab 12
--    Erwachsenen (mehr, als die Oberflaeche anbietet) passt sie nicht mehr.
select public.create_booking(
    p_check_in => current_date + 14,
    p_check_out => current_date + 16,
    p_positions => '[
        {"room_type_id": "00000000-0000-4000-8000-000000000101", "rooms": 3},
        {"room_type_id": "00000000-0000-4000-8000-000000000102", "rooms": 3},
        {"room_type_id": "00000000-0000-4000-8000-000000000103", "rooms": 2}
    ]'::jsonb,
    p_adults => 8,
    p_email => 'reisegruppe@example.com',
    p_first_name => 'Erika',
    p_last_name => 'Muster',
    p_street => 'Seestrasse',
    p_house_number => '1',
    p_postal_code => '9020',
    p_city => 'Klagenfurt',
    p_country_code => 'AT'
);

select public.create_booking(
    p_check_in => current_date + 21,
    p_check_out => current_date + 22,
    p_positions => '[{"room_type_id": "00000000-0000-4000-8000-000000000101", "rooms": 3}]'::jsonb,
    p_adults => 6,
    p_email => 'familie@example.com',
    p_first_name => 'Max',
    p_last_name => 'Muster',
    p_street => 'Bergweg',
    p_house_number => '2',
    p_postal_code => '9500',
    p_city => 'Villach',
    p_country_code => 'AT'
);
