import { tripParticipants, trips } from "@viajeroshub/database";
import { eq } from "@viajeroshub/database/testing";
import { describe, expect, it, vi } from "vitest";

import { GET as detail } from "@/app/api/trips/[slug]/route";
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

type Status = typeof tripParticipants.$inferInsert.status;

/** Viaje privado con máximo 4 y exactamente estos participantes. */
async function arrange(
  status: "published" | "archived",
  participants: Partial<Record<Person, Status>>,
) {
  const database = world.database();
  const tripId = tripIds.private.id;
  await database
    .update(trips)
    .set({ status, maxParticipants: 4 })
    .where(eq(trips.id, tripId));
  await database
    .delete(tripParticipants)
    .where(eq(tripParticipants.tripId, tripId));
  for (const [who, participantStatus] of Object.entries(participants)) {
    await database.insert(tripParticipants).values({
      tripId,
      userId: people[who as Person].id!,
      status: participantStatus,
    });
  }
}

async function view(who: Person) {
  signInAs(who);
  const response = await detail(
    apiRequest("/api/trips/x"),
    routeParams({ slug: tripIds.private.slug }),
  );
  const body = (await response.json()) as {
    availablePlaces: number;
    isFull: boolean;
    participants: { username: string }[];
  };
  return {
    availablePlaces: body.availablePlaces,
    isFull: body.isFull,
    participants: body.participants.map((person) => person.username).sort(),
  };
}

const usernames = (...who: Person[]) =>
  who.map((person) => people[person].username).sort();

describe("plazas e integrantes de la ficha", () => {
  it("cuenta y lista a los integrantes de un viaje finalizado", async () => {
    await arrange("archived", { member: "expired", pending: "expired" });
    for (const who of ["owner", "member"] as const) {
      expect(await view(who)).toEqual({
        availablePlaces: 1,
        isFull: false,
        participants: usernames("owner", "member", "pending"),
      });
    }
  });

  it("marca como completo un viaje finalizado sin plazas", async () => {
    await arrange("archived", {
      member: "expired",
      pending: "expired",
      outsider: "expired",
    });
    expect(await view("owner")).toMatchObject({
      availablePlaces: 0,
      isFull: true,
    });
  });

  it("no cuenta a quien no llegó a ser integrante o se fue", async () => {
    await arrange("archived", {
      member: "expired",
      pending: "rejected",
      outsider: "left",
    });
    expect(await view("owner")).toEqual({
      availablePlaces: 2,
      isFull: false,
      participants: usernames("owner", "member"),
    });
    expect((await view("outsider")).participants).toEqual([]);
  });

  it.each(["expired", "left", "rejected", "pending"] as const)(
    "en un viaje publicado no cuenta el estado %s",
    async (status) => {
      await arrange("published", { member: "approved", pending: status });
      expect(await view("owner")).toEqual({
        availablePlaces: 2,
        isFull: false,
        participants: usernames("owner", "member"),
      });
    },
  );
});
