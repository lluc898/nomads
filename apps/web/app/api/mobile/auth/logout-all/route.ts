import { deleteMobileSessionsForUser } from "@viajeroshub/database";

import { getDatabase } from "@/lib/database";
import { requireMobileAuth } from "@/lib/mobile-auth";
import { unauthorized } from "@/lib/http/responses";

/** Cierra todas las sesiones de la app del usuario del token, incluida esta. */
export async function POST(request: Request) {
  const authentication = await requireMobileAuth(request);
  if (!authentication) return unauthorized("session_expired");
  await deleteMobileSessionsForUser(getDatabase(), authentication.user.id);
  return new Response(null, { status: 204 });
}
