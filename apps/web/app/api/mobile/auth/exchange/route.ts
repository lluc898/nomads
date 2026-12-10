import {
  deleteExpiredMobileAuthData,
  exchangeMobileAuthCode,
} from "@viajeroshub/database";
import {
  mobileAuthExchangeResponseSchema,
  mobileAuthExchangeSchema,
} from "@viajeroshub/shared";

import { getDatabase } from "@/lib/database";
import { readJsonBody } from "@/lib/http/read-body";
import {
  createOpaqueToken,
  MOBILE_SESSION_DAYS,
  sha256,
} from "@/lib/mobile-auth";
import {
  checkRateLimit,
  RATE_LIMITS,
  rateLimitKey,
  rateLimitResponse,
  trustedClientIp,
} from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const rate = checkRateLimit(
    rateLimitKey(
      "POST /api/mobile/auth/exchange",
      trustedClientIp(request.headers),
    ),
    RATE_LIMITS.mobileAuthExchange,
  );
  if (!rate.allowed) return rateLimitResponse(rate.retryAfter);
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = mobileAuthExchangeSchema.safeParse(body.value);
  if (!parsed.success) {
    return Response.json({ message: "Solicitud no válida." }, { status: 400 });
  }

  const token = createOpaqueToken();
  const userId = await exchangeMobileAuthCode(getDatabase(), {
    codeHash: sha256(parsed.data.code),
    pkceChallenge: sha256(parsed.data.verifier),
    tokenHash: sha256(token),
    sessionExpiresAt: new Date(
      Date.now() + MOBILE_SESSION_DAYS * 24 * 60 * 60 * 1_000,
    ),
  });

  if (!userId) {
    return Response.json(
      { message: "El enlace ha caducado o ya se ha utilizado." },
      { status: 401 },
    );
  }

  // Limpieza de lo caducado: si falla, el acceso sigue adelante.
  await deleteExpiredMobileAuthData(getDatabase()).catch((error: unknown) =>
    console.warn("Mobile auth cleanup failed", error),
  );

  return Response.json(
    mobileAuthExchangeResponseSchema.parse({
      token,
      expiresInDays: MOBILE_SESSION_DAYS,
    }),
  );
}
