import { test as base, expect } from "@playwright/test";
import { translate, type TranslationKey } from "@viajeroshub/shared";

export const t = (
  key: TranslationKey,
  values?: Record<string, string | number>,
) => translate("es", key, values);

export const test = base.extend<{ readOnly: void }>({
  // Se aplica a todos los tests: fija el idioma (la web lo deduce por IP) y
  // corta cualquier petición que pudiera escribir datos en el entorno.
  readOnly: [
    async ({ context, baseURL }, use) => {
      await context.addCookies([
        { name: "viajeroshub_locale", value: "es", url: baseURL! },
      ]);
      const writes: string[] = [];
      await context.route("**/*", (route) => {
        const request = route.request();
        if (["GET", "HEAD", "OPTIONS"].includes(request.method()))
          return route.continue();
        writes.push(`${request.method()} ${request.url()}`);
        return route.abort();
      });
      await use();
      expect(writes, "los E2E son de solo lectura").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
