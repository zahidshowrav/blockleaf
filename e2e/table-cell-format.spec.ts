import { expect, test, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * A cell's own format, set from the cell menu. A cell selection, and where
 * the toolbar appears over it, are the browser's, which jsdom cannot show.
 */

const CELL_MENU = 'Cell actions';

/** A 3 × 3 table with a1 to c3 typed in, the caret in `caret`. */
const openTable = async (page: Page, caret = 'b1') => {
	await page.goto('/');
	await page.locator(EDITOR).click();
	await page.keyboard.press('ControlOrMeta+Alt+t');
	await expect(page.locator(`${EDITOR} table`)).toBeVisible();
	await page.locator(`${EDITOR} th`).first().click();
	const names = ['a', 'b', 'c'].flatMap((r) => [1, 2, 3].map((c) => r + c));
	for (const [index, name] of names.entries()) {
		if (index > 0) await page.keyboard.press('Tab');
		await page.keyboard.type(name);
	}
	await cell(page, caret).click();
	await caretIn(page, caret);
};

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

const cell = (page: Page, text: string) =>
	page.locator(`${EDITOR} :is(td, th)`, { hasText: new RegExp(`^${text}$`) });

const toolbar = (page: Page) => page.getByRole('toolbar', { name: CELL_MENU });

test.describe('cell colour', () => {
	test('a drag across cells colours every one of them', async ({ page }) => {
		await openTable(page);
		const from = (await cell(page, 'b1').boundingBox())!;
		const to = (await cell(page, 'c2').boundingBox())!;
		await page.mouse.move(from.x + 8, from.y + from.height / 2);
		await page.mouse.down();
		await page.mouse.move(to.x + 8, to.y + to.height / 2, { steps: 8 });
		await page.mouse.up();

		await toolbar(page).getByRole('button', { name: 'Cell color' }).click();
		await page
			.getByRole('radiogroup', { name: 'Cell color' })
			.getByRole('radio', { name: 'Yellow' })
			.click();

		for (const name of ['b1', 'b2', 'c1', 'c2']) {
			await expect(cell(page, name)).toHaveAttribute(
				'data-background',
				'yellow'
			);
		}
		for (const name of ['a1', 'b3', 'c3']) {
			await expect(cell(page, name)).not.toHaveAttribute(
				'data-background',
				/.*/
			);
		}
		await expect(page.locator('.sandbox__json')).toContainText(
			'"backgroundColor": "yellow"'
		);
	});

	test('Alt+F10 selects the caret cell and reaches the cell menu', async ({
		page
	}) => {
		await openTable(page, 'b2');
		await page.keyboard.press('Alt+F10');
		const menu = toolbar(page);
		await expect(menu).toBeVisible();
		await expect(menu.locator(':focus')).toHaveCount(1);

		// Along the toolbar to the colour button, then into its group.
		for (let i = 0; i < 12; i += 1) {
			const focused = await page.evaluate(() =>
				document.activeElement?.getAttribute('aria-label')
			);
			if (focused === 'Cell color') break;
			await page.keyboard.press('ArrowRight');
		}
		await page.keyboard.press('Enter');
		const group = page.getByRole('radiogroup', { name: 'Cell color' });
		await expect(group).toBeVisible();
		// The panel claims focus once it mounts; a key before that is lost.
		await expect(group.locator(':focus')).toHaveCount(1);
		await page.keyboard.press('ArrowRight');
		await expect(group.getByRole('radio', { name: 'Gray' })).toBeFocused();
		await page.keyboard.press('Enter');

		await expect(cell(page, 'b2')).toHaveAttribute(
			'data-background',
			'gray'
		);
		await expect(cell(page, 'b1')).not.toHaveAttribute(
			'data-background',
			/.*/
		);
	});
});

/** Drags from one cell to another, making a cell selection. */
const dragAcross = async (page: Page, from: string, to: string) => {
	const start = (await cell(page, from).boundingBox())!;
	const end = (await cell(page, to).boundingBox())!;
	await page.mouse.move(start.x + 8, start.y + start.height / 2);
	await page.mouse.down();
	await page.mouse.move(end.x + 8, end.y + end.height / 2, { steps: 8 });
	await page.mouse.up();
};

test.describe('cell alignment', () => {
	test('the Align panel centres the text and the content of the selected cells', async ({
		page
	}) => {
		await openTable(page);
		await dragAcross(page, 'b2', 'c2');

		const align = toolbar(page).getByRole('button', { name: 'Align' });
		await align.click();
		await page
			.getByRole('radiogroup', { name: 'Horizontal' })
			.getByRole('radio', { name: 'Center' })
			.click();

		await dragAcross(page, 'b2', 'c2');
		await align.click();
		await page
			.getByRole('radiogroup', { name: 'Vertical' })
			.getByRole('radio', { name: 'Middle' })
			.click();

		for (const name of ['b2', 'c2']) {
			await expect(cell(page, name)).toHaveAttribute(
				'data-vertical-align',
				'middle'
			);
			await expect(cell(page, name)).toHaveCSS(
				'vertical-align',
				'middle'
			);
			await expect(cell(page, name).locator('p')).toHaveCSS(
				'text-align',
				'center'
			);
		}
		await expect(cell(page, 'b1')).toHaveCSS('vertical-align', 'top');
		await expect(cell(page, 'b1').locator('p')).not.toHaveCSS(
			'text-align',
			'center'
		);
	});
});

test.describe('formatting a whole row or column', () => {
	const ROW_HANDLE = '.blockleaf-table-controls__handle[data-axis="row"]';
	const COLUMN_HANDLE =
		'.blockleaf-table-controls__handle[data-axis="column"]';

	test('the row handle selects the row, and the cell menu bolds all of it', async ({
		page
	}) => {
		await openTable(page, 'b2');
		await page.locator(ROW_HANDLE).click();
		await expect(
			page.getByRole('menu', { name: 'Row actions' })
		).toBeVisible();
		await expect(page.locator(`${EDITOR} .selectedCell`)).toHaveCount(3);
		// The cell menu waits while the row menu is open.
		await expect(toolbar(page)).toBeHidden();

		await page.keyboard.press('Escape');
		await expect(toolbar(page)).toBeVisible();
		await toolbar(page).getByRole('button', { name: 'Bold' }).click();

		for (const name of ['b1', 'b2', 'b3']) {
			await expect(cell(page, name).locator('strong')).toHaveText(name);
		}
		await expect(cell(page, 'a2').locator('strong')).toHaveCount(0);
	});

	test('the column menu from the keyboard selects the column for the cell menu', async ({
		page
	}) => {
		await openTable(page, 'b2');
		await expect(page.locator(COLUMN_HANDLE)).toBeVisible();
		await page.keyboard.press('ControlOrMeta+Alt+c');
		await expect(
			page.getByRole('menu', { name: 'Column actions' })
		).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(page.locator(`${EDITOR} .selectedCell`)).toHaveCount(3);
		// Focus goes back to the document a frame after the menu closes.
		await expect(page.locator(EDITOR)).toBeFocused();

		await page.keyboard.press('Alt+F10');
		await expect(toolbar(page).locator(':focus')).toHaveCount(1);
		await page.keyboard.press('ArrowRight');
		await expect(
			toolbar(page).getByRole('button', { name: 'Italic' })
		).toBeFocused();
		await page.keyboard.press('Enter');
		for (const name of ['a2', 'b2', 'c2']) {
			await expect(cell(page, name).locator('em')).toHaveText(name);
		}
	});
});
