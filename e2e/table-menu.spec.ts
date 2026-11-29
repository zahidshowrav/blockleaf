import { expect, test } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * A table's row and column menus close when the reader clicks anywhere
 * else, as every other menu in the editor does.
 */
test('a click outside a table menu closes it', async ({ page }) => {
	await page.goto('/');
	await page.locator(EDITOR).click();
	await page.keyboard.type('||| ');
	await expect(page.locator(`${EDITOR} table`)).toBeVisible();

	const handle = page.locator(
		'.blockleaf-table-controls__handle[data-axis="row"]'
	);
	await handle.click();
	const menu = page.getByRole('menu', { name: 'Row actions' });
	await expect(menu).toBeVisible();

	await page.locator('.sandbox__bar h1').click();
	await expect(menu).toHaveCount(0);

	// The handle still opens it again.
	await page.locator(`${EDITOR} td`).first().click();
	await handle.click();
	await expect(menu).toBeVisible();
	// A click in the document closes it too.
	await page.locator(`${EDITOR} td`).last().click();
	await expect(menu).toHaveCount(0);
});
