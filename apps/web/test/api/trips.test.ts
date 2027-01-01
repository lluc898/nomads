import {
  findTripCards,
  messages,
  notifications,
  tripLinks,
  getTripDetail,
  joinTrip,
  TripUnavailableError,
  tripParticipants,
  trips,
} from "@viajeroshub/database";
import {
  apiErrorResponseSchema,
  tripCardPageSchema,
  tripJoinReviewResultSchema,
} from "@viajeroshub/shared";
import { eq, sql } from "@viajeroshub/database/testing";
import { describe, expect, it, vi } from "vitest";

import { POST as archive } from "@/app/api/trips/[slug]/archive/route";
import { POST as join } from "@/app/api/trips/[slug]/join/route";
import { POST as leave } from "@/app/api/trips/[slug]/leave/route";
import { PATCH as review } from "@/app/api/trips/[slug]/requests/[requestId]/route";
import { GET as detail } from "@/app/api/trips/[slug]/route";
import { GET as list, POST as create } from "@/app/api/trips/route";
import {
  apiRequest,
  bearerFor,
  pendingRequestId,
  people,
  routeParams,
  signInAs,
  tripIds,
  setupTestWorld,
} from "@/test/api-helpers";

vi.mock("@/auth", () => import("@/test/mocks/auth"));
vi.mock("@/lib/database", () => import("@/test/mocks/database"));
vi.mock("@/lib/notification-push", () => ({
  sendNotificationPushes: vi.fn(),
}));

const world = setupTestWorld();

const post = (headers?: Record<string, string>) =>
  apiRequest("/api/trips/x", { method: "POST", headers });
const slugOf = (visibility: "public" | "private") =>
  routeParams({ slug: tripIds[visibility].slug });

async function membership(visibility: "public" | "private", userId: string) {
  const rows = await world.database().select().from(tripParticipants);
  return rows.find(
    (row) => row.tripId === tripIds[visibility].id && row.userId === userId,
  )?.status;
}

async function tripStatus(visibility: "public" | "private") {
  const [trip] = await world
    .database()
    .select()
    .from(trips)
    .where(eq(trips.id, tripIds[visibility].id));
  return trip?.status;
}

const newTrip = {
  origin: "country:ES",
  destination: "country:IT",
  departureDate: "2099-06-01",
  returnDate: "2099-06-05",
  description: "Nuevo",
};
const createRequest = (body: unknown, headers?: Record<string, string>) =>
  apiRequest("/api/trips", { method: "POST", body, headers });

describe("findTripCards para Mis viajes", () => {
  it("incluye la solicitud pendiente sin ocupar plaza ni revelar el presupuesto privado", async () => {
    const database = world.database();
    await database
      .update(trips)
      .set({ maxParticipants: 4 })
      .where(eq(trips.id, tripIds.private.id));

    expect(
      await findTripCards(database, { userId: people.pending.id }),
    ).toEqual([
      expect.objectContaining({
        id: tripIds.private.id,
        viewerRole: "pending",
        availablePlaces: 2,
        priceFrom: null,
      }),
    ]);
  });

  it("incluye la antigua membresía solo si se piden viajes inactivos", async () => {
    const database = world.database();
    await database
      .update(trips)
      .set({ status: "archived", maxParticipants: 4 })
      .where(eq(trips.id, tripIds.private.id));
    await database
      .update(tripParticipants)
      .set({ status: "expired" })
      .where(eq(tripParticipants.id, pendingRequestId));

    const input = { userId: people.pending.id };
    expect(await findTripCards(database, input)).toEqual([]);
    expect(
      await findTripCards(database, { ...input, includeInactive: true }),
    ).toEqual([
      expect.objectContaining({
        id: tripIds.private.id,
        viewerRole: "member",
        availablePlaces: 1,
        priceFrom: 500,
      }),
    ]);
  });

  it("excluye las solicitudes rechazadas y los viajes abandonados", async () => {
    const database = world.database();
    await database.insert(tripParticipants).values([
      {
        tripId: tripIds.private.id,
        userId: people.outsider.id,
        status: "rejected",
      },
      {
        tripId: tripIds.public.id,
        userId: people.outsider.id,
        status: "left",
      },
    ]);

    expect(
      await findTripCards(database, {
        userId: people.outsider.id,
        includeInactive: true,
      }),
    ).toEqual([]);
  });
});

