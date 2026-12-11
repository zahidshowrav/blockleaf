import { expect, test, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * TB-01. Finding a column edge and dragging it is pointer work over real
 * table layout, which jsdom does not have.
 */

const HANDLE = '.blockleaf-column-resize';

/** A fresh 3×3 table, from the keyboard, in the default editor. */
const openTable = async (page: Page, query = '') => {
	await page.goto(`/${query}`);
	await page.locator(EDITOR).click();
	await page.keyboard.press('ControlOrMeta+Alt+t');
	await expect(page.locator(`${EDITOR} table`)).toBeVisible();
	return page.locator(`${EDITOR} tr`).first().locator('th, td');
};

/** The stored `colwidth` of each cell in the first row. */
const storedWidths = async (page: Page): Promise<unknown[]> => {
	const json = JSON.parse(
		(await page.locator('.sandbox__json').textContent()) ?? '{}'
	);
	const table = json.content?.find(
		(node: { type: string }) => node.type === 'table'
	);
	return (table?.content?.[0]?.content ?? []).map(
		(cell: { attrs?: { colwidth?: unknown } }) =>
			cell.attrs?.colwidth ?? null
	);
};

/** Each first-row cell's stored width, or null for none. */
const storedColumns = async (page: Page): Promise<(number | null)[]> =>
	(await storedWidths(page)).map((widths) =>
		Array.isArray(widths) && typeof widths[0] === 'number'
			? widths[0]
			: null
	);

/** Each first-row cell's drawn width, and the table's, rounded. */
const drawn = async (page: Page) =>
	page.evaluate((selector) => {
		const table = document.querySelector(`${selector} table`);
		const cells = Array.from(
			table?.querySelector('tr')?.querySelectorAll('th, td') ?? []
		);
		return {
			columns: cells.map((cell) =>
				Math.round(cell.getBoundingClientRect().width)
			),
			table: Math.round(table?.getBoundingClientRect().width ?? 0)
		};
	}, EDITOR);

/** True when every number is within 2px of the one it is paired with. */
const close = (actual: number[], expected: number[]) =>
	actual.length === expected.length &&
	actual.every(
		(value, index) => Math.abs(value - (expected[index] ?? 0)) <= 2
	);

/** Hovers the end edge of a cell, then drags it sideways by `by`. */
const dragEdge = async (
	page: Page,
	cell: {
		boundingBox: () => Promise<{
			x: number;
			y: number;
			width: number;
			height: number;
		} | null>;
	},
	by: number,
	finish: 'up' | 'escape' = 'up'
) => {
	const box = await cell.boundingBox();
	if (!box) throw new Error('no cell box');
	const x = box.x + box.width - 1;
	const y = box.y + box.height / 2;
	await page.mouse.move(x - 20, y);
	await page.mouse.move(x, y);
	await expect(page.locator(`${HANDLE}[data-hover]`).first()).toBeVisible();
	await page.mouse.down();
	await page.mouse.move(x + by, y, { steps: 5 });
	if (finish === 'escape') await page.keyboard.press('Escape');
	await page.mouse.up();
	return box;
};

test.describe('resizing a table column', () => {
	test('a handle shows on the hovered edge, and goes when the mouse does', async ({
		page
	}) => {
		const cells = await openTable(page);
		const box = await cells.first().boundingBox();
		if (!box) throw new Error('no cell box');
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await expect(page.locator(`${HANDLE}[data-hover]`)).toHaveCount(0);
		await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2);
		// One per row, so together they read as one line.
		await expect(page.locator(`${HANDLE}[data-hover]`)).toHaveCount(3);
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await expect(page.locator(`${HANDLE}[data-hover]`)).toHaveCount(0);
	});

	test('widening a column moves no other column; the table grows', async ({
		page
	}) => {
		const cells = await openTable(page);
		const before = await drawn(page);
		await dragEdge(page, cells.first(), 80);

		const [a = 0, b = 0, c = 0] = before.columns;
		await expect
			.poll(async () =>
				close((await storedColumns(page)) as number[], [a + 80, b, c])
			)
			.toBe(true);
		const after = await drawn(page);
		expect(close(after.columns, [a + 80, b, c])).toBe(true);
		expect(Math.abs(after.table - (before.table + 80))).toBeLessThanOrEqual(
			3
		);
	});

	test('the handles and strips follow the table while a column is dragged', async ({
		page
	}) => {
		const cells = await openTable(page);
		// The caret in the second column, the drag on the first one's edge,
		// from a lower row: nothing about the selection or the hover changes.
		await cells.nth(1).click();
		const table = page.locator(`${EDITOR} table`);
		const strip = page.locator('.blockleaf-table-edge[data-edge="column"]');
		const handle = page.locator(
			'.blockleaf-table-controls__handle[data-axis="column"]'
		);
		const offsets = async () => {
			const tableBox = (await table.boundingBox())!;
			const stripBox = (await strip.boundingBox())!;
			const handleBox = (await handle.boundingBox())!;
			const cellBox = (await cells.nth(1).boundingBox())!;
			return [
				Math.round(stripBox.x - (tableBox.x + tableBox.width)),
				Math.round(handleBox.x - cellBox.x)
			];
		};
		const box = (await cells.first().boundingBox())!;
		const x = box.x + box.width - 1;
		const y = box.y + box.height * 1.5;
		await page.mouse.move(x - 20, y);
		await page.mouse.move(x, y);
		await expect(
			page.locator(`${HANDLE}[data-hover]`).first()
		).toBeVisible();
		const before = await offsets();

		await page.mouse.down();
		for (let step = 1; step <= 20; step += 1) {
			await page.mouse.move(x + step * 8, y);
		}
		// Still held: nothing is stored yet, and the controls keep up.
		await expect.poll(offsets).toEqual(before);
		for (let step = 1; step <= 20; step += 1) {
			await page.mouse.move(x + 160 - step * 12, y);
		}
		await expect.poll(offsets).toEqual(before);
		await page.mouse.up();
	});

	test('narrowing a column moves no other column; the table shrinks', async ({
		page
	}) => {
		const cells = await openTable(page);
		const before = await drawn(page);
		await dragEdge(page, cells.nth(1), -60);

		const [a = 0, b = 0, c = 0] = before.columns;
		await expect
			.poll(async () =>
				close((await storedColumns(page)) as number[], [a, b - 60, c])
			)
			.toBe(true);
		const after = await drawn(page);
		expect(close(after.columns, [a, b - 60, c])).toBe(true);
		expect(Math.abs(after.table - (before.table - 60))).toBeLessThanOrEqual(
			3
		);
	});

	test('the start edge of a cell resizes the column before it', async ({
		page
	}) => {
		const cells = await openTable(page);
		const before = await drawn(page);
		const second = await cells.nth(1).boundingBox();
		if (!second) throw new Error('no cell box');
		const y = second.y + second.height / 2;
		await page.mouse.move(second.x + 20, y);
		await page.mouse.move(second.x + 2, y);
		await page.mouse.down();
		await page.mouse.move(second.x - 40, y, { steps: 5 });
		await page.mouse.up();
		const [a = 0, b = 0, c = 0] = before.columns;
		// The press was 2px inside the second cell, so the edge moved 42.
		await expect
			.poll(async () =>
				close((await storedColumns(page)) as number[], [a - 42, b, c])
			)
			.toBe(true);
	});

	test('a column narrows to the minimum and no further, and draws at it', async ({
		page
	}) => {
		const cells = await openTable(page);
		await dragEdge(page, cells.first(), -1000);
		await expect.poll(async () => (await storedColumns(page))[0]).toBe(48);
		const after = await drawn(page);
		expect(Math.abs((after.columns[0] ?? 0) - 48)).toBeLessThanOrEqual(2);
	});

	test('one drag is one undo step, and moves no caret', async ({ page }) => {
		const cells = await openTable(page);
		const before = await drawn(page);
		await page.keyboard.type('x');
		await dragEdge(page, cells.nth(1), 60);
		await expect
			.poll(async () => (await storedColumns(page))[1])
			.not.toBeNull();
		await expect(cells.first()).toHaveText('x');
		await page.keyboard.press('ControlOrMeta+z');
		await expect.poll(() => storedWidths(page)).toEqual([null, null, null]);
		await expect(cells.first()).toHaveText('x');
		// And the columns are drawn as they were, not at the undone width.
		expect(close((await drawn(page)).columns, before.columns)).toBe(true);
	});

	test('Escape during a drag puts the column back', async ({ page }) => {
		const cells = await openTable(page);
		const before = await dragEdge(page, cells.first(), 120, 'escape');
		await expect.poll(() => storedWidths(page)).toEqual([null, null, null]);
		const after = await cells.first().boundingBox();
		expect(Math.abs((after?.width ?? 0) - before.width)).toBeLessThan(2);
	});

	test('Alt-Shift-ArrowRight widens the caret column from the keyboard', async ({
		page
	}) => {
		await openTable(page);
		const before = await drawn(page);
		const [a = 0, b = 0, c = 0] = before.columns;
		await page.keyboard.press('Alt+Shift+ArrowRight');
		await expect
			.poll(async () => (await storedColumns(page))[0] ?? 0)
			.toBeGreaterThan(a);
		// The other columns stay as they were drawn.
		expect(
			close(((await storedColumns(page)) as number[]).slice(1), [b, c])
		).toBe(true);
		await page.keyboard.press('Alt+Shift+ArrowLeft');
		await page.keyboard.press('Alt+Shift+ArrowLeft');
		await expect
			.poll(async () => (await storedColumns(page))[0] ?? 0)
			.toBeLessThan(a);
	});

	test('a right-to-left table grows toward the left', async ({ page }) => {
		const cells = await openTable(page, '?rtl');
		const box = await cells.first().boundingBox();
		if (!box) throw new Error('no cell box');
		const x = box.x + 1;
		const y = box.y + box.height / 2;
		await page.mouse.move(x + 20, y);
		await page.mouse.move(x, y);
		await expect(
			page.locator(`${HANDLE}[data-hover]`).first()
		).toBeVisible();
		await page.mouse.down();
		await page.mouse.move(x - 50, y, { steps: 5 });
		await page.mouse.up();
		await expect
			.poll(async () => (await storedColumns(page))[0])
			.toBe(Math.round(box.width + 50));
	});

	test('"Equal column widths" puts the columns back to equal', async ({
		page
	}) => {
		await openTable(page);
		const before = await drawn(page);
		await page.keyboard.press('Alt+Shift+ArrowRight');
		await expect
			.poll(async () => (await storedColumns(page))[0])
			.not.toBeNull();
		await page.keyboard.press('ControlOrMeta+Alt+c');
		await page
			.getByRole('menu', { name: 'Column actions' })
			.getByRole('menuitem', { name: 'Equal column widths' })
			.click();
		await expect.poll(() => storedWidths(page)).toEqual([null, null, null]);
		const after = await drawn(page);
		expect(Math.abs(after.table - before.table)).toBeLessThanOrEqual(2);
		const [a = 0, b = 0, c = 0] = after.columns;
		expect(Math.max(a, b, c) - Math.min(a, b, c)).toBeLessThanOrEqual(2);
	});
	test('equal widths from the block menu redraw the table with the caret outside it', async ({
		page
	}) => {
		await openTable(page);
		await page.keyboard.press('Alt+Shift+ArrowRight');
		await page.keyboard.press('Alt+Shift+ArrowRight');
		await expect
			.poll(async () => (await storedColumns(page))[0])
			.not.toBeNull();

		// The caret leaves the table, as when the menu is opened by mouse.
		await page.locator(`${EDITOR} > p`).last().click();
		const table = page.locator(`${EDITOR} table`);
		const box = (await table.boundingBox())!;
		await page.mouse.move(box.x + 10, box.y + box.height / 2);
		await page.getByRole('button', { name: 'Block actions' }).click();
		await page
			.getByRole('menu', { name: 'Block actions' })
			.getByRole('menuitem', { name: 'Equal column widths' })
			.click();

		await expect.poll(() => storedWidths(page)).toEqual([null, null, null]);
		await expect
			.poll(async () => {
				const [a = 0, b = 0, c = 0] = (await drawn(page)).columns;
				return Math.max(a, b, c) - Math.min(a, b, c);
			})
			.toBeLessThanOrEqual(2);
	});
});

