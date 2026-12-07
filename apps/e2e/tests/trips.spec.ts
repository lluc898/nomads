import { expect, t, test } from "./fixtures";

test("buscar muestra viajes o el estado vacío", async ({ page }) => {
  await page.goto("/buscar");

  await expect(
    page.getByRole("heading", { level: 1, name: t("searchTrips") }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("heading", { name: t("availableTrips") })
      .or(page.getByRole("heading", { name: t("noTripsYet") })),
  ).toBeVisible();
});

test("una búsqueda muestra sus resultados o que no los hay", async ({
  page,
}) => {
  await page.goto("/buscar?destino=anywhere");

  await expect(
    page.getByRole("heading", { level: 1, name: t("yourTripOptions") }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("heading", { name: t("availableTrips") })
      .or(page.getByRole("heading", { name: t("noTripsRoute") })),
  ).toBeVisible();
});

test("un viaje público se abre desde el listado", async ({ page }) => {
  await page.goto("/buscar");
  await expect(
    page.getByRole("heading", { level: 1, name: t("searchTrips") }),
  ).toBeVisible();

  const publicCards = page
    .getByRole("article")
    .filter({ has: page.getByText(t("public"), { exact: true }) });
  test.skip(
    (await publicCards.count()) === 0,
    "No hay viajes públicos en la primera página del listado.",
  );

  const card = publicCards.first();
  const title = await card.getByRole("heading").innerText();
  await card.getByRole("link", { name: t("viewTrip") }).click();

  await expect(page).toHaveURL(/\/viajes\/[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: t("description") }),
  ).toBeVisible();
});
