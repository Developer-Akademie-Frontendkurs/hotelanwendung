import { serviceClient } from './clients';

/**
 * Fixtures legen die Tests selbst an (E34) — nicht der Seed.
 *
 * Der Seed ist minimal (V4) und soll es bleiben: Ein Seed, der alle Testfaelle
 * enthaelt, wird mit jedem neuen Test groesser, und irgendwann testen die Tests
 * gegen Daten, die niemand mehr versteht. Jeder Test baut seine Welt selbst und
 * raeumt sie wieder ab.
 *
 * Jede Fixture bekommt ein eigenes Hotel. Das ist grosszuegig, aber es macht Tests
 * voneinander unabhaengig — und Kapazitaetsrechnungen (ab Phase 5) sind nur dann
 * aussagekraeftig, wenn kein fremdes Zimmer mitzaehlt.
 */

export type Fixture = {
    hotelId: string;
    roomTypeId: string;
    roomIds: string[];
    /** Nur gesetzt, wenn `withRatePlan` angefordert wurde. */
    ratePlanId?: string;
    /** Nur gesetzt, wenn `withCustomer` angefordert wurde. */
    customerId?: string;
    customerEmail?: string;
    /** Sitzadresse des Kunden – Pflicht an jeder neuen Buchung (E51). Gesetzt mit `withCustomer`. */
    residenceAddressId?: string;
    cleanup: () => Promise<void>;
};

/** Datum als ISO-Tag, `offsetDays` Tage nach heute (UTC — wie der Datenbankcontainer). */
export function isoDay(offsetDays: number): string {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + offsetDays);
    return date.toISOString().slice(0, 10);
}

let counter = 0;

