// SPDX-License-Identifier: AGPL-3.0-only
import { expect, type Page } from "@playwright/test";

/** Navigates to a SaaS route and waits until React has hydrated the page. */
export async function gotoApp(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect
    .poll(() => page.locator("html").getAttribute("data-hydrated"))
    .toBe("true");
}
