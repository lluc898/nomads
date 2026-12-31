import type { TravelLocation } from "@viajeroshub/shared";

import { expect, t, test } from "./fixtures";

const france: TravelLocation = {
  id: "country:FR",
  kind: "country",
  name: "Francia",
  subtitle: "País",
  code: "FR",
  countryCode: "FR",
};

test("muestra un error de ubicaciones y permite repetir la consulta", async ({
  page,
  isMobile,
}) => {
  const requests: string[] = [];
  await page.route("**/api/locations?*", async (route) => {
    requests.push(route.request().url());
    if (requests.length === 1) {
      await route.fulfill({ status: 500, json: {} });
    } else {
      await route.fulfill({ json: [france] });
    }
  });
  await page.goto("/");

  const origin = page.getByRole("combobox", { name: t("from") });
  await origin.fill("Fran");
  const announcement = page
    .getByRole("status")
    .filter({ hasText: t("locationsError") });
  await expect(announcement).toHaveAttribute("aria-live", "polite");
  await expect(page.getByText(t("noLocations"), { exact: true })).toHaveCount(
    0,
  );

  const retry = page.getByRole("button", { name: t("retry") });
  await expect(retry).toBeVisible();
  if (isMobile) {
    await retry.tap();
  } else {
    await origin.press("Tab");
    await expect(retry).toBeFocused();
    await page.keyboard.press("Enter");
  }

  await expect(page.getByRole("option", { name: /Francia/ })).toBeVisible();
  await expect(
    page.getByText(t("locationsError"), { exact: true }),
  ).toHaveCount(0);
  expect(requests).toHaveLength(2);
  expect(new URL(requests[0]!).searchParams.get("q")).toBe("Fran");
  expect(requests[1]).toBe(requests[0]);
});

test("muestra el estado vacío cuando la búsqueda se completa sin resultados", async ({
  page,
}) => {
  await page.route("**/api/locations?*", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/");

  await page.getByRole("combobox", { name: t("from") }).fill("zzz");

  await expect(
    page.getByRole("status").filter({ hasText: t("noLocations") }),
  ).toHaveCount(1);
  await expect(
    page.getByText(t("noLocations"), { exact: true }).last(),
  ).toBeVisible();
  await expect(
    page.getByText(t("locationsError"), { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: t("retry") })).toHaveCount(0);
});
