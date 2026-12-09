import { deleteMobileSessionsForUser } from "@viajeroshub/database";

import { getDatabase } from "@/lib/database";
import { requireMobileAuth } from "@/lib/mobile-auth";

/** Cierra todas las sesiones de la app del usuario del token, incluida esta. */
export async function POST(request: Request) {
  const authentication = await requireMobileAuth(request);
  if (!authentication) {
    return Response.json(
      { message: "La sesión ha caducado." },
      { status: 401 },
    );
  }
  await deleteMobileSessionsForUser(getDatabase(), authentication.user.id);
  return new Response(null, { status: 204 });
}
