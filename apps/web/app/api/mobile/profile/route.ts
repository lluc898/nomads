import { revalidatePath } from "next/cache";
import { mobileProfileSchema } from "@viajeroshub/shared";

import { requireMobileAuth } from "@/lib/mobile-auth";
import { readMultipartFormData } from "@/lib/http/read-body";
import { saveProfile } from "@/lib/profile/save-profile";
import {
  checkRateLimit,
  RATE_LIMIT_KEYS,
  RATE_LIMITS,
  rateLimitKey,
  rateLimitResponse,
} from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const authentication = await requireMobileAuth(request);
  if (!authentication) return unauthorized();
  return profileResponse(authentication.user);
}

export async function PATCH(request: Request) {
  const authentication = await requireMobileAuth(request);
  if (!authentication) return unauthorized();
  const rate = checkRateLimit(
    rateLimitKey(RATE_LIMIT_KEYS.profileUpdate, authentication.user.id),
    RATE_LIMITS.profileUpdate,
  );
  if (!rate.allowed) return rateLimitResponse(rate.retryAfter);

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("multipart/form-data")) {
    return Response.json({ message: "Formato no válido." }, { status: 415 });
  }

  const formData = await readMultipartFormData(request);
  if (!formData.ok) return formData.response;
  const result = await saveProfile(authentication.user.id, formData.value);
  if (!result.ok) {
    return Response.json(
      { message: result.message, errors: result.errors },
      { status: result.status },
    );
  }

  revalidatePath("/perfil");
  revalidatePath(`/viajeros/${result.profile.username}`);
  return profileResponse({
    ...authentication.user,
    ...result.profile,
  });
}

function profileResponse(profile: {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  username: string | null;
  instagramUrl: string | null;
}) {
  return Response.json(
    mobileProfileSchema.parse({
      ...profile,
      profileComplete: Boolean(profile.username && profile.image),
    }),
    { headers: { "Cache-Control": "no-store" } },
  );
}

function unauthorized() {
  return Response.json({ message: "La sesión ha caducado." }, { status: 401 });
}
