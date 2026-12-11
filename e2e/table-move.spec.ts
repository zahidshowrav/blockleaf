import { expect, test, type Locator, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * TB-02. Dragging a row or column by its handle is pointer work over real
 * table layout, which jsdom does not have.
 */

const ROW_HANDLE = '.blockleaf-table-controls__handle[data-axis="row"]';
const COLUMN_HANDLE = '.blockleaf-table-controls__handle[data-axis="column"]';
const DROP = '.blockleaf-table-controls__drop';

/** A 3×3 table holding a1 to c3, with the caret in `caret`. */
/**
 * Waits until the editor has the caret in the cell named like `b2`. A click
 * moves the browser's caret at once, but the editor reads it a moment later;
 * a shortcut pressed before that acts on the cell it was in.
 */
const caretIn = async (page: Page, name: string) => {
	const row = 'abc'.indexOf(name[0] ?? '') + 1;
	await expect(
		page.getByRole('status').filter({ hasText: /^Row \d/ })
	).toHaveText(`Row ${row} of 3, column ${name.slice(1)} of 3`);
};

const openTable = async (page: Page, caret: string, query = '') => {
	await page.goto(`/${query}`);
	await page.locator(EDITOR).click();
	await page.keyboard.press('ControlOrMeta+Alt+t');
	await expect(page.locator(`${EDITOR} table`)).toBeVisible();
	await page.locator(`${EDITOR} th`).first().click();
	const names = ['a', 'b', 'c'].flatMap((r) => [1, 2, 3].map((c) => r + c));
	for (const [index, name] of names.entries()) {
		if (index > 0) await page.keyboard.press('Tab');
		await page.keyboard.type(name);
	}
	await cellWith(page, caret).click();
	await caretIn(page, caret);
	await page.keyboard.press('End');
	// The controls follow the selection a frame later, and the menu
	// shortcuts are theirs: wait until they are up.
	await expect(page.locator(ROW_HANDLE)).toBeVisible();
	await expect(page.locator(COLUMN_HANDLE)).toBeVisible();
};

/** The table's text, row by row, as drawn. */
const rows = (page: Page) =>
	page.evaluate((selector) => {
		const table = document.querySelector<HTMLTableElement>(
			`${selector} table`
		);
		return Array.from(table?.rows ?? []).map((row) =>
			Array.from(row.cells).map((cell) => cell.textContent ?? '')
		);
	}, EDITOR);

/** The cell holding exactly `text`. */
const cellWith = (page: Page, text: string) =>
	page.locator(`${EDITOR} :is(th, td)`, {
		hasText: new RegExp(`^${text}$`)
	});

/** The centre of an element. */
const centreOf = async (locator: Locator) => {
	const box = await locator.first().boundingBox();
	if (!box) throw new Error('no box');
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const centre = (page: Page, selector: string) =>
	centreOf(page.locator(selector));

/** The centre of the cell holding `text`. */
const cellCentre = (page: Page, text: string) => centreOf(cellWith(page, text));

test.describe('moving a table row or column', () => {
	test('dragging the row handle moves the row', async ({ page }) => {
		await openTable(page, 'a2');
		const start = await centre(page, ROW_HANDLE);
		const target = await cellCentre(page, 'c2');
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await page.mouse.move(start.x, start.y + 10);
		await page.mouse.move(start.x, target.y + 8, { steps: 5 });
		await expect(page.locator(`${DROP}[data-axis="row"]`)).toBeVisible();
		await page.mouse.up();
		await expect(page.locator(DROP)).toHaveCount(0);
		expect(await rows(page)).toEqual([
			['b1', 'b2', 'b3'],
			['c1', 'c2', 'c3'],
			['a1', 'a2', 'a3']
		]);
		// The drag did not also open the menu.
		await expect(page.getByRole('menu')).toHaveCount(0);
	});

	test('dragging the column handle moves the column', async ({ page }) => {
		await openTable(page, 'b3');
		const start = await centre(page, COLUMN_HANDLE);
		const target = await cellCentre(page, 'b1');
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await page.mouse.move(start.x - 10, start.y);
		await page.mouse.move(target.x - 20, start.y, { steps: 5 });
		await page.mouse.up();
		expect((await rows(page)).map((cells) => cells.join(' '))).toEqual([
			'a3 a1 a2',
			'b3 b1 b2',
			'c3 c1 c2'
		]);
	});

	test('Escape during a drag leaves the table as it was', async ({
		page
	}) => {
		await openTable(page, 'a1');
		const start = await centre(page, ROW_HANDLE);
		const target = await cellCentre(page, 'c1');
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await page.mouse.move(start.x, target.y + 8, { steps: 5 });
		await page.keyboard.press('Escape');
		await expect(page.locator(DROP)).toHaveCount(0);
		await page.mouse.up();
		expect((await rows(page))[0]).toEqual(['a1', 'a2', 'a3']);
		await expect(page.getByRole('menu')).toHaveCount(0);
	});

	test('a click on a handle still opens its menu', async ({ page }) => {
		await openTable(page, 'b1');
		await page.locator(ROW_HANDLE).click();
		await expect(
			page.getByRole('menu', { name: 'Row actions' })
		).toBeVisible();
	});

	test('the keyboard moves a row and a column from the menus', async ({
		page
	}) => {
		await openTable(page, 'b2');
		await page.keyboard.press('ControlOrMeta+Alt+r');
		const rowMenu = page.getByRole('menu', { name: 'Row actions' });
		await expect(rowMenu).toBeFocused();
		await rowMenu.getByRole('menuitem', { name: 'Move row up' }).click();
		// Tiptap's `focus()` lands a frame later; a shortcut pressed before
		// it goes to the closing menu and is lost.
		await expect(rowMenu).toHaveCount(0);
		await expect(page.locator(EDITOR)).toBeFocused();
		await expect(page.locator(COLUMN_HANDLE)).toBeVisible();
		await page.keyboard.press('ControlOrMeta+Alt+c');
		const columnMenu = page.getByRole('menu', { name: 'Column actions' });
		await columnMenu
			.getByRole('menuitem', { name: 'Move column right' })
			.click();
		expect(await rows(page)).toEqual([
			['b1', 'b3', 'b2'],
			['a1', 'a3', 'a2'],
			['c1', 'c3', 'c2']
		]);
		// The caret went with the cell, at the same place in it.
		await page.keyboard.type('!');
		expect((await rows(page))[0]?.[2]).toBe('b2!');
	});

	test('in a right-to-left table, "Move column left" moves it left on screen', async ({
		page
	}) => {
		await openTable(page, 'a1', '?rtl');
		await page.keyboard.press('ControlOrMeta+Alt+c');
		await page
			.getByRole('menu', { name: 'Column actions' })
			.getByRole('menuitem', { name: 'Move column left' })
			.click();
		// The first column is on the right, so left is the next column.
		expect((await rows(page))[0]).toEqual(['a2', 'a1', 'a3']);
	});
});
