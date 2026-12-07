import { expect, t, test } from "./fixtures";

test("inicio muestra el contenido principal y lleva a explorar viajes", async ({
  page,
  isMobile,
}) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    t("homeTitle"),
  );
  await expect(page.getByRole("heading", { name: t("forming") })).toBeVisible();

  if (isMobile) await page.getByLabel(t("navAccount")).click();
  const navigation = page.getByRole("navigation", {
    name: t(isMobile ? "mobileNavigation" : "mainNavigation"),
  });
  await navigation.getByRole("link", { name: t("navExplore") }).click();

  await expect(page).toHaveURL(/\/buscar$/);
});

test("cómo funciona lleva a su sección de la portada", async ({ page }) => {
  await page.goto("/como-funciona");

  await expect(page).toHaveURL(/\/#como-funciona$/);
  await expect(
    page.getByRole("heading", { name: t("howTitle") }),
  ).toBeInViewport();
});

for (const path of ["/crear", "/perfil"]) {
  test(`sin sesión, ${path} redirige a la página de acceso`, async ({
    page,
  }) => {
    await page.goto(path);

    await expect(page).toHaveURL(/\/acceso$/);
    await expect(
      page.getByRole("heading", { name: `${t("navSignIn")} · ViajerosHub` }),
    ).toBeVisible();
  });
}
