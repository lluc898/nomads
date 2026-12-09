import { mobileAuthCodes } from "@viajeroshub/database";
import { describe, expect, it, vi } from "vitest";

import { GET, POST } from "@/app/movil/finalizar/route";
import { apiRequest, setupTestWorld, signInAs } from "@/test/api-helpers";

vi.mock("@/auth", () => import("@/test/mocks/auth"));
vi.mock("@/lib/database", () => import("@/test/mocks/database"));

const world = setupTestWorld();

const challenge = "a".repeat(64);
const returnTo = "viajeroshub://auth/callback";
const query = (target = returnTo) =>
  `returnTo=${encodeURIComponent(target)}&challenge=${challenge}`;
const codes = () => world.database().select().from(mobileAuthCodes);

function confirm({
  target = returnTo,
  headers = { origin: "http://localhost", host: "localhost" },
}: { target?: string; headers?: Record<string, string> } = {}) {
  const body = new FormData();
  body.set("returnTo", target);
  body.set("challenge", challenge);
  return POST(
    apiRequest("/movil/finalizar", { method: "POST", body, headers }),
  );
}

describe("GET /movil/finalizar", () => {
  it("con sesión no emite ningún código: lleva a la confirmación", async () => {
    signInAs("member");
    const response = await GET(apiRequest(`/movil/finalizar?${query()}`));
    expect(response.status).toBe(303);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/movil/acceso");
    expect(location.searchParams.has("code")).toBe(false);
    expect(await codes()).toHaveLength(0);
  });

  it("rechaza un destino que no es la app oficial", async () => {
    signInAs("member");
    const response = await GET(
      apiRequest(
        `/movil/finalizar?${query("exp://example.invalid:8081/--/auth/callback")}`,
      ),
    );
    expect(response.status).toBe(400);
    expect(await codes()).toHaveLength(0);
  });
});

describe("POST /movil/finalizar", () => {
  it("con sesión y desde este sitio emite el código y redirige a la app", async () => {
    signInAs("member");
    const response = await confirm();
    expect(response.status).toBe(303);
    const location = new URL(response.headers.get("location")!);
    expect(`${location.protocol}//${location.host}${location.pathname}`).toBe(
      returnTo,
    );
    expect(location.searchParams.get("code")).toBeTruthy();
    expect(await codes()).toHaveLength(1);
  });

  it("sin sesión no emite nada y vuelve al acceso", async () => {
    const response = await confirm();
    expect(response.status).toBe(303);
    expect(new URL(response.headers.get("location")!).pathname).toBe(
      "/movil/acceso",
    );
    expect(await codes()).toHaveLength(0);
  });

  it("rechaza formularios mayores de 16 KB", async () => {
    const response = await POST(
      new Request("http://localhost/movil/finalizar", {
        method: "POST",
        headers: {
          origin: "http://localhost",
          host: "localhost",
          "content-type": "application/x-www-form-urlencoded",
        },
        body: `returnTo=${encodeURIComponent(returnTo)}&challenge=${challenge}&padding=${"x".repeat(16 * 1024)}`,
      }),
    );
    expect(response.status).toBe(413);
    expect(await codes()).toHaveLength(0);
  });

  it("responde 400 a un formulario malformado", async () => {
    const response = await POST(
      apiRequest("/movil/finalizar", {
        method: "POST",
        headers: {
          origin: "http://localhost",
          host: "localhost",
          "content-type": "multipart/form-data",
        },
        body: "no boundary",
      }),
    );
    expect(response.status).toBe(400);
  });

  it("acepta application/x-www-form-urlencoded", async () => {
    signInAs("member");
    const body = new URLSearchParams({ returnTo, challenge }).toString();
    const response = await POST(
      new Request("http://localhost/movil/finalizar", {
        method: "POST",
        headers: {
          origin: "http://localhost",
          host: "localhost",
          "content-type": "application/x-www-form-urlencoded",
        },
        body,
      }),
    );
    expect(response.status).toBe(303);
  });

  it.each([
    ["otro origen", { origin: "https://evil.example", host: "localhost" }],
    ["sin origen", { host: "localhost" }],
  ])("rechaza una petición con %s", async (_name, headers) => {
    signInAs("member");
    expect((await confirm({ headers })).status).toBe(403);
    expect(await codes()).toHaveLength(0);
  });

  it("acepta el origen que anuncia el proxy", async () => {
    signInAs("member");
    const response = await confirm({
      headers: {
        origin: "https://viajes.example",
        host: "localhost:3000",
        "x-forwarded-host": "viajes.example",
      },
    });
    expect(response.status).toBe(303);
  });

  it("rechaza un destino que no es la app oficial", async () => {
    signInAs("member");
    const response = await confirm({
      target: "exp://example.invalid:8081/--/auth/callback",
    });
    expect(response.status).toBe(400);
    expect(await codes()).toHaveLength(0);
  });
});
