const DEFAULT_JSON_BODY_LIMIT = 16 * 1024;
const DEFAULT_FORM_BODY_LIMIT = 16 * 1024;
const TRIP_JSON_BODY_LIMIT = 256 * 1024;
const PROFILE_MULTIPART_BODY_LIMIT = 6 * 1024 * 1024;

type BodyReadResult<T> =
  { ok: true; value: T } | { ok: false; response: Response };

export async function readJsonBody(
  request: Request,
  maxBytes = DEFAULT_JSON_BODY_LIMIT,
): Promise<BodyReadResult<unknown>> {
  const body = await readRequestBody(request, maxBytes);
  if (!body.ok) return body;

  try {
    return {
      ok: true,
      value: JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(body.value),
      ) as unknown,
    };
  } catch {
    return { ok: false, response: badRequest() };
  }
}

/** Reads multipart/form-data or application/x-www-form-urlencoded within a byte limit. */
export async function readFormData(
  request: Request,
  maxBytes = DEFAULT_FORM_BODY_LIMIT,
): Promise<BodyReadResult<FormData>> {
  return readFormDataWithLimit(request, maxBytes);
}

export async function readMultipartFormData(
  request: Request,
  maxBytes = PROFILE_MULTIPART_BODY_LIMIT,
): Promise<BodyReadResult<FormData>> {
  return readFormDataWithLimit(request, maxBytes);
}

async function readFormDataWithLimit(
  request: Request,
  maxBytes: number,
): Promise<BodyReadResult<FormData>> {
  const body = await readRequestBody(request, maxBytes);
  if (!body.ok) return body;

  try {
    // readRequestBody allocates an exact-sized Uint8Array with an ArrayBuffer.
    const response = new Response(body.value.buffer as ArrayBuffer, {
      headers: { "Content-Type": request.headers.get("content-type") ?? "" },
    });
    return { ok: true, value: await response.formData() };
  } catch {
    return { ok: false, response: badRequest() };
  }
}

async function readRequestBody(
  request: Request,
  maxBytes: number,
): Promise<BodyReadResult<Uint8Array>> {
  const contentLength = request.headers.get("content-length");
  if (
    contentLength &&
    /^\d+$/.test(contentLength) &&
    Number(contentLength) > maxBytes
  ) {
    return { ok: false, response: tooLarge() };
  }

  if (!request.body) return { ok: true, value: new Uint8Array() };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        return { ok: false, response: tooLarge() };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, response: badRequest() };
  } finally {
    await reader.cancel().catch(() => undefined);
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, value: bytes };
}

function badRequest() {
  return Response.json({ message: "Solicitud no válida." }, { status: 400 });
}

function tooLarge() {
  return Response.json(
    { message: "El cuerpo de la solicitud es demasiado grande." },
    { status: 413 },
  );
}

export const requestBodyLimits = {
  defaultJson: DEFAULT_JSON_BODY_LIMIT,
  defaultForm: DEFAULT_FORM_BODY_LIMIT,
  tripJson: TRIP_JSON_BODY_LIMIT,
  profileMultipart: PROFILE_MULTIPART_BODY_LIMIT,
} as const;
