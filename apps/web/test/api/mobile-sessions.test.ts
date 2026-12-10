import {
  createMobileAuthCode,
  mobileAuthCodes,
  mobileSessions,
  pushDevices,
} from "@viajeroshub/database";
import { mobileAuthExchangeResponseSchema } from "@viajeroshub/shared";
import * as databaseMock from "@/lib/database";
import { eq } from "@viajeroshub/database/testing";
import { describe, expect, it, vi } from "vitest";

import { POST as exchange } from "@/app/api/mobile/auth/exchange/route";
import { POST as logout } from "@/app/api/mobile/auth/logout/route";
import { POST as logoutAll } from "@/app/api/mobile/auth/logout-all/route";
import { GET as mobileProfile } from "@/app/api/mobile/profile/route";
import { PATCH as updateMobileProfile } from "@/app/api/mobile/profile/route";
import { signOutEverywhereAction } from "@/app/perfil/actions";
import {
  createOpaqueToken,
  requireMobileAuth,
  sha256,
} from "@/lib/mobile-auth";
import {
  apiRequest,
  bearerFor,
  people,
  setupTestWorld,
  signInAs,
} from "@/test/api-helpers";

vi.mock("@/auth", () => import("@/test/mocks/auth"));
vi.mock("@/lib/database", () => import("@/test/mocks/database"));
vi.mock("@/lib/i18n/request-locale", () => ({
  getRequestLocale: async () => "es",
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));

const world = setupTestWorld();

const request = (path: string, headers: Record<string, string>) =>
  apiRequest(path, { method: "POST", headers });
const sessionsOf = async (who: "member" | "owner") =>
  world
    .database()
    .select()
    .from(mobileSessions)
    .where(eq(mobileSessions.userId, people[who].id));

describe("POST /api/mobile/auth/logout-all", () => {
  it("responde 401 sin token, con token inválido o ya revocado", async () => {
    const path = "/api/mobile/auth/logout-all";
    expect((await logoutAll(request(path, {}))).status).toBe(401);
    expect(
      (await logoutAll(request(path, { authorization: "Bearer inventado" })))
        .status,
    ).toBe(401);

    const revoked = await bearerFor(world.database(), "member");
    expect((await logoutAll(request(path, revoked))).status).toBe(204);
    expect((await logoutAll(request(path, revoked))).status).toBe(401);
  });

  it("cierra todas las sesiones del usuario y no toca las de otro", async () => {
    const database = world.database();
    const current = await bearerFor(database, "member");
    const other = await bearerFor(database, "member");
    const ownerSession = await bearerFor(database, "owner");
    await database.insert(pushDevices).values([
      {
        userId: people.member.id,
        expoPushToken: "ExponentPushToken[a]",
        platform: "ios",
      },
      {
        userId: people.member.id,
        expoPushToken: "ExponentPushToken[b]",
        platform: "android",
      },
      {
        userId: people.owner.id,
        expoPushToken: "ExponentPushToken[c]",
        platform: "ios",
      },
    ]);

    const response = await logoutAll(
      request("/api/mobile/auth/logout-all", current),
    );
    expect(response.status).toBe(204);

    for (const headers of [current, other]) {
      const profile = await mobileProfile(
        apiRequest("/api/mobile/profile", { headers }),
      );
      expect(profile.status).toBe(401);
      expect(
        await requireMobileAuth(apiRequest("/api/x", { headers })),
      ).toBeNull();
    }
    expect(
      (
        await mobileProfile(
          apiRequest("/api/mobile/profile", { headers: ownerSession }),
        )
      ).status,
    ).toBe(200);
    // Sin sesión tampoco deben llegar avisos al móvil; los de otro usuario siguen.
    const devices = await database.select().from(pushDevices);
    expect(devices.map((device) => device.userId)).toEqual([people.owner.id]);
  });

  it("el cierre de sesión normal sigue afectando solo a su token", async () => {
    const database = world.database();
    const current = await bearerFor(database, "member");
    const other = await bearerFor(database, "member");
    const tokenHash = sha256(current.authorization!.slice("Bearer ".length));
    const sessions = await database
      .select()
      .from(mobileSessions)
      .where(eq(mobileSessions.userId, people.member.id));
    const currentSession = sessions.find(
      (session) => session.tokenHash === tokenHash,
    )!;
    const otherSession = sessions.find(
      (session) => session.id !== currentSession.id,
    )!;
    await database.insert(pushDevices).values([
      {
        userId: people.member.id,
        mobileSessionId: currentSession.id,
        expoPushToken: "ExponentPushToken[current]",
        platform: "ios",
      },
      {
        userId: people.member.id,
        mobileSessionId: otherSession.id,
        expoPushToken: "ExponentPushToken[other]",
        platform: "ios",
      },
    ]);
    await logout(request("/api/mobile/auth/logout", current));
    expect(await sessionsOf("member")).toHaveLength(1);
    expect(await database.select().from(pushDevices)).toMatchObject([
      { expoPushToken: "ExponentPushToken[other]" },
    ]);
    expect(
      (
        await mobileProfile(
          apiRequest("/api/mobile/profile", { headers: other }),
        )
      ).status,
    ).toBe(200);
  });
});

describe("acción web «cerrar sesión en todos los dispositivos»", () => {
  it("actúa solo sobre el usuario de la sesión web", async () => {
    const database = world.database();
    await bearerFor(database, "member");
    await bearerFor(database, "member");
    await bearerFor(database, "owner");

    signInAs("member");
    expect(await signOutEverywhereAction()).toMatchObject({
      status: "success",
    });
    expect(await sessionsOf("member")).toHaveLength(0);
    expect(await sessionsOf("owner")).toHaveLength(1);
  });

  it("sin sesión web redirige al acceso y no borra nada", async () => {
    await bearerFor(world.database(), "member");
    await expect(signOutEverywhereAction()).rejects.toThrow("redirect:/acceso");
    expect(await sessionsOf("member")).toHaveLength(1);
  });
});

describe("limpieza al canjear un código", () => {
  async function exchangeCode() {
    const code = createOpaqueToken();
    const verifier = createOpaqueToken();
    await createMobileAuthCode(world.database(), {
      codeHash: sha256(code),
      userId: people.member.id,
      pkceChallenge: sha256(verifier),
      expiresAt: new Date(Date.now() + 60_000),
    });
    return exchange(
      apiRequest("/api/mobile/auth/exchange", {
        method: "POST",
        body: { code, verifier },
      }),
    );
  }

  it("borra lo caducado y conserva lo vigente", async () => {
    const database = world.database();
    const valid = await bearerFor(database, "member");
    await bearerFor(database, "member", { expired: true });
    await bearerFor(database, "owner", { expired: true });
    await createMobileAuthCode(database, {
      codeHash: sha256("viejo"),
      userId: people.member.id,
      pkceChallenge: "a".repeat(64),
      expiresAt: new Date(Date.now() - 1_000),
    });
    await createMobileAuthCode(database, {
      codeHash: sha256("vigente"),
      userId: people.member.id,
      pkceChallenge: "b".repeat(64),
      expiresAt: new Date(Date.now() + 60_000),
    });
    const memberSessions = await sessionsOf("member");
    const expiredSession = memberSessions.find(
      (session) => session.expiresAt <= new Date(),
    )!;
    const validSession = memberSessions.find(
      (session) => session.expiresAt > new Date(),
    )!;
    await database.insert(pushDevices).values([
      {
        userId: people.member.id,
        mobileSessionId: expiredSession.id,
        expoPushToken: "ExponentPushToken[expired-cleanup]",
        platform: "ios",
      },
      {
        userId: people.member.id,
        mobileSessionId: validSession.id,
        expoPushToken: "ExponentPushToken[valid-cleanup]",
        platform: "ios",
      },
    ]);

    const exchangeResponse = await exchangeCode();
    expect(exchangeResponse.status).toBe(200);
    expect(
      mobileAuthExchangeResponseSchema.parse(await exchangeResponse.json()),
    ).toMatchObject({ expiresInDays: expect.any(Number) });

    // Quedan la sesión vigente previa y la recién creada; ninguna caducada.
    const sessions = await database.select().from(mobileSessions);
    expect(sessions).toHaveLength(2);
    expect(sessions.every((session) => session.expiresAt > new Date())).toBe(
      true,
    );
    expect(
      (
        await mobileProfile(
          apiRequest("/api/mobile/profile", { headers: valid }),
        )
      ).status,
    ).toBe(200);
    const codes = await database.select().from(mobileAuthCodes);
    expect(codes.map((code) => code.codeHash)).toEqual([sha256("vigente")]);
    expect(
      (await database.select().from(pushDevices)).map(
        (device) => device.expoPushToken,
      ),
    ).toEqual(["ExponentPushToken[valid-cleanup]"]);
  });

  it("rechaza Content-Length excesivo antes de acceder a la base de datos", async () => {
    const getDatabase = vi.spyOn(databaseMock, "getDatabase");
    const response = await exchange(
      new Request("http://localhost/api/mobile/auth/exchange", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": String(16 * 1024 + 1),
        },
        body: JSON.stringify({ code: "a", verifier: "b" }),
      }),
    );
    expect(response.status).toBe(413);
    expect(getDatabase).not.toHaveBeenCalled();
  });

  it("responde 400 a JSON malformado", async () => {
    const response = await exchange(
      new Request("http://localhost/api/mobile/auth/exchange", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{malformed",
      }),
    );
    expect(response.status).toBe(400);
  });
});

describe("PATCH /api/mobile/profile", () => {
  it("rechaza un multipart mayor de 6 MB", async () => {
    const headers = await bearerFor(world.database(), "member");
    const response = await updateMobileProfile(
      new Request("http://localhost/api/mobile/profile", {
        method: "PATCH",
        headers: {
          ...headers,
          "content-type": "multipart/form-data; boundary=example",
          "content-length": String(6 * 1024 * 1024 + 1),
        },
        body: "--example--\r\n",
      }),
    );
    expect(response.status).toBe(413);
  });

  it("responde 400 a un multipart malformado", async () => {
    const headers = await bearerFor(world.database(), "member");
    const response = await updateMobileProfile(
      new Request("http://localhost/api/mobile/profile", {
        method: "PATCH",
        headers: { ...headers, "content-type": "multipart/form-data" },
        body: "no boundary",
      }),
    );
    expect(response.status).toBe(400);
  });
});
