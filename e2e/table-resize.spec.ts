import { expect, test, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * TB-01. Finding a column edge and dragging it is pointer work over real
 * table layout, which jsdom does not have.
 */

const HANDLE = '.blockleaf-column-resize';

/** A fresh 3×3 table, from the keyboard, with column resize on. */
const openTable = async (page: Page, query = '?table') => {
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
	test('nothing to grab without the subpath', async ({ page }) => {
		const cells = await openTable(page, '');
		const box = await cells.first().boundingBox();
		if (!box) throw new Error('no cell box');
		await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2);
		await expect(page.locator(HANDLE)).toHaveCount(0);
	});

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

	test('dragging an edge stores the column width, and the column draws at it', async ({
		page
	}) => {
		const cells = await openTable(page);
		const before = await dragEdge(page, cells.first(), 80);
		const expected = Math.round(before.width + 80);

		await expect
			.poll(() => storedWidths(page))
			.toEqual([[expected], null, null]);
		const after = await cells.first().boundingBox();
		expect(Math.abs((after?.width ?? 0) - expected)).toBeLessThan(2);
	});

	test('the start edge of a cell resizes the column before it', async ({
		page
	}) => {
		const cells = await openTable(page);
		const second = await cells.nth(1).boundingBox();
		const first = await cells.first().boundingBox();
		if (!second || !first) throw new Error('no cell box');
		const y = second.y + second.height / 2;
		await page.mouse.move(second.x + 20, y);
		await page.mouse.move(second.x + 2, y);
		await page.mouse.down();
		await page.mouse.move(second.x - 40, y, { steps: 5 });
		await page.mouse.up();
		await expect
			.poll(() => storedWidths(page))
			// The press was 2px inside the second cell, so the edge moved 42.
			.toEqual([[Math.round(first.width - 42)], null, null]);
	});

	test('a column narrows to the minimum and no further, and draws at it', async ({
		page
	}) => {
		const cells = await openTable(page);
		await dragEdge(page, cells.first(), -1000);
		await expect.poll(() => storedWidths(page)).toEqual([[48], null, null]);
		const after = await cells.first().boundingBox();
		expect(Math.abs((after?.width ?? 0) - 48)).toBeLessThan(2);
	});

	test('one drag is one undo step, and moves no caret', async ({ page }) => {
		const cells = await openTable(page);
		await page.keyboard.type('x');
		await dragEdge(page, cells.nth(1), 60);
		await expect
			.poll(async () => (await storedWidths(page))[1])
			.not.toBeNull();
		await expect(cells.first()).toHaveText('x');
		await page.keyboard.press('ControlOrMeta+z');
		await expect.poll(() => storedWidths(page)).toEqual([null, null, null]);
		await expect(cells.first()).toHaveText('x');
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
		const cells = await openTable(page);
		const before = await cells.first().boundingBox();
		await page.keyboard.press('Alt+Shift+ArrowRight');
		await expect
			.poll(
				async () =>
					((await storedWidths(page))[0] as number[] | null)?.[0] ?? 0
			)
			.toBeGreaterThan(before?.width ?? 0);
		await page.keyboard.press('Alt+Shift+ArrowLeft');
		await page.keyboard.press('Alt+Shift+ArrowLeft');
		await expect
			.poll(
				async () =>
					((await storedWidths(page))[0] as number[] | null)?.[0] ?? 0
			)
			.toBeLessThan(before?.width ?? 0);
	});

	test('a right-to-left table grows toward the left', async ({ page }) => {
		const cells = await openTable(page, '?table&rtl');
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
			.poll(() => storedWidths(page))
			.toEqual([[Math.round(box.width + 50)], null, null]);
	});
});