function uniqueSuffix(): string {
    counter += 1;
    return `${String(counter).padStart(3, '0')}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Legt Hotel + eine Kategorie + `roomCount` Zimmer an. */
export async function createFixture(options: { roomCount?: number; maxOccupancy?: number; withRatePlan?: boolean; withCustomer?: boolean } = {}): Promise<Fixture> {
    const roomCount = options.roomCount ?? 1;
    const suffix = uniqueSuffix();

    const { data: hotel, error: hotelError } = await serviceClient
        .from('hotels')
        .insert({
            name: `Testhotel ${suffix}`,
            check_in_time: '15:00',
            check_out_time: '11:00',
            booking_horizon_days: 365,
        })
        .select('id')
        .single();
    if (hotelError) throw new Error(`Fixture: hotels — ${hotelError.message}`);
    const hotelId = hotel.id as string;

    const { data: roomType, error: roomTypeError } = await serviceClient
        .from('room_types')
        .insert({
            hotel_id: hotelId,
            name: `Testkategorie ${suffix}`,
            slug: `testkategorie-${suffix}`,
            max_occupancy: options.maxOccupancy ?? 2,
        })
        .select('id')
        .single();
    if (roomTypeError) throw new Error(`Fixture: room_types — ${roomTypeError.message}`);
    const roomTypeId = roomType.id as string;

    const roomIds: string[] = [];
    if (roomCount > 0) {
        const rows = Array.from({ length: roomCount }, (_, index) => ({
            hotel_id: hotelId,
            room_type_id: roomTypeId,
            room_number: `T${suffix}-${String(index + 1)}`,
        }));
        const { data: rooms, error: roomsError } = await serviceClient.from('rooms').insert(rows).select('id');
        if (roomsError) throw new Error(`Fixture: rooms — ${roomsError.message}`);
        roomIds.push(...(rooms as { id: string }[]).map((room) => room.id));
    }

    let ratePlanId: string | undefined;
    if (options.withRatePlan) {
        const { data: ratePlan, error: ratePlanError } = await serviceClient
            .from('rate_plans')
            .insert({ hotel_id: hotelId, code: 'STANDARD', name: 'Standardtarif', is_default: true })
            .select('id')
            .single();
        if (ratePlanError) throw new Error(`Fixture: rate_plans — ${ratePlanError.message}`);
        ratePlanId = ratePlan.id as string;
    }

    let customerId: string | undefined;
    let customerEmail: string | undefined;
    let residenceAddressId: string | undefined;
    if (options.withCustomer) {
        // Absichtlich mit Grossbuchstaben: So belegt jeder Test, der diese Fixture
        // benutzt, beilaeufig mit, dass email_normalized greift (E32).
        customerEmail = `Gast.${suffix}@Beispiel.TEST`;
        const { data: customer, error: customerError } = await serviceClient
            .from('customers')
            .insert({ email: customerEmail, first_name: 'Test', last_name: `Gast ${suffix}` })
            .select('id')
            .single();
        if (customerError) throw new Error(`Fixture: customers — ${customerError.message}`);
        customerId = customer.id as string;

        const { data: address, error: addressError } = await serviceClient
            .from('customer_addresses')
            .insert({ customer_id: customerId, kind: 'residence', street: 'Teststraße', house_number: '1', postal_code: '9500', city: 'Villach', country_code: 'AT' })
            .select('id')
            .single();
        if (addressError) throw new Error(`Fixture: customer_addresses — ${addressError.message}`);
        residenceAddressId = address.id as string;
    }

    // Abbau in umgekehrter Reihenfolge: ON DELETE RESTRICT (E22) laesst nichts
    // anderes zu — und genau das ist der Sinn der Entscheidung.
    const cleanup = async (): Promise<void> => {
        await serviceClient
            .from('room_blocks')
            .delete()
            .in('room_id', roomIds.length > 0 ? roomIds : ['00000000-0000-0000-0000-000000000000']);
        if (customerId !== undefined) {
            const { data: ownBookings } = await serviceClient.from('bookings').select('id').eq('customer_id', customerId);
            const bookingIds = (ownBookings ?? []).map((row) => row.id as string);
            if (bookingIds.length > 0) {
                await serviceClient.from('booking_nights').delete().in('booking_id', bookingIds);
                await serviceClient.from('bookings').delete().in('id', bookingIds);
            }
        }
        await serviceClient.from('room_type_rates').delete().eq('room_type_id', roomTypeId);
        await serviceClient.from('rooms').delete().eq('room_type_id', roomTypeId);
        await serviceClient.from('room_type_images').delete().eq('room_type_id', roomTypeId);
        await serviceClient.from('room_types').delete().eq('id', roomTypeId);
        if (ratePlanId !== undefined) {
            await serviceClient.from('rate_plans').delete().eq('id', ratePlanId);
        }
        if (customerId !== undefined) {
            await serviceClient.from('customer_addresses').delete().eq('customer_id', customerId);
            await serviceClient.from('customers').delete().eq('id', customerId);
        }
        await serviceClient.from('hotels').delete().eq('id', hotelId);
    };

    const fixture: Fixture = { hotelId, roomTypeId, roomIds, cleanup };
    if (ratePlanId !== undefined) fixture.ratePlanId = ratePlanId;
    if (customerId !== undefined) fixture.customerId = customerId;
    if (customerEmail !== undefined) fixture.customerEmail = customerEmail;
    if (residenceAddressId !== undefined) fixture.residenceAddressId = residenceAddressId;
    return fixture;
}

export type AuthUser = {
    id: string;
    email: string;
    password: string;
    cleanup: () => Promise<void>;
};

/** Auth account without a staff row — a signed-in guest from the database's point of view. */
export async function createAuthUser(): Promise<AuthUser> {
    const email = `user-${uniqueSuffix()}@test.karawanken-hof.local`;
    const password = `test-${crypto.randomUUID()}`;
    // admin.createUser does not count towards the sign-in rate limit.
    const { data, error } = await serviceClient.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw new Error(`Fixture: auth.users — ${error.message}`);
    const id = data.user.id;

    // Throws instead of failing silently: a leftover test admin breaks "exactly one admin".
    const cleanup = async (): Promise<void> => {
        const { error: deleteError } = await serviceClient.auth.admin.deleteUser(id);
        if (deleteError) throw new Error(`Aufräumen: auth.users ${email} — ${deleteError.message}`);
    };
    return { id, email, password, cleanup };
}

export type StaffRoleCode = 'admin' | 'staff';

export type StaffMember = AuthUser & { role: StaffRoleCode };

/** Auth account plus a row in staff_members, created via serviceClient. */
export async function createStaffMember(role: StaffRoleCode, options: { isActive?: boolean } = {}): Promise<StaffMember> {
    const user = await createAuthUser();
    const { error } = await serviceClient
        .from('staff_members')
        .insert({ id: user.id, role, first_name: 'Test', last_name: `Personal ${role}`, email: '', is_active: options.isActive ?? true });
    if (error) {
        await user.cleanup();
        throw new Error(`Fixture: staff_members — ${error.message}`);
    }

    // Demote first: deleting an active admin is refused if it is the last one (E54).
    // The cascade from auth.users then removes the staff row.
    const cleanup = async (): Promise<void> => {
        const { error: demoteError } = await serviceClient.from('staff_members').update({ role: 'staff' }).eq('id', user.id);
        if (demoteError) throw new Error(`Aufräumen: staff_members ${user.email} — ${demoteError.message}`);
        await user.cleanup();
    };
    return { ...user, role, cleanup };
}
