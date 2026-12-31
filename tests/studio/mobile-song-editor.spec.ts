import { expect, test } from "@playwright/test";

import { DEMO_ORG_SLUG } from "../helpers/urls";

test("Studio song editor switches panes and fits phone widths", async ({ page }) => {
  await page.goto("/demo");
  await page.waitForURL(new RegExp(`/${DEMO_ORG_SLUG}/folders`), { timeout: 60_000 });
  await page.locator('[data-tour="nav-library"], [data-testid="nav-library"]').click();
  await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/songs`));

  await page.setViewportSize({ width: 320, height: 740 });
  await page
    .getByRole("button", { name: /open editor|abrir editor/i })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/${DEMO_ORG_SLUG}/songs/[^/]+`));

  const editorPane = page.locator('[data-tour="song-editor"]');
  const previewPane = page.locator('[data-tour="song-preview"]');
  const editModeButton = page.getByTestId("song-mode-editor");
  const viewModeButton = page.getByTestId("song-mode-view");

  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 740 });
    await expect(editModeButton).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: /save|guardar|salvar/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /print|imprimir/i })).toBeVisible();

    await viewModeButton.click();
    await expect(editorPane).toBeHidden();
    await expect(previewPane).toBeVisible();
    await editModeButton.click();
    await expect(editorPane).toBeVisible();
    await expect(previewPane).toBeHidden();

    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      ),
    ).toBe(false);
  }
});
