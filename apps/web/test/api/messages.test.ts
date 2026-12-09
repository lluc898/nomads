import {
  messages,
  conversations,
  notifications,
  tripParticipants,
  trips,
} from "@viajeroshub/database";
import { eq, sql } from "@viajeroshub/database/testing";
import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";

import { POST as leave } from "@/app/api/trips/[slug]/leave/route";
import { GET as stream } from "@/app/api/trips/[slug]/messages/stream/route";
import {
  GET as read,
  POST as send,
} from "@/app/api/trips/[slug]/messages/route";
import { POST as join } from "@/app/api/trips/[slug]/join/route";
import { GET as inbox } from "@/app/api/messages/route";
import {
  apiRequest,
  bearerFor,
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

const slug = () => routeParams({ slug: tripIds.private.slug });
const get = (headers?: Record<string, string>) =>
  read(apiRequest("/api/trips/x/messages", { headers }), slug());
const write = (body: unknown) =>
  send(apiRequest("/api/trips/x/messages", { method: "POST", body }), slug());
const storedMessages = () => world.database().select().from(messages);

describe("GET /api/messages", () => {
  const list = (headers?: Record<string, string>) =>
    inbox(apiRequest("/api/messages", { headers }));

  it("responde 401 sin sesión", async () => {
    expect((await list()).status).toBe(401);
  });

  it.each(["outsider", "pending"] as const)(
    "no muestra conversaciones ajenas a %s",
    async (who) => {
      signInAs(who);
      expect(await (await list()).json()).toEqual([]);
    },
  );

  it("lista las conversaciones propias con sesión móvil", async () => {
    const response = await list(await bearerFor(world.database(), "member"));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { tripSlug: string }[];
    expect(body.map((item) => item.tripSlug).sort()).toEqual([
      "viaje-privado",
      "viaje-publico",
    ]);
  });
});

describe("GET /api/trips/[slug]/messages", () => {
  it("responde 401 sin sesión o con token caducado", async () => {
    expect((await get()).status).toBe(401);
    const headers = await bearerFor(world.database(), "member", {
      expired: true,
    });
    expect((await get(headers)).status).toBe(401);
  });

  it.each(["outsider", "pending"] as const)(
    "responde 403 a %s sin filtrar mensajes",
    async (who) => {
      signInAs(who);
      const response = await get();
      expect(response.status).toBe(403);
      expect(await response.text()).not.toContain("Hola private");
    },
  );

  it("un integrante lee y solo marca sus avisos como leídos", async () => {
    await world
      .database()
      .insert(notifications)
      .values(
        [people.member.id, people.owner.id].map((userId) => ({
          userId,
          tripId: tripIds.private.id,
          type: "chat_message" as const,
        })),
      );
    signInAs("member");
    const response = await get();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      messages: [{ content: "Hola private", isOwn: false }],
    });
    const rows = await world.database().select().from(notifications);
    expect(rows.filter((row) => row.readAt).map((row) => row.userId)).toEqual([
      people.member.id,
    ]);
  });
});

describe("POST /api/trips/[slug]/messages", () => {
  it("responde 401 sin sesión y no guarda nada", async () => {
    expect((await write({ content: "Intruso" })).status).toBe(401);
    expect(await storedMessages()).toHaveLength(2);
  });

  it.each(["outsider", "pending"] as const)(
    "responde 403 a %s",
    async (who) => {
      signInAs(who);
      expect((await write({ content: "Intruso" })).status).toBe(403);
      expect(await storedMessages()).toHaveLength(2);
    },
  );

  it("responde 400 con los errores de zod", async () => {
    signInAs("member");
    const response = await write({ content: "   " });
    expect(response.status).toBe(400);
    expect(await response.json()).toHaveProperty("errors.fieldErrors.content");
  });

  it("guarda el mensaje a nombre de la sesión", async () => {
    signInAs("member");
    const response = await write({
      content: "Voy",
      senderId: people.owner.id,
    });
    expect(response.status).toBe(201);
    const [row] = await world
      .database()
      .select()
      .from(messages)
      .where(eq(messages.content, "Voy"));
    expect(row?.senderId).toBe(people.member.id);
  });

  it("rechaza mensajes nuevos en viajes pasados y permite los avisos del sistema", async () => {
    await world
      .database()
      .update(trips)
      .set({ returnDate: sql`(now() at time zone 'Europe/Madrid')::date - 1` })
      .where(eq(trips.id, tripIds.private.id));
    signInAs("member");

    const response = await write({ content: "¿Sigue en pie?" });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "trip_unavailable" });
    expect(await storedMessages()).toHaveLength(2);

    const leaveResponse = await leave(
      apiRequest("/api/trips/x/leave", { method: "POST" }),
      slug(),
    );
    expect(leaveResponse.status).toBe(200);
    expect(await storedMessages()).toHaveLength(3);
  });
});

describe("GET /api/trips/[slug]/messages/stream", () => {
  const open = () => stream(apiRequest("/api/trips/x/messages/stream"), slug());

  it("responde 401 sin sesión", async () => {
    expect((await open()).status).toBe(401);
  });

  it("responde 403 a quien no es integrante", async () => {
    signInAs("outsider");
    expect((await open()).status).toBe(403);
  });
});

