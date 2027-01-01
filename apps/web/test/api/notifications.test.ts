import {
  getPushDeliveries,
  mobileSessions,
  notifications,
  pushDevices,
  tripNotificationPreferences,
} from "@viajeroshub/database";
import { eq } from "@viajeroshub/database/testing";
import { apiErrorResponseSchema } from "@viajeroshub/shared";
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

import {
  DELETE as removeToken,
  POST as addToken,
} from "@/app/api/notifications/push-token/route";
import { GET as list, PATCH as markRead } from "@/app/api/notifications/route";
import {
  GET as getPreferences,
  PATCH as setPreferences,
} from "@/app/api/trips/[slug]/notification-preferences/route";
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

const world = setupTestWorld();

const request = (
  method: string,
  body?: unknown,
  headers?: Record<string, string>,
) => apiRequest("/api/x", { method, body, headers });

async function ownerNotification() {
  const id = randomUUID();
  await world.database().insert(notifications).values({
    id,
    userId: people.owner.id,
    tripId: tripIds.private.id,
    type: "join_request",
  });
  return id;
}
const isRead = async () =>
  Boolean((await world.database().select().from(notifications))[0]?.readAt);

describe("/api/notifications", () => {
  it("responde 401 sin sesión", async () => {
    expect((await list(request("GET"))).status).toBe(401);
    expect((await markRead(request("PATCH", { all: true }))).status).toBe(401);
  });

  it("no muestra ni marca avisos ajenos", async () => {
    const notificationId = await ownerNotification();
    signInAs("outsider");
    expect(await (await list(request("GET"))).json()).toEqual({
      notifications: [],
      unreadCount: 0,
    });
    await markRead(request("PATCH", { notificationId }));
    await markRead(request("PATCH", { all: true }));
    expect(await isRead()).toBe(false);
  });

  it("responde 400 a un cuerpo no válido", async () => {
    signInAs("owner");
    expect((await markRead(request("PATCH", { all: false }))).status).toBe(400);
  });

  it("su destinatario lo marca como leído", async () => {
    const notificationId = await ownerNotification();
    signInAs("owner");
    const response = await markRead(request("PATCH", { notificationId }));
    expect(response.status).toBe(204);
    expect(await isRead()).toBe(true);
  });
});

describe("/api/notifications/push-token", () => {
  const device = {
    token: "ExponentPushToken[test]",
    platform: "ios",
    locale: "es",
  };
  const stored = () => world.database().select().from(pushDevices);

  it("responde 401 sin sesión", async () => {
    expect((await addToken(request("POST", device))).status).toBe(401);
    expect((await removeToken(request("DELETE", device))).status).toBe(401);
  });

  it("responde 400 a un cuerpo no válido", async () => {
    const headers = await bearerFor(world.database(), "member");
    expect((await addToken(request("POST", {}, headers))).status).toBe(400);
    signInAs("member");
    expect((await removeToken(request("DELETE", {}))).status).toBe(400);
  });

  it("requiere Bearer móvil aunque exista una cookie web", async () => {
    signInAs("member");
    expect((await addToken(request("POST", device))).status).toBe(401);
    expect(await stored()).toEqual([]);
  });

  it("enlaza el token a la sesión Bearer y lo reasigna al rotar de sesión", async () => {
    const firstSession = await bearerFor(world.database(), "member");
    expect((await addToken(request("POST", device, firstSession))).status).toBe(
      204,
    );
    const [firstDevice] = await stored();
    expect(firstDevice?.mobileSessionId).toBeTruthy();

    const secondSession = await bearerFor(world.database(), "member");
    expect(
      (await addToken(request("POST", device, secondSession))).status,
    ).toBe(204);
    const [reassignedDevice] = await stored();
    expect(reassignedDevice?.mobileSessionId).toBeTruthy();
    expect(reassignedDevice?.mobileSessionId).not.toBe(
      firstDevice?.mobileSessionId,
    );

    signInAs("outsider");
    await removeToken(request("DELETE", device));
    expect(await stored()).toMatchObject([{ userId: people.member.id }]);
    signInAs("member");
    await removeToken(request("DELETE", device));
    expect(await stored()).toEqual([]);
  });

  it("solo entrega a sesión vigente y omite dispositivos legacy o caducados", async () => {
    const database = world.database();
    const notificationId = await ownerNotification();
    await bearerFor(database, "owner");
    await bearerFor(database, "owner", { expired: true });
    const sessions = await database
      .select()
      .from(mobileSessions)
      .where(eq(mobileSessions.userId, people.owner.id));
    const activeId = sessions.find(
      (session) => session.expiresAt > new Date(),
    )?.id;
    const expiredId = sessions.find(
      (session) => session.expiresAt <= new Date(),
    )?.id;
    expect(activeId).toBeTruthy();
    expect(expiredId).toBeTruthy();
    await database.insert(pushDevices).values([
      {
        userId: people.owner.id,
        mobileSessionId: activeId!,
        expoPushToken: "ExponentPushToken[active]",
        platform: "ios",
      },
      {
        userId: people.owner.id,
        mobileSessionId: expiredId!,
        expoPushToken: "ExponentPushToken[expired]",
        platform: "ios",
      },
      {
        userId: people.owner.id,
        mobileSessionId: null,
        expoPushToken: "ExponentPushToken[legacy]",
        platform: "ios",
      },
    ]);

    const deliveries = await getPushDeliveries(database, [notificationId]);
    expect(deliveries.map(({ token }) => token)).toEqual([
      "ExponentPushToken[active]",
    ]);
    expect(
      deliveries.map(({ notificationId: deliveredId }) => deliveredId),
    ).toEqual([notificationId]);
  });
});

describe("/api/trips/[slug]/notification-preferences", () => {
  const slug = () => routeParams({ slug: tripIds.private.slug });
  const stored = () =>
    world.database().select().from(tripNotificationPreferences);
  const patch = (body: unknown) =>
    setPreferences(request("PATCH", body), slug());

  it("responde 401 sin sesión", async () => {
    expect((await getPreferences(request("GET"), slug())).status).toBe(401);
    expect((await patch({ chatMuted: true })).status).toBe(401);
  });

  it.each(["outsider", "pending"] as const)(
    "responde 403 a %s",
    async (who) => {
      signInAs(who);
      expect((await getPreferences(request("GET"), slug())).status).toBe(403);
      expect((await patch({ chatMuted: true })).status).toBe(403);
      expect(await stored()).toEqual([]);
    },
  );

  it("uses the same forbidden response for missing trips and inaccessible trips", async () => {
    signInAs("outsider");
    const inaccessible = await getPreferences(request("GET"), slug());
    const missing = await getPreferences(
      request("GET"),
      routeParams({ slug: "no-such-trip" }),
    );

    expect(inaccessible.status).toBe(403);
    expect(missing.status).toBe(403);
    expect(apiErrorResponseSchema.parse(await inaccessible.json())).toEqual({
      code: "unauthorized",
      message: "No autorizado.",
    });
    expect(apiErrorResponseSchema.parse(await missing.json())).toEqual({
      code: "unauthorized",
      message: "No autorizado.",
    });
  });

  it("responde 400 a un cuerpo no válido", async () => {
    signInAs("member");
    expect((await patch({ chatMuted: "sí" })).status).toBe(400);
  });

  it("un integrante cambia solo su preferencia", async () => {
    signInAs("member");
    expect(await (await patch({ chatMuted: true })).json()).toEqual({
      chatMuted: true,
    });
    expect(await stored()).toMatchObject([
      { userId: people.member.id, chatMuted: true },
    ]);
  });
});