describe("GET /api/trips", () => {
  const mine = (headers?: Record<string, string>) =>
    list(apiRequest("/api/trips?mine=true", { headers }));

  it("lista los viajes publicados sin sesión", async () => {
    const response = await list(apiRequest("/api/trips"));
    expect(response.status).toBe(200);
    const page = tripCardPageSchema.parse(await response.json());
    expect(page.items.map(({ slug }) => slug).sort()).toEqual([
      "viaje-privado",
      "viaje-publico",
    ]);
    for (const card of page.items) {
      expect(card).not.toHaveProperty("viewerRole");
    }
  });

  const prices = async (response: Response) =>
    Object.fromEntries(
      (
        (await response.json()) as {
          items: { slug: string; priceFrom: number | null }[];
        }
      ).items.map((item) => [item.slug, item.priceFrom]),
    );

  it("oculta el presupuesto de los viajes privados sin sesión", async () => {
    expect(await prices(await list(apiRequest("/api/trips")))).toEqual({
      "viaje-privado": null,
      "viaje-publico": 500,
    });
  });

  it("exige sesión para mine=true", async () => {
    expect((await mine()).status).toBe(401);
  });

  it("mine=true no incluye viajes ajenos", async () => {
    signInAs("outsider");
    const page = tripCardPageSchema.parse(await (await mine()).json());
    expect(page.items).toEqual([]);
  });

  it.each(["owner", "member", "pending"] as const)(
    "mine=true devuelve las tarjetas de %s con sesión móvil",
    async (viewerRole) => {
      const response = await mine(
        await bearerFor(world.database(), viewerRole),
      );
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      const { items } = tripCardPageSchema.parse(await response.json());
      const expectedSlugs =
        viewerRole === "pending"
          ? ["viaje-privado"]
          : ["viaje-privado", "viaje-publico"];
      expect(items.map(({ slug }) => slug).sort()).toEqual(expectedSlugs);
      expect(items).toEqual(
        expectedSlugs.map(() =>
          expect.objectContaining({
            viewerRole,
            priceFrom: viewerRole === "pending" ? null : 500,
          }),
        ),
      );
    },
  );

  it("mine=true no permite filtrar por el presupuesto privado de una solicitud pendiente", async () => {
    signInAs("pending");
    const response = await list(
      apiRequest("/api/trips?mine=true&maxBudget=500"),
    );
    expect(response.status).toBe(200);
    const { items, total } = tripCardPageSchema.parse(await response.json());
    expect(items).toEqual([]);
    expect(total).toBe(0);
  });

  it.each([
    "origin=country%3Aus",
    "destination=airport%3A1.5",
    "departureDate=2099-02-29",
    "flexibleMonth=2099-13",
    "departureDate=2099-06-11&returnDate=2099-06-10",
    "origin=country%3AES&origin=country%3AIT",
  ])(
    "responde 400 con parámetros de búsqueda no válidos (%s)",
    async (query) => {
      const response = await list(apiRequest(`/api/trips?${query}`));
      expect(response.status).toBe(400);
      expect(apiErrorResponseSchema.parse(await response.json())).toMatchObject(
        {
          message: "Revisa los filtros.",
          code: "invalid_filters",
          errors: expect.any(Object),
        },
      );
    },
  );

  it("acepta los parámetros exactos que envía la búsqueda móvil", async () => {
    const response = await list(
      apiRequest(
        "/api/trips?origin=country%3AES&destination=anywhere&departureDate=2099-06-01&returnDate=2099-06-05",
      ),
    );
    expect(response.status).toBe(200);
  });
});

describe("GET /api/trips/[slug] disponibilidad por fecha", () => {
  it("calcula returnDateIsPast en la lectura inicial sin consulta duplicada", async () => {
    const database = world.database();
    const selectSpy = vi.spyOn(database, "select");
    try {
      const result = await getTripDetail(database, tripIds.public.slug);

      expect(result?.returnDateIsPast).toBe(false);
      // Viaje, imagen, creador, origen, destino, integrantes y enlaces.
      expect(selectSpy).toHaveBeenCalledTimes(7);
    } finally {
      selectSpy.mockRestore();
    }
  });

  it.each([
    ["fecha futura", "2099-06-05", false],
    ["fecha pasada", sql`(now() at time zone 'Europe/Madrid')::date - 1`, true],
  ])(
    "incluye returnDateIsPast para una %s",
    async (_label, returnDate, expected) => {
      await world
        .database()
        .update(trips)
        .set({ returnDate })
        .where(eq(trips.id, tripIds.public.id));

      const response = await detail(
        apiRequest("/api/trips/x"),
        slugOf("public"),
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        returnDateIsPast: expected,
      });
    },
  );
});

