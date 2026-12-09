import {
  conversations,
  countries,
  messages,
  mobileSessions,
  notifications,
  pushDevices,
  tripLinks,
  tripNotificationPreferences,
  tripParticipants,
  trips,
  users,
  type Database,
} from "@viajeroshub/database";
import { createTestDatabase } from "@viajeroshub/database/testing";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, vi } from "vitest";

import { createOpaqueToken, sha256 } from "@/lib/mobile-auth";
import { resetRateLimitsForTests } from "@/lib/rate-limit";

import { auth } from "./mocks/auth";
import { setDatabase } from "./mocks/database";

const person = (username: string) => ({
  id: randomUUID(),
  name: `Nombre ${username}`,
  username,
  email: `${username}@example.test`,
  image: `https://example.test/${username}.webp`,
});

/**
 * - owner: creador de los dos viajes
 * - member: integrante aprobado de ambos
 * - pending: solicitud pendiente en el privado
 * - outsider: con sesión y sin relación con los viajes
 * - newcomer: sin perfil completo
 */
export const people = {
  owner: person("owner_user"),
  member: person("member_user"),
  pending: person("pending_user"),
  outsider: person("outsider_user"),
  newcomer: {
    id: randomUUID(),
    name: "Sin perfil",
    username: null,
    email: "newcomer@example.test",
    image: null,
  },
};
export type Person = keyof typeof people;

export const tripIds = {
  public: { id: randomUUID(), slug: "viaje-publico" },
  private: { id: randomUUID(), slug: "viaje-privado" },
};
export const pendingRequestId = randomUUID();

async function seed(database: Database) {
  // Base en memoria y exclusiva de este proceso: se puede vaciar sin riesgo.
  for (const table of [
    notifications,
    pushDevices,
    tripNotificationPreferences,
    messages,
    conversations,
    tripLinks,
    tripParticipants,
    trips,
    mobileSessions,
    users,
    countries,
  ]) {
    await database.delete(table);
  }

  await database.insert(countries).values(
    [
      ["ES", "España"],
      ["IT", "Italia"],
    ].map(([code, name]) => ({
      code: code!,
      name: name!,
      nameEs: name!,
      continentCode: "EU",
      searchText: name!.toLowerCase(),
    })),
  );
  await database.insert(users).values(Object.values(people));

  for (const visibility of ["public", "private"] as const) {
    const { id, slug } = tripIds[visibility];
    await database.insert(trips).values({
      id,
      slug,
      creatorId: people.owner.id,
      title: `Viaje ${visibility}`,
      originCountryCode: "ES",
      destinationCountryCode: "IT",
      departureDate: "2099-05-01",
      returnDate: "2099-05-08",
      visibility,
      status: "published",
      budget: "500.00",
      description: `Descripción ${visibility}`,
    });
    await database.insert(tripParticipants).values({
      tripId: id,
      userId: people.member.id,
      status: "approved",
    });
    await database.insert(tripLinks).values({
      tripId: id,
      name: "Vuelo",
      type: "flight",
      originalUrl: "https://example.test/vuelo",
    });
    const [conversation] = await database
      .insert(conversations)
      .values({ tripId: id })
      .returning();
    await database.insert(messages).values({
      conversationId: conversation!.id,
      senderId: people.owner.id,
      content: `Hola ${visibility}`,
    });
  }
  await database.insert(tripParticipants).values({
    id: pendingRequestId,
    tripId: tripIds.private.id,
    userId: people.pending.id,
    status: "pending",
  });
}

/**
 * Prepara una base en memoria por archivo y la devuelve a su estado inicial
 * antes de cada test, siempre sin sesión.
 */
export function setupTestWorld() {
  let handle: Awaited<ReturnType<typeof createTestDatabase>>;
  beforeAll(async () => {
    handle = await createTestDatabase();
    setDatabase(handle.database);
  });
  beforeEach(async () => {
    vi.clearAllMocks();
    resetRateLimitsForTests();
    auth.mockResolvedValue(null);
    await seed(handle.database);
  });
  afterAll(async () => {
    setDatabase(undefined);
    await handle.close();
  });
  return {
    database: () => handle.database,
    runMigration: (tag: string) => handle.runMigration(tag),
  };
}

/** Sesión web (cookie de Auth.js). */
export function signInAs(who: Person) {
  const { id, name, email, image } = people[who];
  auth.mockResolvedValue({ user: { id, name, email, image } });
}

/** Sesión móvil: guarda una sesión real y devuelve la cabecera Bearer. */
export async function bearerFor(
  database: Database,
  who: Person,
  { expired = false } = {},
) {
  const token = createOpaqueToken();
  await database.insert(mobileSessions).values({
    tokenHash: sha256(token),
    userId: people[who].id,
    expiresAt: new Date(Date.now() + (expired ? -1 : 1) * 3_600_000),
  });
  return { authorization: `Bearer ${token}` };
}

export function apiRequest(
  path: string,
  {
    method = "GET",
    body,
    headers = {},
  }: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
) {
  const isForm = body instanceof FormData;
  return new Request(`http://localhost${path}`, {
    method,
    headers:
      body === undefined || isForm
        ? headers
        : { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
}

/** Segundo argumento de un route handler con segmentos dinámicos. */
export function routeParams<T extends Record<string, string>>(params: T) {
  return { params: Promise.resolve(params) };
}
