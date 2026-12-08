import { expect, t, test } from "./fixtures";

test("el menú móvil se cierra al pulsar fuera, con Escape y al navegar", async ({
  page,
  isMobile,
}) => {
  test.skip(
    !isMobile,
    "el menú hamburguesa solo existe en pantallas estrechas",
  );
  await page.goto("/");
  const toggle = page.getByLabel(t("navAccount"));
  const menu = page.getByRole("navigation", { name: t("mobileNavigation") });
  const language = page.getByRole("combobox", { name: t("language") });
  // Antes de hidratar, `<details>` abre pero aún no escucha los clics de fuera.
  await page.waitForLoadState("networkidle");

  await toggle.click();
  // Sin abrir el desplegable nativo, que se quedaría con el siguiente Escape.
  await language.dispatchEvent("pointerdown");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(toggle).toBeFocused();

  await toggle.click();
  const { height, width } = page.viewportSize()!;
  await page.mouse.click(width / 2, height - 5);
  await expect(menu).toBeHidden();

  await toggle.click();
  await menu.getByRole("link", { name: t("navSignIn") }).click();
  await expect(menu).toBeHidden();
});
