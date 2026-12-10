import { and, count, eq, gte, inArray, sql } from "drizzle-orm";

import type { Database } from "../client";
import { tripReturnDateIsPast } from "../trip-date";
import {
  TripFullError,
  TripJoinCooldownError,
  TripJoinRequestNotFoundError,
  TripNotFoundError,
  TripOwnerCannotJoinError,
  TripOwnerCannotLeaveError,
  TripOwnerRequiredError,
  TripParticipantRequiredError,
  TripUnavailableError,
} from "./errors";
import {
  conversations,
  messages,
  tripParticipants,
  trips,
  users,
} from "../schema";

// Rejoin and rejected-request cooldowns, plus the per-user hourly join/request quota.
const TRIP_JOIN_LEAVE_COOLDOWN_HOURS = 1;
const TRIP_JOIN_REJECTION_COOLDOWN_DAYS = 7;
const MAX_TRIP_JOINS_PER_USER_PER_HOUR = 10;

type ViewerMembership =
  "owner" | "none" | (typeof tripParticipants.$inferSelect)["status"];

export async function leaveTrip(
  database: Database,
  slug: string,
  userId: string,
) {
  return database.transaction(async (transaction) => {
    const [trip] = await transaction
      .select({
        id: trips.id,
        creatorId: trips.creatorId,
        status: trips.status,
      })
      .from(trips)
      .where(
        and(
          eq(trips.slug, slug),
          inArray(trips.status, ["published", "archived"]),
        ),
      )
      .for("update")
      .limit(1);
    if (!trip) throw new TripNotFoundError("Viaje no encontrado.");
    if (trip.creatorId === userId) {
      throw new TripOwnerCannotLeaveError(
        "El creador no puede abandonar su propio viaje.",
      );
    }
    const [participant] = await transaction
      .select({ id: tripParticipants.id })
      .from(tripParticipants)
      .where(
        and(
          eq(tripParticipants.tripId, trip.id),
          eq(tripParticipants.userId, userId),
          eq(tripParticipants.status, "approved"),
        ),
      )
      .for("update")
      .limit(1);
    if (!participant) {
      throw new TripParticipantRequiredError(
        "Solo un integrante puede abandonar el viaje.",
      );
    }
    await transaction
      .update(tripParticipants)
      // Mismo reloj que `messages.createdAt`: marca hasta dónde llega su historial.
      .set({ status: "left", respondedAt: sql`now()`, respondedBy: userId })
      .where(eq(tripParticipants.id, participant.id));
    await createMembershipSystemMessage(transaction, trip.id, userId, "left");
    return { status: "left" as const };
  });
}

