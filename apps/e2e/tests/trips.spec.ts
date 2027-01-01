import { expect, t, test } from "./fixtures";

test.describe("filtros activos sin JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("cada chip quita solo su filtro y conserva la búsqueda", async ({
    page,
  }) => {
    const search =
      "origen=country%3AES&destino=anywhere&departureDate=2028-05-04&returnDate=2028-05-09";
    await page.goto(`/buscar?${search}&precioMin=100&expirados=true`);

    const price = page.getByRole("link", {
      name: t("filterRemove", {
        name: `${t("filterPrice")} (${t("filterMin")}) 100`,
      }),
    });
    const expired = page.getByRole("link", {
      name: t("filterRemove", { name: t("filterIncludeExpired") }),
    });

    await expect(price).toBeVisible();
    await expect(expired).toBeVisible();
    const priceTarget = await price.boundingBox();
    expect(priceTarget?.width).toBeGreaterThanOrEqual(44);
    expect(priceTarget?.height).toBeGreaterThanOrEqual(44);

    await price.click();
    await expect(page).toHaveURL(`/buscar?${search}&expirados=true`);
    await expect(price).toHaveCount(0);
    await expect(expired).toBeVisible();

    await expired.click();
    await expect(page).toHaveURL(`/buscar?${search}`);
    await expect(expired).toHaveCount(0);
  });
});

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

test("un viaje inexistente responde con 404 y muestra enlaces útiles", async ({
  page,
}) => {
  const response = await page.goto("/viajes/slug-inexistente");

  expect(response?.status()).toBe(404);
  await expect(page.getByRole("banner")).toBeVisible();
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { level: 1, name: t("tripNotFound") }),
  ).toBeVisible();
  await expect(
    main.getByRole("link", { name: t("navExplore") }),
  ).toHaveAttribute("href", "/buscar");
  await expect(
    main.getByRole("link", { name: t("navCreate") }),
  ).toHaveAttribute("href", "/crear");
});

test("Mis viajes sin sesión responde con una redirección real", async ({
  page,
}) => {
  const initialResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/mis-viajes",
  );
  await page.goto("/mis-viajes");

  expect((await initialResponse).status()).toBe(307);
  await expect(page).toHaveURL(/\/acceso$/);
});
