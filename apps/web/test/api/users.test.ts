import { users } from "@viajeroshub/database";
import { eq } from "@viajeroshub/database/testing";
import {
  apiErrorResponseSchema,
  mobileProfileSchema,
  usernameAvailabilitySchema,
} from "@viajeroshub/shared";
import { describe, expect, it, vi } from "vitest";

import { GET as me } from "@/app/api/me/route";
import {
  GET as mobileProfile,
  PATCH as updateMobileProfile,
} from "@/app/api/mobile/profile/route";
import { GET as publicProfile } from "@/app/api/profiles/[username]/route";
import { GET as usernameAvailability } from "@/app/api/usernames/[username]/availability/route";
import {
  apiRequest,
  bearerFor,
  people,
  routeParams,
  signInAs,
  setupTestWorld,
} from "@/test/api-helpers";

vi.mock("@/auth", () => import("@/test/mocks/auth"));
vi.mock("@/lib/database", () => import("@/test/mocks/database"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const world = setupTestWorld();

describe("GET /api/me", () => {
  it("responde 401 sin sesión", async () => {
    const response = await me();
    expect(response.status).toBe(401);
    expect(apiErrorResponseSchema.parse(await response.json()).code).toBe(
      "unauthorized",
    );
  });

  it("devuelve solo los datos de la sesión", async () => {
    signInAs("member");
    const response = await me();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      id: people.member.id,
      name: people.member.name,
      email: people.member.email,
      image: people.member.image,
      username: "member_user",
      instagramUrl: null,
      profileComplete: true,
    });
  });
});

describe("GET /api/profiles/[username]", () => {
  const get = (username: string) =>
    publicProfile(
      apiRequest(`/api/profiles/${username}`),
      routeParams({ username }),
    );

  // Es público a propósito: no admite 401 ni "recurso ajeno".
  it("devuelve solo los campos públicos", async () => {
    const response = await get("member_user");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      name: people.member.name,
      username: "member_user",
      image: people.member.image,
      instagramUrl: null,
    });
  });

  it.each(["nadie_aqui", "no válido"])("responde 404 a %s", async (name) => {
    expect((await get(name)).status).toBe(404);
  });
});

describe("GET /api/usernames/[username]/availability", () => {
  it("devuelve una disponibilidad compatible con el esquema compartido", async () => {
    const response = await usernameAvailability(
      apiRequest("/api/usernames/new_person/availability"),
      routeParams({ username: "new_person" }),
    );

    expect(response.status).toBe(200);
    expect(
      usernameAvailabilitySchema.parse(await response.json()),
    ).toMatchObject({ available: expect.any(Boolean) });
  });
});

describe("/api/mobile/profile", () => {
  const form = (fields: Record<string, string>) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    return data;
  };
  const patch = (body: FormData, headers?: Record<string, string>) =>
    updateMobileProfile(
      apiRequest("/api/mobile/profile", { method: "PATCH", body, headers }),
    );
  const stored = async (id: string) =>
    (await world.database().select().from(users).where(eq(users.id, id)))[0];

  it("responde 401 sin token, aunque haya sesión web", async () => {
    signInAs("member");
    expect(
      (await mobileProfile(apiRequest("/api/mobile/profile"))).status,
    ).toBe(401);
    expect((await patch(form({}))).status).toBe(401);
  });

  it("devuelve el perfil del dueño del token", async () => {
    const headers = await bearerFor(world.database(), "member");
    const response = await mobileProfile(
      apiRequest("/api/mobile/profile", { headers }),
    );
    expect(mobileProfileSchema.parse(await response.json())).toMatchObject({
      id: people.member.id,
    });
  });

  it("falla si el perfil entregado por la persistencia no cumple el contrato", async () => {
    const headers = await bearerFor(world.database(), "member");
    await world
      .database()
      .update(users)
      .set({ email: "correo-no-valido" })
      .where(eq(users.id, people.member.id));

    await expect(
      mobileProfile(apiRequest("/api/mobile/profile", { headers })),
    ).rejects.toThrow();
  });

  it("responde 400 con los errores de zod", async () => {
    const headers = await bearerFor(world.database(), "member");
    const response = await patch(
      form({ username: "x", instagram: "" }),
      headers,
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toHaveProperty("errors.username");
  });

  it("no permite quedarse con el usuario de otra persona", async () => {
    const headers = await bearerFor(world.database(), "member");
    const response = await patch(
      form({ username: "owner_user", instagram: "" }),
      headers,
    );
    expect(response.status).toBe(409);
    expect((await stored(people.member.id))?.username).toBe("member_user");
  });

  it("actualiza solo el perfil del dueño del token", async () => {
    const headers = await bearerFor(world.database(), "member");
    const response = await patch(
      form({ username: "member_user", instagram: "@viajera" }),
      headers,
    );
    expect(response.status).toBe(200);
    mobileProfileSchema.parse(await response.json());
    expect((await stored(people.member.id))?.instagramUrl).toBe(
      "https://www.instagram.com/viajera/",
    );
    expect((await stored(people.owner.id))?.instagramUrl).toBeNull();
  });
});