export async function joinTrip(
  database: Database,
  slug: string,
  userId: string,
) {
  return database.transaction(async (transaction) => {
    const [trip] = await transaction
      .select({
        id: trips.id,
        creatorId: trips.creatorId,
        visibility: trips.visibility,
        maxParticipants: trips.maxParticipants,
        returnDateIsPast: tripReturnDateIsPast(trips.returnDate),
      })
      .from(trips)
      .where(and(eq(trips.slug, slug), eq(trips.status, "published")))
      .for("update")
      .limit(1);
    if (!trip) throw new TripNotFoundError("Viaje no encontrado.");
    if (trip.creatorId === userId) {
      throw new TripOwnerCannotJoinError("Ya eres el creador de este viaje.");
    }

    // Serialize this user's joins across trips so concurrent requests cannot
    // both observe spare capacity in the global hourly quota.
    await transaction.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`,
    );

    const [existing] = await transaction
      .select({
        id: tripParticipants.id,
        status: tripParticipants.status,
        respondedAt: tripParticipants.respondedAt,
      })
      .from(tripParticipants)
      .where(
        and(
          eq(tripParticipants.tripId, trip.id),
          eq(tripParticipants.userId, userId),
        ),
      )
      .for("update")
      .limit(1);
    if (existing?.status === "approved" || existing?.status === "pending") {
      return { status: existing.status, created: false };
    }

    if (trip.returnDateIsPast) {
      throw new TripUnavailableError("Este viaje ya ha terminado.");
    }

    if (existing?.status === "left" && existing.respondedAt) {
      const [recentlyLeft] = await transaction
        .select({ id: tripParticipants.id })
        .from(tripParticipants)
        .where(
          and(
            eq(tripParticipants.id, existing.id),
            gte(
              tripParticipants.respondedAt,
              sql`now() - (${TRIP_JOIN_LEAVE_COOLDOWN_HOURS} * interval '1 hour')`,
            ),
          ),
        )
        .limit(1);
      if (recentlyLeft) {
        throw new TripJoinCooldownError(
          "Has abandonado este viaje hace poco. Podrás volver a unirte dentro de una hora.",
        );
      }
    }
    if (existing?.status === "rejected" && existing.respondedAt) {
      const [recentlyRejected] = await transaction
        .select({ id: tripParticipants.id })
        .from(tripParticipants)
        .where(
          and(
            eq(tripParticipants.id, existing.id),
            gte(
              tripParticipants.respondedAt,
              sql`now() - (${TRIP_JOIN_REJECTION_COOLDOWN_DAYS} * interval '1 day')`,
            ),
          ),
        )
        .limit(1);
      if (recentlyRejected) {
        throw new TripJoinCooldownError(
          "Tu solicitud para unirte se rechazó hace poco. Podrás volver a solicitarlo dentro de 7 días.",
        );
      }
    }

    const [recentJoins] = await transaction
      .select({ total: count() })
      .from(tripParticipants)
      .where(
        and(
          eq(tripParticipants.userId, userId),
          gte(
            tripParticipants.requestedAt,
            sql`now() - (${TRIP_JOIN_LEAVE_COOLDOWN_HOURS} * interval '1 hour')`,
          ),
        ),
      );
    if ((recentJoins?.total ?? 0) >= MAX_TRIP_JOINS_PER_USER_PER_HOUR) {
      throw new TripJoinCooldownError(
        "Has alcanzado el límite de 10 solicitudes para unirte por hora. Inténtalo de nuevo más tarde.",
      );
    }

    await assertTripHasCapacity(transaction, trip.id, trip.maxParticipants);
    const status = trip.visibility === "private" ? "pending" : "approved";
    await transaction
      .insert(tripParticipants)
      .values({
        tripId: trip.id,
        userId,
        status,
        respondedAt: status === "approved" ? sql`now()` : null,
        respondedBy: status === "approved" ? trip.creatorId : null,
      })
      .onConflictDoUpdate({
        target: [tripParticipants.tripId, tripParticipants.userId],
        set: {
          status,
          requestedAt: sql`now()`,
          respondedAt: status === "approved" ? sql`now()` : null,
          respondedBy: status === "approved" ? trip.creatorId : null,
        },
      });
    if (status === "approved") {
      await createMembershipSystemMessage(
        transaction,
        trip.id,
        userId,
        "joined",
      );
    }
    return { status, created: true };
  });
}

export async function reviewTripJoinRequest(
  database: Database,
  input: {
    slug: string;
    requestId: string;
    reviewerId: string;
    action: "accept" | "reject";
  },
) {
  return database.transaction(async (transaction) => {
    const [trip] = await transaction
      .select({
        id: trips.id,
        creatorId: trips.creatorId,
        maxParticipants: trips.maxParticipants,
        returnDateIsPast: tripReturnDateIsPast(trips.returnDate),
      })
      .from(trips)
      .where(and(eq(trips.slug, input.slug), eq(trips.status, "published")))
      .for("update")
      .limit(1);
    if (!trip) throw new TripNotFoundError("Viaje no encontrado.");
    if (trip.creatorId !== input.reviewerId) {
      throw new TripOwnerRequiredError(
        "Solo el creador puede gestionar solicitudes.",
      );
    }
    if (input.action === "accept" && trip.returnDateIsPast) {
      throw new TripUnavailableError("Este viaje ya ha terminado.");
    }
    const [request] = await transaction
      .select({ id: tripParticipants.id, userId: tripParticipants.userId })
      .from(tripParticipants)
      .where(
        and(
          eq(tripParticipants.id, input.requestId),
          eq(tripParticipants.tripId, trip.id),
          eq(tripParticipants.status, "pending"),
        ),
      )
      .for("update")
      .limit(1);
    if (!request) {
      throw new TripJoinRequestNotFoundError("Solicitud no encontrada.");
    }
    if (input.action === "accept") {
      await assertTripHasCapacity(transaction, trip.id, trip.maxParticipants);
    }
    const status = input.action === "accept" ? "approved" : "rejected";
    await transaction
      .update(tripParticipants)
      .set({
        status,
        respondedAt: new Date(),
        respondedBy: input.reviewerId,
      })
      .where(eq(tripParticipants.id, request.id));
    if (status === "approved") {
      await createMembershipSystemMessage(
        transaction,
        trip.id,
        request.userId,
        "joined",
      );
    }
    return { status };
  });
}

type CapacityDatabase = Pick<Database, "select">;

type MembershipMessageDatabase = Pick<
  Database,
  "select" | "insert" | "execute"
>;

async function createMembershipSystemMessage(
  database: MembershipMessageDatabase,
  tripId: string,
  userId: string,
  action: "joined" | "left",
) {
  const [user] = await database
    .select({ name: users.name, username: users.username })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const displayName = user?.name ?? (user?.username ? `@${user.username}` : "");
  let [conversation] = await database
    .insert(conversations)
    .values({ tripId })
    .onConflictDoNothing({ target: conversations.tripId })
    .returning({ id: conversations.id });
  if (!conversation) {
    [conversation] = await database
      .select({ id: conversations.id })
      .from(conversations)
      .where(eq(conversations.tripId, tripId))
      .limit(1);
  }
  if (!conversation) return;
  await database.insert(messages).values({
    conversationId: conversation.id,
    senderId: userId,
    content: displayName,
    kind: "system",
    systemAction: action,
  });
  await database.execute(
    sql`select pg_notify('trip_chat', ${conversation.id})`,
  );
}

async function assertTripHasCapacity(
  database: CapacityDatabase,
  tripId: string,
  maxParticipants: number | null,
) {
  if (maxParticipants === null) return;
  const [result] = await database
    .select({ value: count() })
    .from(tripParticipants)
    .where(
      and(
        eq(tripParticipants.tripId, tripId),
        eq(tripParticipants.status, "approved"),
      ),
    );
  if (1 + Number(result?.value ?? 0) >= maxParticipants) {
    throw new TripFullError("Este viaje ya está completo.");
  }
}
