import { createMobileAuthCode } from "@viajeroshub/database";

import { auth } from "@/auth";
import { getDatabase } from "@/lib/database";
import { readFormData, requestBodyLimits } from "@/lib/http/read-body";
import {
  createOpaqueToken,
  getSafeMobileReturnUrl,
  isValidPkceChallenge,
  sha256,
} from "@/lib/mobile-auth";

function accessPage(request: Request, returnTo: URL, challenge: string) {
  const accessUrl = new URL("/movil/acceso", new URL(request.url).origin);
  accessUrl.searchParams.set("returnTo", returnTo.toString());
  accessUrl.searchParams.set("challenge", challenge);
  return new Response(null, {
    status: 303,
    headers: { Location: accessUrl.toString(), "Cache-Control": "no-store" },
  });
}

/** Un enlace nunca emite un código: lleva a la pantalla de confirmación. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const returnTo = getSafeMobileReturnUrl(params.get("returnTo"));
  const challenge = params.get("challenge") ?? "";
  if (!returnTo || !isValidPkceChallenge(challenge)) {
    return new Response("Solicitud móvil no válida.", { status: 400 });
  }
  return accessPage(request, returnTo, challenge);
}

/** El formulario de confirmación del mismo sitio es lo único que emite el código. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return new Response("Solicitud no permitida.", { status: 403 });
  }
  const formResult = await readFormData(request, requestBodyLimits.defaultForm);
  if (!formResult.ok) return formResult.response;
  const form = formResult.value;
  const returnTo = getSafeMobileReturnUrl(
    typeof form.get("returnTo") === "string"
      ? (form.get("returnTo") as string)
      : null,
  );
  const challenge =
    typeof form.get("challenge") === "string"
      ? (form.get("challenge") as string)
      : "";
  if (!returnTo || !isValidPkceChallenge(challenge)) {
    return new Response("Solicitud móvil no válida.", { status: 400 });
  }

  const session = await auth();
  if (!session?.user?.id) return accessPage(request, returnTo, challenge);

  const code = createOpaqueToken();
  await createMobileAuthCode(getDatabase(), {
    codeHash: sha256(code),
    userId: session.user.id,
    pkceChallenge: challenge,
    expiresAt: new Date(Date.now() + 5 * 60 * 1_000),
  });
  returnTo.searchParams.set("code", code);
  // 303: el navegador sigue con un GET y no repite el POST.
  return new Response(null, {
    status: 303,
    headers: { Location: returnTo.toString(), "Cache-Control": "no-store" },
  });
}

/** Mismo criterio que las Server Actions de Next: el origen debe ser este host. */
function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") === "same-origin";
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return Boolean(host) && new URL(origin).host === host;
  } catch {
    return false;
  }
}
