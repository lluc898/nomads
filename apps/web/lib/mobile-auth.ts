import {
  deleteMobileSession,
  getUserByMobileSession,
} from "@viajeroshub/database";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

import { getDatabase } from "@/lib/database";

export const MOBILE_SESSION_DAYS = 30;

export function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function createOpaqueToken() {
  return randomBytes(32).toString("base64url");
}

export function isValidPkceChallenge(value: string) {
  return /^[a-f0-9]{64}$/.test(value);
}

/** Destino de la app oficial (build propia): el único aceptado por defecto. */
const OFFICIAL_RETURN_URL = "viajeroshub://auth/callback";
/** Ruta que Expo Go añade a la dirección de su servidor de desarrollo. */
const EXPO_GO_CALLBACK_PATH = "/--/auth/callback";
const EXPO_TUNNEL_URL =
  /^https:\/\/([a-z0-9.-]+\.(?:on\.expo\.app|boltexpo\.dev))$/;

function expoOrigin(url: URL) {
  return `${url.protocol}//${url.host}`;
}

/**
 * Servidores de Expo Go a los que se puede devolver el código, solo en
 * despliegues de pruebas que lo configuran de forma explícita:
 * - MOBILE_AUTH_DEV_RETURN_URLS: lista separada por comas de orígenes exactos
 *   `exp://host[:puerto]` o `exps://host[:puerto]`.
 * - EXPO_TUNNEL_FILE: el archivo con la URL del túnel de Expo que ya usa /expo;
 *   solo cuenta el host exacto que contiene, con `exp://` y `exps://`.
 * Si no hay ninguna de las dos, solo se acepta la app oficial.
 */
export function getMobileDevReturnOrigins(
  env: Record<string, string | undefined> = process.env,
) {
  const origins: string[] = [];
  for (const entry of (env.MOBILE_AUTH_DEV_RETURN_URLS ?? "").split(",")) {
    try {
      const url = new URL(entry.trim());
      if (["exp:", "exps:"].includes(url.protocol) && url.host)
        origins.push(expoOrigin(url));
    } catch {
      // Una entrada mal escrita no permite nada.
    }
  }
  if (env.EXPO_TUNNEL_FILE) {
    try {
      const tunnel = readFileSync(env.EXPO_TUNNEL_FILE, "utf8")
        .trim()
        .match(EXPO_TUNNEL_URL);
      // El túnel se sirve por HTTPS y Linking.createURL de Expo Go genera
      // `exps://` en ese caso, así que se aceptan ambos esquemas para el mismo
      // host exacto.
      if (tunnel?.[1])
        origins.push(`exp://${tunnel[1]}`, `exps://${tunnel[1]}`);
    } catch {
      // Sin túnel disponible no se acepta ninguno.
    }
  }
  return origins;
}

export function getSafeMobileReturnUrl(
  value: string | null,
  devOrigins: readonly string[] = getMobileDevReturnOrigins(),
) {
  if (!value || value.length > 1_000) return null;

  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash) return null;
    if (value === OFFICIAL_RETURN_URL) return url;
    if (
      ["exp:", "exps:"].includes(url.protocol) &&
      url.pathname === EXPO_GO_CALLBACK_PATH &&
      devOrigins.includes(expoOrigin(url))
    ) {
      return url;
    }
  } catch {
    return null;
  }

  return null;
}

export function getBearerToken(request: Request) {
  const authorization = request.headers.get("authorization");
  const match = authorization?.match(/^Bearer ([A-Za-z0-9_-]{40,100})$/);
  return match?.[1] ?? null;
}

export async function requireMobileAuth(request: Request) {
  const token = getBearerToken(request);
  if (!token) return null;
  const user = await getUserByMobileSession(getDatabase(), sha256(token));
  if (!user) return null;
  const { mobileSessionId, ...profile } = user;
  return { token, user: profile, mobileSessionId };
}

export async function revokeMobileAuth(request: Request) {
  const token = getBearerToken(request);
  if (token) {
    await deleteMobileSession(getDatabase(), sha256(token));
  }
}
