import { expect, test, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * TB-03. The strips appear on hover, outside the table, so this needs real
 * layout and a real mouse.
 */

const strip = (page: Page, edge: 'row' | 'column' | 'both') =>
	page.locator(`.blockleaf-table-edge[data-edge="${edge}"]`);

/** A fresh 3×3 table, with the caret then moved out of it. */
const openTable = async (page: Page, query = '') => {
	await page.goto(`/${query}`);
	await page.locator(EDITOR).click();
	await page.keyboard.press('ControlOrMeta+Alt+t');
	await expect(page.locator(`${EDITOR} table`)).toBeVisible();
};

const shape = (page: Page) =>
	page.evaluate((selector) => {
		const table = document.querySelector<HTMLTableElement>(
			`${selector} table`
		);
		return {
			rows: table?.rows.length ?? 0,
			columns: table?.rows[0]?.cells.length ?? 0
		};
	}, EDITOR);

/** Moves the mouse over the table's middle. */
const hoverTable = async (page: Page) => {
	const box = await page.locator(`${EDITOR} table`).boundingBox();
	if (!box) throw new Error('no table box');
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	return box;
};

test.describe('adding a row or column from the table edge', () => {
	test('the strips show while the mouse is over the table', async ({
		page
	}) => {
		await openTable(page);
		await page.mouse.move(5, 5);
		await expect(strip(page, 'row')).toHaveCSS('opacity', '0');
		await hoverTable(page);
		await expect(strip(page, 'row')).toHaveCSS('opacity', '1');
		await expect(strip(page, 'column')).toHaveCSS('opacity', '1');
		await page.mouse.move(5, 5);
		await expect(strip(page, 'row')).toHaveCSS('opacity', '0');
	});

	test('one click on the bottom strip adds a row', async ({ page }) => {
		await openTable(page);
		await page.keyboard.type('kept');
		const table = await hoverTable(page);
		// Straight down from the table onto the strip.
		await page.mouse.move(table.x + 20, table.y + table.height - 2);
		await strip(page, 'row').click();
		expect(await shape(page)).toEqual({ rows: 4, columns: 3 });
		// The caret did not move, so typing carries on where it was.
		await page.keyboard.type('!');
		await expect(page.locator(`${EDITOR} th`).first()).toHaveText('kept!');
	});

	test('the end strip adds a column, the corner adds both', async ({
		page
	}) => {
		await openTable(page);
		await hoverTable(page);
		await strip(page, 'column').click();
		expect(await shape(page)).toEqual({ rows: 3, columns: 4 });
		await hoverTable(page);
		await strip(page, 'both').click();
		expect(await shape(page)).toEqual({ rows: 4, columns: 5 });
		await page.keyboard.press('ControlOrMeta+z');
		expect(await shape(page)).toEqual({ rows: 3, columns: 4 });
	});

	test('the strips work on a table the caret is not in', async ({ page }) => {
		await openTable(page);
		// Out of the table, into the paragraph after it.
		await page.locator(`${EDITOR} p`).last().click();
		await hoverTable(page);
		await strip(page, 'row').click();
		expect(await shape(page)).toEqual({ rows: 4, columns: 3 });
	});

	test('in a right-to-left table, the column strip is on the left', async ({
		page
	}) => {
		await openTable(page, '?rtl');
		const table = await hoverTable(page);
		const box = await strip(page, 'column').boundingBox();
		if (!box) throw new Error('no strip box');
		expect(box.x + box.width).toBeLessThanOrEqual(table.x + 1);
	});
});
