import {
  countries,
  findTripCardPage,
  tripParticipants,
  trips,
} from "@viajeroshub/database";
import { eq, sql } from "@viajeroshub/database/testing";
import type { TripFilters } from "@viajeroshub/shared";
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as list } from "@/app/api/trips/route";
import {
  apiRequest,
  people,
  setupTestWorld,
  tripIds,
} from "@/test/api-helpers";

vi.mock("@/auth", () => import("@/test/mocks/auth"));
vi.mock("@/lib/database", () => import("@/test/mocks/database"));

const world = setupTestWorld();

// Del mundo base: viaje-publico y viaje-privado (500 €, sin límite, 2
// integrantes contando a quien lo creó).
beforeEach(async () => {
  const database = world.database();
  const add = async (
    slug: string,
    values: Partial<typeof trips.$inferInsert>,
    members: ("approved" | "expired" | "pending")[] = [],
  ) => {
    const id = randomUUID();
    await database.insert(trips).values({
      id,
      slug,
      creatorId: people.owner.id,
      title: slug,
      description: slug,
      originCountryCode: "ES",
      destinationCountryCode: "IT",
      departureDate: "2099-05-01",
      returnDate: "2099-05-08",
      status: "published",
      ...values,
    });
    const others = [people.member, people.pending, people.outsider];
    for (const [index, status] of members.entries()) {
      await database
        .insert(tripParticipants)
        .values({ tripId: id, userId: others[index]!.id, status });
    }
  };
  await add("lleno", { budget: "100.00", maxParticipants: 3 }, [
    "approved",
    "approved",
  ]);
  await add("amplio", { maxParticipants: 10 }, ["pending"]);
  await add(
    "expirado",
    { status: "archived", budget: "200.00", maxParticipants: 4 },
    ["expired", "expired"],
  );
  await add("borrador", { status: "draft", budget: "100.00" });
  await add("cerrado", { status: "closed", budget: "100.00" });
});

const all = ["amplio", "lleno", "viaje-privado", "viaje-publico"];

async function search(filters: TripFilters, userId?: string) {
  const page = await findTripCardPage(world.database(), {
    ...filters,
    userId,
    includeTotal: true,
  });
  const slugs = page.items.map((item) => item.slug).sort();
  expect(page.total).toBe(slugs.length);
  return slugs;
}