describe("chat tras abandonar el viaje", () => {
  async function memberLeaves() {
    signInAs("member");
    await leave(apiRequest("/api/trips/x/leave", { method: "POST" }), slug());
  }
  async function ownerWrites(content: string) {
    signInAs("owner");
    expect((await write({ content })).status).toBe(201);
    signInAs("member");
  }
  const contents = async () =>
    ((await (await get()).json()) as { messages: { content: string }[] })
      .messages;

  it("conserva el historial hasta su salida pero no puede escribir", async () => {
    await memberLeaves();
    expect(await contents()).toMatchObject([
      { content: "Hola private" },
      { content: "Nombre member_user", systemAction: "left" },
    ]);
    const response = await write({ content: "Sigo aquí" });
    expect(response.status).toBe(403);
    expect(await response.text()).toContain(
      "está disponible solo para consulta",
    );
  });

  it("no recibe los mensajes posteriores a su salida", async () => {
    await memberLeaves();
    await ownerWrites("Después de la salida");
    expect(await (await get()).text()).not.toContain("Después de la salida");
  });

  it("la bandeja muestra como último mensaje el de su salida", async () => {
    await memberLeaves();
    await ownerWrites("Después de la salida");
    const response = await inbox(apiRequest("/api/messages"));
    const body = (await response.json()) as { tripSlug: string }[];
    expect(
      body.find((item) => item.tripSlug === tripIds.private.slug),
    ).toMatchObject({
      lastMessage: "Nombre member_user",
      lastMessageKind: "system",
      lastSystemAction: "left",
      unreadCount: 0,
    });
  });

  it("no genera avisos de chat para quien salió", async () => {
    await memberLeaves();
    await ownerWrites("Después de la salida");
    const rows = await world.database().select().from(notifications);
    expect(rows.filter((row) => row.userId === people.member.id)).toEqual([]);
  });

  it("convierte solo los sufijos históricos de sistema definidos por la migración", async () => {
    const database = world.database();
    const [conversation] = await database
      .select()
      .from(conversations)
      .where(eq(conversations.tripId, tripIds.private.id));
    await database.insert(messages).values([
      {
        conversationId: conversation!.id,
        senderId: people.member.id,
        kind: "system",
        content: "Ana se ha unido al grupo",
      },
      {
        conversationId: conversation!.id,
        senderId: people.member.id,
        kind: "system",
        content: "Pau ha abandonado el grupo",
      },
      {
        conversationId: conversation!.id,
        senderId: people.member.id,
        kind: "system",
        content: "Texto desconocido",
      },
      {
        conversationId: conversation!.id,
        senderId: people.member.id,
        kind: "message",
        content: "Ana se ha unido al grupo",
      },
    ]);
    const migration = await readFile(
      new URL(
        "../../../../packages/database/drizzle/0017_bent_spencer_smythe.sql",
        import.meta.url,
      ),
      "utf8",
    );
    for (const statement of migration
      .split("--> statement-breakpoint")
      .slice(1)) {
      await database.execute(sql.raw(statement));
    }
    const converted = await database
      .select({
        content: messages.content,
        kind: messages.kind,
        systemAction: messages.systemAction,
      })
      .from(messages);
    expect(converted).toEqual(
      expect.arrayContaining([
        { content: "Ana", kind: "system", systemAction: "joined" },
        { content: "Pau", kind: "system", systemAction: "left" },
        { content: "Texto desconocido", kind: "system", systemAction: null },
        {
          content: "Ana se ha unido al grupo",
          kind: "message",
          systemAction: null,
        },
      ]),
    );
  });

  it.each([
    ["sigue dentro", false, true],
    ["abandonó", true, false],
  ])(
    "el stream avisa de mensajes nuevos a quien %s",
    async (_case, leaves, notified) => {
      if (leaves) await memberLeaves();
      signInAs("member");
      const response = await stream(
        apiRequest("/api/trips/x/messages/stream"),
        slug(),
      );
      expect(response.status).toBe(200);
      const reader = response.body!.getReader();
      let received = "";
      const reading = (async () => {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) return;
          received += new TextDecoder().decode(value);
        }
      })();
      await pause();
      await ownerWrites("Nuevo");
      await pause();
      await reader.cancel();
      await reading;
      expect(received).toContain("event: ready");
      expect(received.includes("event: messages")).toBe(notified);
    },
  );

  it("recupera todo el chat si vuelve a unirse", async () => {
    const publicTrip = routeParams({ slug: tripIds.public.slug });
    const post = () => apiRequest("/api/trips/x", { method: "POST" });
    signInAs("member");
    await leave(post(), publicTrip);
    await world
      .database()
      .update(tripParticipants)
      .set({ respondedAt: new Date(Date.now() - 3_600_001) })
      .where(eq(tripParticipants.tripId, tripIds.public.id));
    signInAs("owner");
    await send(
      apiRequest("/api/x", {
        method: "POST",
        body: { content: "Mientras no estaba" },
      }),
      publicTrip,
    );
    signInAs("member");
    await join(post(), publicTrip);
    const response = await read(apiRequest("/api/x"), publicTrip);
    expect(await response.text()).toContain("Mientras no estaba");
  });
});

function pause() {
  return new Promise((resolve) => setTimeout(resolve, 100));
}
