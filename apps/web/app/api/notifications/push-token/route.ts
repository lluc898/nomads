import { registerPushDevice, removePushDevice } from "@viajeroshub/database";
import { pushTokenInputSchema } from "@viajeroshub/shared";

import { getDatabase } from "@/lib/database";
import { readJsonBody } from "@/lib/http/read-body";
import { getBearerToken, requireMobileAuth } from "@/lib/mobile-auth";
import { authenticatedUserId } from "@/lib/request-auth";

export async function POST(request: Request) {
  if (!getBearerToken(request)) return mobileSessionRequired();
  const session = await requireMobileAuth(request);
  if (!session) return unauthorized();
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = pushTokenInputSchema.safeParse(body.value);
  if (!parsed.success)
    return Response.json({ message: "Token no válido." }, { status: 400 });
  await registerPushDevice(getDatabase(), {
    userId: session.user.id,
    mobileSessionId: session.mobileSessionId,
    ...parsed.data,
  });
  return new Response(null, { status: 204 });
}

export async function DELETE(request: Request) {
  const userId = await authenticatedUserId(request);
  if (!userId) return unauthorized();
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const payload = body.value as {
    token?: unknown;
  } | null;
  if (
    typeof payload?.token !== "string" ||
    payload.token.length < 10 ||
    payload.token.length > 255
  )
    return Response.json({ message: "Token no válido." }, { status: 400 });
  await removePushDevice(getDatabase(), userId, payload.token);
  return new Response(null, { status: 204 });
}

function unauthorized() {
  return Response.json({ message: "No autorizado." }, { status: 401 });
}

function mobileSessionRequired() {
  return Response.json(
    { message: "Se requiere una sesión móvil activa." },
    { status: 401 },
  );
}
