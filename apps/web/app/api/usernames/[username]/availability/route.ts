import { isUsernameAvailable } from "@viajeroshub/database";
import {
  usernameAvailabilitySchema,
  usernameSchema,
} from "@viajeroshub/shared";

import { getDatabase } from "@/lib/database";
import { apiError } from "@/lib/http/responses";
import {
  checkRateLimit,
  RATE_LIMITS,
  rateLimitKey,
  rateLimitResponse,
  trustedClientIp,
} from "@/lib/rate-limit";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ username: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const rate = checkRateLimit(
    rateLimitKey(
      "GET /api/usernames/:username/availability",
      trustedClientIp(request.headers),
    ),
    RATE_LIMITS.usernameAvailability,
  );
  if (!rate.allowed) return rateLimitResponse(rate.retryAfter);
  const result = usernameSchema.safeParse((await params).username);

  if (!result.success) {
    return apiError("invalid_username", 400, {
      extra: { available: false, valid: false },
    });
  }

  const availability = usernameAvailabilitySchema.parse({
    available: await isUsernameAvailable(getDatabase(), result.data),
  });

  return Response.json({
    ...availability,
    valid: true,
  });
}
