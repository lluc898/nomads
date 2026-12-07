import {
  messages,
  notifications,
  tripParticipants,
} from "@viajeroshub/database";
import { eq } from "@viajeroshub/database/testing";
import { describe, expect, it, vi } from "vitest";

import { POST as archive } from "@/app/api/trips/[slug]/archive/route";
import { POST as join } from "@/app/api/trips/[slug]/join/route";
import { GET as read } from "@/app/api/trips/[slug]/messages/route";
import { PATCH as review } from "@/app/api/trips/[slug]/requests/[requestId]/route";
import { GET as detail } from "@/app/api/trips/[slug]/route";
import {
  apiRequest,
  pendingRequestId,
  people,
  routeParams,
  setupTestWorld,
  signInAs,
  tripIds,
  type Person,
} from "@/test/api-helpers";

vi.mock("@/auth", () => import("@/test/mocks/auth"));
vi.mock("@/lib/database", () => import("@/test/mocks/database"));
vi.mock("@/lib/notification-push", () => ({
  sendNotificationPushes: vi.fn(),
}));

const world = setupTestWorld();

const trip = () => routeParams({ slug: tripIds.private.slug });
const post = () => apiRequest("/api/trips/x", { method: "POST" });

async function ownerArchives() {
  signInAs("owner");
  expect((await archive(post(), trip())).status).toBe(200);
}

async function accessOf(who: Person) {
  signInAs(who);
  const view = await (await detail(apiRequest("/api/trips/x"), trip())).json();
  const chat = await read(apiRequest("/api/trips/x/messages"), trip());
  return {
    membership: view.viewerMembershipStatus,
    canViewPrivateContent: view.canViewPrivateContent,
    links: view.links.length,
    chat: chat.status,
  };
}

async function statusOf(who: Person) {
  const rows = await world
    .database()
    .select()
    .from(tripParticipants)
    .where(eq(tripParticipants.userId, people[who].id));
  return rows.find((row) => row.tripId === tripIds.private.id)?.status;
}

const denied = {
  membership: "rejected",
  canViewPrivateContent: false,
  links: 0,
  chat: 403,
};
const kept = {
  membership: "expired",
  canViewPrivateContent: true,
  links: 1,
  chat: 200,
};

describe("acceso tras finalizar un viaje privado", () => {
  it("una solicitud pendiente queda rechazada y sin acceso", async () => {
    await ownerArchives();
    expect(await statusOf("pending")).toBe("rejected");
    expect(await accessOf("pending")).toEqual(denied);
  });

  it("un integrante conserva el acceso", async () => {
    await ownerArchives();
    expect(await accessOf("member")).toEqual(kept);
  });
});

describe("migración 0016 sobre viajes ya finalizados", () => {
  const migrate = () =>
    world.runMigration("0016_reject_expired_pending_requests");

  /** Pide plaza por la API, para que quede el mismo rastro que en producción. */
  async function outsiderRequests() {
    signInAs("outsider");
    expect((await join(post(), trip())).status).toBe(200);
    const [row] = await world
      .database()
      .select()
      .from(tripParticipants)
      .where(eq(tripParticipants.userId, people.outsider.id));
    return row!.id;
  }

  async function ownerAccepts(requestId: string) {
    signInAs("owner");
    const response = await review(
      apiRequest("/api/x", { method: "PATCH", body: { action: "accept" } }),
      routeParams({ slug: tripIds.private.slug, requestId }),
    );
    expect(response.status).toBe(200);
  }

  /** Lo que hacía `archiveTrip` antes: todo pasaba a `expired`. */
  async function archiveAsBefore() {
    await ownerArchives();
    await world
      .database()
      .update(tripParticipants)
      .set({ status: "expired" })
      .where(eq(tripParticipants.tripId, tripIds.private.id));
  }

  it("rechaza solo las solicitudes que seguían pendientes", async () => {
    await ownerAccepts(pendingRequestId);
    await outsiderRequests();
    await archiveAsBefore();
    expect(await accessOf("outsider")).toEqual(kept);

    await migrate();

    expect(await accessOf("outsider")).toEqual(denied);
    expect(await accessOf("pending")).toEqual(kept);
    // Integrante sin ningún aviso que lo demuestre: no se toca.
    expect(await accessOf("member")).toEqual(kept);
  });

  it("no toca a un integrante aceptado aunque su aviso siga enlazado", async () => {
    const requestId = await outsiderRequests();
    await ownerAccepts(requestId);
    // Como si hubiera fallado el paso que desenlaza el aviso.
    await world.database().insert(notifications).values({
      userId: people.owner.id,
      tripId: tripIds.private.id,
      joinRequestId: requestId,
      type: "join_request",
    });
    await archiveAsBefore();
    await migrate();
    expect(await statusOf("outsider")).toBe("expired");

    // Tampoco si el único rastro es el mensaje de sistema de su entrada.
    await world
      .database()
      .delete(notifications)
      .where(eq(notifications.type, "join_accepted"));
    await migrate();
    expect(await statusOf("outsider")).toBe("expired");
    expect(
      (await world.database().select().from(messages)).some(
        (message) => message.senderId === people.outsider.id,
      ),
    ).toBe(true);
  });

  it("no toca viajes sin finalizar", async () => {
    await outsiderRequests();
    await migrate();
    expect(await statusOf("outsider")).toBe("pending");
  });
});
