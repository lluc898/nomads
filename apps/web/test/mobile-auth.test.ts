import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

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
        "exps://abc-123.on.expo.app",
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

describe("Expo Go con el túnel HTTPS de pruebas", () => {
  // Linking.createURL de Expo Go devuelve `exps://` cuando el servidor de
  // desarrollo se sirve por HTTPS, como el túnel boltexpo.dev (issue #118).
  const host = "viajeroshub-b3427f4329.boltexpo.dev";
  const expoGoReturn = `exps://${host}/--/auth/callback`;
  let origins: string[];

  beforeAll(() => {
    const directory = mkdtempSync(join(tmpdir(), "tunnel-"));
    try {
      const file = join(directory, "tunnel-url");
      writeFileSync(file, `https://${host}\n`);
      origins = getMobileDevReturnOrigins({ EXPO_TUNNEL_FILE: file });
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("acepta el returnTo exps:// y el exp:// del túnel actual", () => {
    expect(getSafeMobileReturnUrl(expoGoReturn, origins)?.toString()).toBe(
      expoGoReturn,
    );
    expect(
      getSafeMobileReturnUrl(`exp://${host}/--/auth/callback`, origins),
    ).not.toBeNull();
  });

  it.each([
    `exps://otro.boltexpo.dev/--/auth/callback`,
    `exps://${host}:443/--/auth/callback`,
    `exps://${host}.example.com/--/auth/callback`,
    `exps://${host}/--/otra/ruta`,
    `exps://${host}/--/auth/callback?code=x`,
    `exps://${host}/--/auth/callback#x`,
    `exps://usuario@${host}/--/auth/callback`,
    `https://${host}/--/auth/callback`,
  ])("sigue rechazando %s", (value) => {
    expect(getSafeMobileReturnUrl(value, origins)).toBeNull();
  });

  it("no acepta exps:// de un origen no configurado", () => {
    expect(getSafeMobileReturnUrl(expoGoReturn, [])).toBeNull();
    expect(
      getSafeMobileReturnUrl(expoGoReturn, ["exp://192.168.1.200:8081"]),
    ).toBeNull();
  });
});
