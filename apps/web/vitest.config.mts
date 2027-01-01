import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  oxc: {
    jsx: { runtime: "automatic" },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // `server-only` lo resuelve Next; fuera de Next no hace falta.
      "server-only": fileURLToPath(
        new URL("./test/mocks/server-only.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    // Arrancar PostgreSQL en memoria y migrar puede tardar en CI.
    hookTimeout: 60_000,
  },
});
