import {
  notifications,
  pushDevices,
  tripNotificationPreferences,
} from "@viajeroshub/database";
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
  people,
  routeParams,
  signInAs,
  tripIds,
  setupTestWorld,
} from "@/test/api-helpers";

vi.mock("@/auth", () => import("@/test/mocks/auth"));
vi.mock("@/lib/database", () => import("@/test/mocks/database"));

const world = setupTestWorld();

const request = (method: string, body?: unknown) =>
  apiRequest("/api/x", { method, body });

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
    signInAs("member");
    expect((await addToken(request("POST", {}))).status).toBe(400);
    expect((await removeToken(request("DELETE", {}))).status).toBe(400);
  });

  it("registra para la sesión y otro usuario no puede borrarlo", async () => {
    signInAs("member");
    expect((await addToken(request("POST", device))).status).toBe(204);
    signInAs("outsider");
    await removeToken(request("DELETE", device));
    expect(await stored()).toMatchObject([{ userId: people.member.id }]);
    signInAs("member");
    await removeToken(request("DELETE", device));
    expect(await stored()).toEqual([]);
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
