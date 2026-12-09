import { tripLinks, tripParticipants, trips } from "@viajeroshub/database";
import { eq } from "@viajeroshub/database/testing";
import { describe, expect, it, vi } from "vitest";

import { GET as go } from "@/app/go/[id]/route";
import {
  apiRequest,
  people,
  routeParams,
  setupTestWorld,
  signInAs,
  tripIds,
  type Person,
} from "@/test/api-helpers";

vi.mock("@/auth", () => import("@/test/mocks/auth"));
vi.mock("@/lib/database", () => import("@/test/mocks/database"));

const world = setupTestWorld();

type Status = "draft" | "published" | "closed" | "archived";
type Membership = "approved" | "expired" | "rejected" | "left" | "pending";

async function open(visibility: "public" | "private", who: Person | null) {
  const database = world.database();
  const [link] = await database
    .select({ id: tripLinks.id })
    .from(tripLinks)
    .where(eq(tripLinks.tripId, tripIds[visibility].id));
  if (who) signInAs(who);
  return (
    await go(apiRequest(`/go/${link!.id}`), routeParams({ id: link!.id }))
  ).status;
}

async function setStatus(visibility: "public" | "private", status: Status) {
  await world
    .database()
    .update(trips)
    .set({ status })
    .where(eq(trips.id, tripIds[visibility].id));
}

/** Cambia el estado de `who` en el viaje privado (la semilla ya lo relaciona). */
async function setMembership(who: Person, status: Membership) {
  const database = world.database();
  const rows = await database
    .select()
    .from(tripParticipants)
    .where(eq(tripParticipants.tripId, tripIds.private.id));
  const row = rows.find((participant) => participant.userId === people[who].id);
  await database
    .update(tripParticipants)
    .set({ status })
    .where(eq(tripParticipants.id, row!.id));
}

describe("/go en un viaje privado finalizado", () => {
  it("redirige al creador y a quien era integrante", async () => {
    await setStatus("private", "archived");
    await setMembership("member", "expired");
    expect(await open("private", "owner")).toBe(302);
    expect(await open("private", "member")).toBe(302);
    await setMembership("member", "approved");
    expect(await open("private", "member")).toBe(302);
  });

  it.each(["rejected", "left", "pending"] as const)(
    "responde 404 a un participante %s",
    async (status) => {
      await setStatus("private", "archived");
      await setMembership("member", status);
      expect(await open("private", "member")).toBe(404);
    },
  );

  it("responde 404 a un usuario sin relación y a un anónimo", async () => {
    await setStatus("private", "archived");
    expect(await open("private", "outsider")).toBe(404);
    expect(await open("private", null)).toBe(404);
  });
});

describe("/go en otros casos", () => {
  it("el viaje privado publicado no cambia", async () => {
    expect(await open("private", "owner")).toBe(302);
    expect(await open("private", "member")).toBe(302);
    expect(await open("private", "pending")).toBe(404);
    expect(await open("private", "outsider")).toBe(404);
    expect(await open("private", null)).toBe(404);
  });

  it("el viaje público sigue abierto, también finalizado", async () => {
    expect(await open("public", null)).toBe(302);
    await setStatus("public", "archived");
    expect(await open("public", null)).toBe(302);
  });

  it.each(["draft", "closed"] as const)(
    "un viaje en estado %s da 404",
    async (status) => {
      await setStatus("public", status);
      await setStatus("private", status);
      expect(await open("public", null)).toBe(404);
      expect(await open("private", "owner")).toBe(404);
    },
  );
});