describe("uniones a viajes con fecha de vuelta pasada", () => {
  it("rechaza la unión con un error tipado y HTTP 409", async () => {
    await world
      .database()
      .update(trips)
      .set({ returnDate: sql`(now() at time zone 'Europe/Madrid')::date - 1` })
      .where(eq(trips.id, tripIds.public.id));
    signInAs("outsider");

    await expect(
      joinTrip(world.database(), tripIds.public.slug, people.outsider.id),
    ).rejects.toBeInstanceOf(TripUnavailableError);

    const response = await join(
      apiRequest("/api/trips/x", { method: "POST" }),
      slugOf("public"),
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "trip_unavailable" });
  });

  it("conserva el resultado duplicado de una solicitud pendiente", async () => {
    await world
      .database()
      .update(trips)
      .set({ returnDate: sql`(now() at time zone 'Europe/Madrid')::date - 1` })
      .where(eq(trips.id, tripIds.private.id));
    signInAs("pending");

    const response = await join(post(), slugOf("private"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "pending" });
  });
});

describe("POST /api/trips", () => {
  it("responde 400 a JSON malformado", async () => {
    signInAs("owner");
    const response = await create(
      new Request("http://localhost/api/trips", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{malformed",
      }),
    );
    expect(response.status).toBe(400);
  });

  it("responde 401 sin sesión y no crea nada", async () => {
    const response = await create(createRequest(newTrip));
    expect(response.status).toBe(401);
    expect(apiErrorResponseSchema.parse(await response.json()).code).toBe(
      "unauthorized",
    );
    expect(await world.database().select().from(trips)).toHaveLength(2);
  });

  it("responde 401 con un token móvil caducado", async () => {
    const headers = await bearerFor(world.database(), "owner", {
      expired: true,
    });
    expect((await create(createRequest(newTrip, headers))).status).toBe(401);
  });

  it("responde 403 si el perfil está incompleto", async () => {
    signInAs("newcomer");
    expect((await create(createRequest(newTrip))).status).toBe(403);
  });

  it("responde 400 con los errores de zod", async () => {
    signInAs("outsider");
    const response = await create(
      createRequest({ ...newTrip, returnDate: "2099-05-01" }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toHaveProperty("errors.returnDate");
  });

  it("crea el viaje a nombre de la sesión, ignorando creatorId", async () => {
    signInAs("outsider");
    const response = await create(
      createRequest({ ...newTrip, creatorId: people.owner.id }),
    );
    expect(response.status).toBe(201);
    const { id } = (await response.json()) as { id: string };
    const [trip] = await world
      .database()
      .select()
      .from(trips)
      .where(eq(trips.id, id));
    expect(trip?.creatorId).toBe(people.outsider.id);
  });

  it("limita a 10 viajes por usuario en 24 horas, antes de insertar, con Retry-After", async () => {
    signInAs("outsider");
    for (let index = 0; index < 10; index += 1) {
      expect((await create(createRequest(newTrip))).status).toBe(201);
    }
    const before = await world.database().select().from(trips);
    const response = await create(createRequest(newTrip));
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(await world.database().select().from(trips)).toHaveLength(
      before.length,
    );
  });
});

describe("GET /api/trips/[slug]", () => {
  const get = (
    visibility: "public" | "private",
    headers?: Record<string, string>,
  ) => detail(apiRequest("/api/trips/x", { headers }), slugOf(visibility));

  it("muestra un viaje público sin sesión", async () => {
    const response = await get("public");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      description: "Descripción public",
      pendingRequests: [],
      viewerMembershipStatus: "none",
      viewerJoinAvailableAt: null,
    });
  });

  it("oculta un viaje privado sin sesión", async () => {
    expect((await get("private")).status).toBe(404);
  });

  it.each(["outsider", "pending"] as const)(
    "no entrega contenido privado a %s",
    async (who) => {
      signInAs(who);
      expect(await (await get("private")).json()).toMatchObject({
        canViewPrivateContent: false,
        description: "",
        budget: null,
        links: [],
        participants: [],
        pendingRequests: [],
        viewerJoinAvailableAt: null,
      });
    },
  );

  it("da el contenido a un integrante, sin las solicitudes", async () => {
    const response = await get(
      "private",
      await bearerFor(world.database(), "member"),
    );
    const trip = await response.json();
    const [link] = await world
      .database()
      .select()
      .from(tripLinks)
      .where(eq(tripLinks.tripId, tripIds.private.id));
    expect(trip).toMatchObject({
      canViewPrivateContent: true,
      description: "Descripción private",
      pendingRequests: [],
      viewerMembershipStatus: "approved",
      viewerJoinAvailableAt: null,
    });
    expect(trip.links[0].href.startsWith(`/go/${link!.id}`)).toBe(true);
    expect(JSON.stringify(trip)).not.toContain("example.test/vuelo");
  });

  it("solo el creador ve las solicitudes pendientes", async () => {
    signInAs("owner");
    expect(await (await get("private")).json()).toMatchObject({
      viewerMembershipStatus: "owner",
      viewerJoinAvailableAt: null,
      pendingRequests: [{ id: pendingRequestId }],
    });
  });

  it.each([
    ["left", 60 * 60 * 1000],
    ["rejected", 7 * 24 * 60 * 60 * 1000],
  ] as const)(
    "devuelve el fin de la espera de %s en UTC mientras esté vigente",
    async (status, waitMs) => {
      const database = world.database();
      const respondedAt = new Date(Date.now() - 60_000);
      await database
        .update(tripParticipants)
        .set({ status, respondedAt })
        .where(eq(tripParticipants.id, pendingRequestId));

      const headers = await bearerFor(database, "pending");
      expect(await (await get("private", headers)).json()).toMatchObject({
        viewerMembershipStatus: status,
        viewerJoinAvailableAt: new Date(
          respondedAt.getTime() + waitMs,
        ).toISOString(),
        canViewPrivateContent: false,
      });

      await database
        .update(tripParticipants)
        .set({ respondedAt: new Date(respondedAt.getTime() - waitMs) })
        .where(eq(tripParticipants.id, pendingRequestId));
      expect(await (await get("private", headers)).json()).toMatchObject({
        viewerMembershipStatus: status,
        viewerJoinAvailableAt: null,
      });
    },
  );

  it.each([
    ["rejected", null],
    ["left", null],
    ["expired", new Date()],
  ] as const)(
    "devuelve null si la espera no se aplica al estado %s y la fecha dada",
    async (status, respondedAt) => {
      await world
        .database()
        .update(tripParticipants)
        .set({ status, respondedAt })
        .where(eq(tripParticipants.id, pendingRequestId));
      signInAs("pending");
      expect(await (await get("private")).json()).toMatchObject({
        viewerMembershipStatus: status,
        viewerJoinAvailableAt: null,
      });
    },
  );
});