test.describe('a table as wide as its columns', () => {
	const openTableMenu = async (page: Page) => {
		await page.locator(`${EDITOR} > p`).last().click();
		const box = (await page.locator(`${EDITOR} table`).boundingBox())!;
		await page.mouse.move(box.x + 10, box.y + box.height / 2);
		await page.getByRole('button', { name: 'Block actions' }).click();
		return page.getByRole('menu', { name: 'Block actions' });
	};

	const wrapperWidth = (page: Page) =>
		page.evaluate(
			(selector) =>
				Math.round(
					document.querySelector(`${selector} .tableWrapper`)
						?.clientWidth ?? 0
				),
			EDITOR
		);

	test('starts at the default width per column and grows with each one', async ({
		page
	}) => {
		await openTable(page);
		const first = await drawn(page);
		expect(first.columns.every((width) => Math.abs(width - 160) <= 2)).toBe(
			true
		);
		expect(Math.abs(first.table - 480)).toBeLessThanOrEqual(2);
		expect(first.table).toBeLessThan(await wrapperWidth(page));

		await page.keyboard.press('Escape');
		await page.locator(`${EDITOR} td`).first().click();
		await page.keyboard.press('ControlOrMeta+Alt+c');
		await page
			.getByRole('menu', { name: 'Column actions' })
			.getByRole('menuitem', { name: 'Insert column right' })
			.click();
		await expect
			.poll(async () => (await drawn(page)).table)
			.toBeGreaterThan(first.table + 150);
	});

	test('"Full width" fills the box, is stored, and "Fit to columns" undoes it', async ({
		page
	}) => {
		await openTable(page);
		const menu = await openTableMenu(page);
		await menu.getByRole('menuitem', { name: 'Full width' }).click();

		await expect
			.poll(async () => (await drawn(page)).table)
			.toBe(await wrapperWidth(page));
		await expect(page.locator('.sandbox__json')).toContainText(
			'"width": "full"'
		);

		const again = await openTableMenu(page);
		await expect(
			again.getByRole('menuitem', { name: 'Full width' })
		).toHaveCount(0);
		await again.getByRole('menuitem', { name: 'Fit to columns' }).click();
		await expect
			.poll(async () => (await drawn(page)).table)
			.toBeLessThan(500);
	});
});
