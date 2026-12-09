import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  getMobileDevReturnOrigins,
  getSafeMobileReturnUrl,
} from "@/lib/mobile-auth";

const official = "viajeroshub://auth/callback";
const tunnel = "exp://abc-123.on.expo.app/--/auth/callback";

describe("getSafeMobileReturnUrl sin configuración de desarrollo", () => {
  const safe = (value: string | null) => getSafeMobileReturnUrl(value, []);

  it("acepta solo la app oficial", () => {
    expect(safe(official)?.toString()).toBe(official);
  });

  it.each([
    "exp://example.invalid:8081/--/auth/callback",
    "exps://example.invalid/--/auth/callback",
    tunnel,
    "https://x.on.expo.app/auth/callback",
    "https://x.boltexpo.dev/auth/callback",
    "https://example.com/auth/callback",
    "viajeroshub://otra/ruta",
    "viajeroshub://auth/callback?code=ya",
    "viajeroshub://auth/callback#fragmento",
    "viajeroshub://usuario@auth/callback",
    "javascript:alert(1)",
    "no es una url",
    "",
    null,
  ])("rechaza %s", (value) => {
    expect(safe(value)).toBeNull();
  });
});

describe("getSafeMobileReturnUrl con una lista de desarrollo", () => {
  const safe = (value: string) =>
    getSafeMobileReturnUrl(value, ["exp://abc-123.on.expo.app"]);

  it("acepta solo el origen exacto de la lista, con la ruta de Expo Go", () => {
    expect(safe(tunnel)?.host).toBe("abc-123.on.expo.app");
    expect(safe(official)).not.toBeNull();
  });

  it.each([
    "exp://otro.on.expo.app/--/auth/callback",
    "exp://abc-123.on.expo.app:8081/--/auth/callback",
    "exps://abc-123.on.expo.app/--/auth/callback",
    "exp://abc-123.on.expo.app/otra/ruta",
    "exp://abc-123.on.expo.app.example.com/--/auth/callback",
    "https://abc-123.on.expo.app/--/auth/callback",
  ])("sigue rechazando %s", (value) => {
    expect(safe(value)).toBeNull();
  });
});

describe("getMobileDevReturnOrigins", () => {
  it("no permite nada sin configuración", () => {
    expect(getMobileDevReturnOrigins({})).toEqual([]);
  });

  it("lee la variable explícita y descarta entradas no válidas", () => {
    expect(
      getMobileDevReturnOrigins({
        MOBILE_AUTH_DEV_RETURN_URLS:
          "exp://192.168.1.200:8081, https://x.on.expo.app ,basura,exps://t.on.expo.app",
      }),
    ).toEqual(["exp://192.168.1.200:8081", "exps://t.on.expo.app"]);
  });

  it("toma solo el host exacto del archivo del túnel de Expo", () => {
    const directory = mkdtempSync(join(tmpdir(), "tunnel-"));
    try {
      const file = join(directory, "tunnel-url");
      writeFileSync(file, "https://abc-123.on.expo.app\n");
      expect(getMobileDevReturnOrigins({ EXPO_TUNNEL_FILE: file })).toEqual([
        "exp://abc-123.on.expo.app",
      ]);
      writeFileSync(file, "https://example.com");
      expect(getMobileDevReturnOrigins({ EXPO_TUNNEL_FILE: file })).toEqual([]);
      expect(
        getMobileDevReturnOrigins({
          EXPO_TUNNEL_FILE: join(directory, "no-existe"),
        }),
      ).toEqual([]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