describe("POST /api/trips/[slug]/join", () => {
  it("responde 401 sin sesión", async () => {
    expect((await join(post(), slugOf("public"))).status).toBe(401);
  });

  it("responde 403 si el perfil está incompleto", async () => {
    signInAs("newcomer");
    expect((await join(post(), slugOf("public"))).status).toBe(403);
    expect(await membership("public", people.newcomer.id)).toBeUndefined();
  });

  it.each([
    ["public", "approved"],
    ["private", "pending"],
  ] as const)(
    "en un viaje %s deja a la sesión como %s",
    async (kind, state) => {
      signInAs("outsider");
      const response = await join(post(), slugOf(kind));
      expect(await response.json()).toEqual({ status: state });
      expect(await membership(kind, people.outsider.id)).toBe(state);
    },
  );

  it("mantiene la solicitud pendiente duplicada sin crear otra notificación", async () => {
    signInAs("pending");
    const before = await world.database().select().from(notifications);
    const response = await join(post(), slugOf("private"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "pending" });
    expect(await world.database().select().from(notifications)).toHaveLength(
      before.length,
    );
  });

  it("rechaza con 429 el reingreso durante una hora sin crear mensajes ni notificaciones", async () => {
    signInAs("outsider");
    await world.database().insert(tripParticipants).values({
      tripId: tripIds.public.id,
      userId: people.outsider.id,
      status: "left",
      respondedAt: new Date(),
      respondedBy: people.outsider.id,
    });
    const beforeMessages = await world.database().select().from(messages);
    const beforeNotifications = await world
      .database()
      .select()
      .from(notifications);

    const response = await join(post(), slugOf("public"));

    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({
      message:
        "Has abandonado este viaje hace poco. Podrás volver a unirte dentro de una hora.",
      code: "join_limit",
    });
    expect(await world.database().select().from(messages)).toHaveLength(
      beforeMessages.length,
    );
    expect(await world.database().select().from(notifications)).toHaveLength(
      beforeNotifications.length,
    );
    expect(await membership("public", people.outsider.id)).toBe("left");
  });

  it("permite volver a unirse después de una hora", async () => {
    signInAs("outsider");
    await world
      .database()
      .insert(tripParticipants)
      .values({
        tripId: tripIds.public.id,
        userId: people.outsider.id,
        status: "left",
        requestedAt: new Date(Date.now() - 3_600_001),
        respondedAt: new Date(Date.now() - 3_600_001),
        respondedBy: people.outsider.id,
      });

    expect((await join(post(), slugOf("public"))).status).toBe(200);
    expect(await membership("public", people.outsider.id)).toBe("approved");
  });

  it("rechaza con 429 una solicitud privada durante siete días sin notificar", async () => {
    signInAs("outsider");
    await world.database().insert(tripParticipants).values({
      tripId: tripIds.private.id,
      userId: people.outsider.id,
      status: "rejected",
      respondedAt: new Date(),
      respondedBy: people.owner.id,
    });
    const beforeMessages = await world.database().select().from(messages);
    const beforeNotifications = await world
      .database()
      .select()
      .from(notifications);

    const response = await join(post(), slugOf("private"));

    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({
      message:
        "Tu solicitud para unirte se rechazó hace poco. Podrás volver a solicitarlo dentro de 7 días.",
      code: "join_limit",
    });
    expect(await world.database().select().from(messages)).toHaveLength(
      beforeMessages.length,
    );
    expect(await world.database().select().from(notifications)).toHaveLength(
      beforeNotifications.length,
    );
    expect(await membership("private", people.outsider.id)).toBe("rejected");
  });

  it("permite volver a solicitar después de siete días", async () => {
    signInAs("outsider");
    await world
      .database()
      .insert(tripParticipants)
      .values({
        tripId: tripIds.private.id,
        userId: people.outsider.id,
        status: "rejected",
        requestedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1_000 - 1),
        respondedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1_000 - 1),
        respondedBy: people.owner.id,
      });

    expect((await join(post(), slugOf("private"))).status).toBe(200);
    expect(await membership("private", people.outsider.id)).toBe("pending");
  });

  it("aplica el límite horario entre viajes", async () => {
    signInAs("outsider");
    for (let index = 0; index < 10; index += 1) {
      const [trip] = await world
        .database()
        .insert(trips)
        .values({
          creatorId: people.owner.id,
          title: `Viaje de cuota ${index}`,
          slug: `viaje-cuota-${index}`,
          visibility: "public",
          status: "published",
          description: "Viaje de prueba",
        })
        .returning({ id: trips.id });
      await world
        .database()
        .insert(tripParticipants)
        .values({
          tripId: trip!.id,
          userId: people.outsider.id,
          status: "left",
          respondedAt: new Date(Date.now() - 3_600_001),
        });
    }

    const response = await join(post(), slugOf("public"));
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({
      message:
        "Has alcanzado el límite de 10 solicitudes para unirte por hora. Inténtalo de nuevo más tarde.",
      code: "join_limit",
    });
    expect(await membership("public", people.outsider.id)).toBeUndefined();
  });

  it("no se une a un viaje completo ni a uno inexistente", async () => {
    signInAs("outsider");
    await world
      .database()
      .update(trips)
      .set({ maxParticipants: 2 })
      .where(eq(trips.id, tripIds.public.id));
    expect((await join(post(), slugOf("public"))).status).toBe(409);
    expect(
      (await join(post(), routeParams({ slug: "viaje-inexistente" }))).status,
    ).toBe(404);
    expect(await membership("public", people.outsider.id)).toBeUndefined();
  });

  it("responde 409 al creador", async () => {
    signInAs("owner");
    expect((await join(post(), slugOf("public"))).status).toBe(409);
  });
});

