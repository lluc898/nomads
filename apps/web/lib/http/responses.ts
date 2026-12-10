import { NextResponse } from "next/server";
import { apiErrorText, type ApiErrorCode } from "@viajeroshub/shared";

export function apiError(
  code: ApiErrorCode,
  status: number,
  options: {
    message?: string;
    errors?: unknown;
    extra?: Record<string, unknown>;
    headers?: HeadersInit;
  } = {},
) {
  const { message, errors, extra, headers } = options;
  return NextResponse.json(
    {
      ...extra,
      message: message ?? apiErrorText("es", code),
      code,
      ...(errors === undefined ? {} : { errors }),
    },
    { status, headers },
  );
}

export function unauthorized(code: ApiErrorCode = "unauthorized") {
  return apiError(code, 401, {
    message:
      code === "session_expired" ? "La sesión ha caducado." : "No autorizado.",
  });
}

export function noStore() {
  return { headers: { "Cache-Control": "private, no-store" } };
}
