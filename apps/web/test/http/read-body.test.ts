import { describe, expect, it } from "vitest";

import { readJsonBody } from "@/lib/http/read-body";

describe("readJsonBody", () => {
  it.each([undefined, "1"] as const)(
    "cancela el stream al cruzar el límite con Content-Length %s",
    async (contentLength) => {
      let cancelled = false;
      let chunksRead = 0;
      const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
          chunksRead += 1;
          controller.enqueue(new Uint8Array(8));
        },
        cancel() {
          cancelled = true;
        },
      });
      const request = new Request("http://localhost", {
        method: "POST",
        headers: contentLength
          ? { "content-length": contentLength }
          : undefined,
        body: stream,
        // Node requires duplex for a streamed request body.
        duplex: "half",
      } as RequestInit & { duplex: "half" });

      const result = await readJsonBody(request, 12);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.response.status).toBe(413);
      expect(cancelled).toBe(true);
      expect(chunksRead).toBe(2);
    },
  );
});