describe("POST /api/trips/[slug]/leave", () => {
  it("responde 401 sin sesión", async () => {
    expect((await leave(post(), slugOf("public"))).status).toBe(401);
    expect(await membership("public", people.member.id)).toBe("approved");
  });

  it("no cambia nada si la sesión no es integrante", async () => {
    signInAs("outsider");
    expect((await leave(post(), slugOf("public"))).status).toBe(409);
    expect(await membership("public", people.member.id)).toBe("approved");
  });

  it("saca solo a quien lo pide", async () => {
    signInAs("member");
    const response = await leave(post(), slugOf("public"));
    expect(await response.json()).toEqual({ status: "left" });
    expect(await membership("public", people.member.id)).toBe("left");
    expect(await membership("private", people.member.id)).toBe("approved");
  });

  it("quien abandona un viaje privado deja de ver su contenido", async () => {
    signInAs("member");
    await leave(post(), slugOf("private"));
    const response = await detail(
      apiRequest("/api/trips/x"),
      slugOf("private"),
    );
    expect(await response.json()).toMatchObject({
      canViewPrivateContent: false,
      links: [],
      participants: [],
    });
  });
});

describe("POST /api/trips/[slug]/archive", () => {
  it("responde 401 sin sesión", async () => {
    expect((await archive(post(), slugOf("public"))).status).toBe(401);
    expect(await tripStatus("public")).toBe("published");
  });

  it.each(["member", "outsider"] as const)("responde 403 a %s", async (who) => {
    signInAs(who);
    expect((await archive(post(), slugOf("public"))).status).toBe(403);
    expect(await tripStatus("public")).toBe("published");
  });

  it("el creador archiva solo ese viaje", async () => {
    signInAs("owner");
    const response = await archive(post(), slugOf("public"));
    expect(await response.json()).toEqual({ status: "archived" });
    expect(await tripStatus("public")).toBe("archived");
    expect(await tripStatus("private")).toBe("published");
  });
});