describe("filtros de findTripCardPage", () => {
  it("por defecto solo devuelve viajes activos", async () => {
    expect(await search({})).toEqual(all);
  });

  it("ignora fechas ISO reales inválidas si se llama sin pasar por la API", async () => {
    const invalidDate = await findTripCardPage(world.database(), {
      departureDate: "2099-02-29",
      returnDate: "2099-03-01",
    });
    const invalidMonth = await findTripCardPage(world.database(), {
      flexibleMonth: "2099-13",
    });
    expect(invalidDate.items.map((item) => item.slug).sort()).toEqual(all);
    expect(invalidMonth.items.map((item) => item.slug).sort()).toEqual(all);
  });

  it("incluye los expirados solo si se pide, nunca borradores ni cerrados", async () => {
    expect(await search({ includeExpired: true })).toEqual(
      [...all, "expirado"].sort(),
    );
  });

  it("oculta viajes de vuelta pasada por defecto, pero los incluye al pedir expirados", async () => {
    await world
      .database()
      .update(trips)
      .set({ returnDate: sql`(now() at time zone 'Europe/Madrid')::date - 1` })
      .where(eq(trips.id, tripIds.public.id));

    expect(await search({})).not.toContain("viaje-publico");
    expect(await search({ includeExpired: true })).toContain("viaje-publico");
  });

  it("mantiene visibles los viajes cuya vuelta es hoy en Madrid", async () => {
    await world
      .database()
      .update(trips)
      .set({ returnDate: sql`(now() at time zone 'Europe/Madrid')::date` })
      .where(eq(trips.id, tripIds.public.id));

    expect(await search({})).toContain("viaje-publico");
  });

  it("conserva los viajes pasados en consultas de mis viajes", async () => {
    await world
      .database()
      .update(trips)
      .set({ returnDate: sql`(now() at time zone 'Europe/Madrid')::date - 1` })
      .where(eq(trips.id, tripIds.public.id));

    expect(await search({}, people.member.id)).toContain("viaje-publico");
  });

  it.each<[TripFilters, string[]]>([
    [{ minBudget: 101 }, ["viaje-publico"]],
    [{ maxBudget: 100 }, ["lleno"]],
    [{ minBudget: 0 }, ["lleno", "viaje-publico"]],
    [{ minParticipants: 3 }, ["lleno"]],
    [{ maxParticipants: 1 }, ["amplio"]],
    [{ minCapacity: 4 }, ["amplio"]],
    [{ maxCapacity: 3 }, ["lleno"]],
    [{ unlimitedCapacity: true }, ["viaje-privado", "viaje-publico"]],
    [{ minAvailableSpots: 1 }, ["amplio", "viaje-privado", "viaje-publico"]],
    [{ minAvailableSpots: 10 }, ["viaje-privado", "viaje-publico"]],
    [{ minAvailableSpots: 0 }, all],
  ])("aplica %o", async (filters, expected) => {
    expect(await search(filters)).toEqual(expected);
  });

  it("cuenta a los integrantes que tenía un viaje expirado", async () => {
    expect(await search({ includeExpired: true, minParticipants: 3 })).toEqual([
      "expirado",
      "lleno",
    ]);
    const page = await findTripCardPage(world.database(), {
      includeExpired: true,
    });
    expect(
      page.items.find((item) => item.slug === "expirado")?.availablePlaces,
    ).toBe(1);
  });

  it("aplica filtros de integrantes y plazas al total según el estado del viaje", async () => {
    const id = randomUUID();
    await world.database().insert(trips).values({
      id,
      slug: "publicado-con-expired",
      creatorId: people.owner.id,
      title: "publicado-con-expired",
      description: "publicado-con-expired",
      originCountryCode: "ES",
      destinationCountryCode: "IT",
      departureDate: "2099-05-01",
      returnDate: "2099-05-08",
      status: "published",
      maxParticipants: 4,
    });
    await world
      .database()
      .insert(tripParticipants)
      .values([
        { tripId: id, userId: people.member.id, status: "expired" },
        { tripId: id, userId: people.pending.id, status: "expired" },
      ]);

    expect(await search({ includeExpired: true, minParticipants: 3 })).toEqual([
      "expirado",
      "lleno",
    ]);
    expect(await search({ includeExpired: true, maxParticipants: 1 })).toEqual([
      "amplio",
      "publicado-con-expired",
    ]);
    expect(
      await search({ includeExpired: true, minAvailableSpots: 3 }),
    ).toEqual([
      "amplio",
      "publicado-con-expired",
      "viaje-privado",
      "viaje-publico",
    ]);

    const page = await findTripCardPage(world.database(), {
      includeExpired: true,
      minAvailableSpots: 3,
      limit: 1,
      includeTotal: true,
    });
    expect(page.total).toBe(4);
    expect(page.items).toHaveLength(1);
    const cards = await findTripCardPage(world.database(), {
      includeExpired: true,
      minAvailableSpots: 3,
    });
    expect(
      cards.items.find((item) => item.slug === "publicado-con-expired")
        ?.availablePlaces,
    ).toBe(3);

    const destinationId = randomUUID();
    await world.database().insert(countries).values({
      code: "FR",
      name: "Francia",
      nameEs: "Francia",
      continentCode: "EU",
      searchText: "francia",
    });
    await world.database().insert(trips).values({
      id: destinationId,
      slug: "destino-selectivo",
      creatorId: people.owner.id,
      title: "destino-selectivo",
      description: "destino-selectivo",
      originCountryCode: "ES",
      destinationCountryCode: "FR",
      departureDate: "2099-05-01",
      returnDate: "2099-05-08",
      status: "published",
      maxParticipants: 5,
    });
    await world.database().insert(tripParticipants).values({
      tripId: destinationId,
      userId: people.member.id,
      status: "approved",
    });
    const destinationPage = await findTripCardPage(world.database(), {
      destination: "country:FR",
      minAvailableSpots: 3,
      includeTotal: true,
    });
    expect(destinationPage.total).toBe(1);
    expect(destinationPage.items[0]?.slug).toBe("destino-selectivo");
    expect(destinationPage.items[0]?.availablePlaces).toBe(3);
  });

  it("mantiene el total correcto al combinar solo origen y plazas mínimas", async () => {
    await world.database().insert(countries).values({
      code: "FR",
      name: "Francia",
      nameEs: "Francia",
      continentCode: "EU",
      searchText: "francia",
    });
    const addOriginTrip = async (slug: string, capacity: number) => {
      const id = randomUUID();
      await world.database().insert(trips).values({
        id,
        slug,
        creatorId: people.owner.id,
        title: slug,
        description: slug,
        originCountryCode: "FR",
        destinationCountryCode: "IT",
        departureDate: "2099-05-01",
        returnDate: "2099-05-08",
        status: "published",
        maxParticipants: capacity,
      });
      await world.database().insert(tripParticipants).values({
        tripId: id,
        userId: people.member.id,
        status: "approved",
      });
    };
    await addOriginTrip("origen-con-plazas", 5);
    await addOriginTrip("origen-sin-plazas", 3);

    const page = await findTripCardPage(world.database(), {
      origin: "country:FR",
      minAvailableSpots: 3,
      includeTotal: true,
    });
    expect(page.total).toBe(1);
    expect(page.items.map((item) => item.slug)).toEqual(["origen-con-plazas"]);
    expect(page.items[0]?.availablePlaces).toBe(3);
  });

  it("no permite deducir el presupuesto de un viaje privado", async () => {
    for (const filters of [
      { minBudget: 500 },
      { maxBudget: 500 },
      { minBudget: 500, maxBudget: 500 },
    ]) {
      expect(await search(filters)).not.toContain("viaje-privado");
    }
  });

  it("sí filtra el presupuesto privado entre los viajes propios", async () => {
    expect(await search({ minBudget: 500 }, people.member.id)).toEqual([
      "viaje-privado",
      "viaje-publico",
    ]);
  });

  it("mantiene los filtros y el total al paginar", async () => {
    const input = { unlimitedCapacity: true, limit: 1, includeTotal: true };
    const first = await findTripCardPage(world.database(), input);
    const second = await findTripCardPage(world.database(), {
      ...input,
      cursor: first.nextCursor!,
    });
    expect([first.total, second.total]).toEqual([2, 2]);
    expect(second.nextCursor).toBeNull();
    expect(
      [...first.items, ...second.items].map((item) => item.slug).sort(),
    ).toEqual(["viaje-privado", "viaje-publico"]);
  });
});

describe("GET /api/trips con filtros", () => {
  const get = (query: string) => list(apiRequest(`/api/trips?${query}`));

  it("aplica los filtros y devuelve el total", async () => {
    const response = await get(
      "maxBudget=150&includeExpired=false&minCapacity=",
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      total: 1,
      items: [{ slug: "lleno" }],
    });
  });

  it.each([
    "minBudget=-1",
    "maxBudget=mucho",
    "minParticipants=1.5",
    "minAvailableSpots=-2",
    "minCapacity=5&maxCapacity=4",
    "includeExpired=1",
    "departureDate=0000-01-01",
    "flexibleMonth=0000-01",
    "origin=airport%3A99999999999",
  ])("responde 400 con %s", async (query) => {
    const response = await get(query);
    expect(response.status).toBe(400);
    expect(await response.json()).toHaveProperty("errors");
  });

  it("no expone el presupuesto privado en la respuesta", async () => {
    await world
      .database()
      .update(trips)
      .set({ budget: "999.00" })
      .where(eq(trips.id, tripIds.private.id));
    const body = (await (await get("minBudget=900")).json()) as {
      total: number;
    };
    expect(body.total).toBe(0);
  });
});