describe("PATCH /api/trips/[slug]/requests/[requestId]", () => {
  const patch = (body: unknown, visibility: "public" | "private" = "private") =>
    review(
      apiRequest("/api/trips/x/requests/y", { method: "PATCH", body }),
      routeParams({
        slug: tripIds[visibility].slug,
        requestId: pendingRequestId,
      }),
    );
  const state = () => membership("private", people.pending.id);

  it("responde 401 sin sesión", async () => {
    expect((await patch({ action: "accept" })).status).toBe(401);
    expect(await state()).toBe("pending");
  });

  it.each(["member", "pending", "outsider"] as const)(
    "responde 403 a %s",
    async (who) => {
      signInAs(who);
      expect((await patch({ action: "accept" })).status).toBe(403);
      expect(await state()).toBe("pending");
    },
  );

  it("responde 400 con una acción no válida", async () => {
    signInAs("owner");
    expect((await patch({ action: "borrar" })).status).toBe(400);
    expect(await state()).toBe("pending");
  });

  it("responde 404 para requestId no UUID antes de revisar la solicitud", async () => {
    signInAs("owner");
    const response = await review(
      apiRequest("/api/trips/x/requests/not-a-uuid", {
        method: "PATCH",
        body: { action: "accept" },
      }),
      routeParams({ slug: tripIds.private.slug, requestId: "not-a-uuid" }),
    );
    expect(response.status).toBe(404);
    expect(await state()).toBe("pending");
  });

  it("no acepta la solicitud a través de otro viaje", async () => {
    signInAs("owner");
    expect((await patch({ action: "accept" }, "public")).status).toBe(404);
    expect(await state()).toBe("pending");
  });

  it("responde 409 al aceptar una solicitud de un viaje pasado", async () => {
    await world
      .database()
      .update(trips)
      .set({ returnDate: sql`(now() at time zone 'Europe/Madrid')::date - 1` })
      .where(eq(trips.id, tripIds.private.id));
    signInAs("owner");

    const response = await patch({ action: "accept" });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "trip_unavailable" });
    expect(await state()).toBe("pending");
  });

  it.each([
    ["accept", "approved"],
    ["reject", "rejected"],
  ])("el creador puede %s", async (action, expected) => {
    signInAs("owner");
    const response = await patch({ action });
    expect(tripJoinReviewResultSchema.parse(await response.json())).toEqual({
      status: expected,
    });
    expect(await state()).toBe(expected);
  });
});
