import { expect, test, type Locator, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * Right-to-left text. Each block reads in the direction of its own first
 * letter, with nothing from the host; `dir="rtl"` turns the whole editor,
 * its gutter and its columns. Only a browser lays any of that out.
 */

const ARABIC = 'مرحبا بالعالم';

/** The sandbox, emptied, with the caret in its one empty line. */
const open = async (page: Page, query = '') => {
	await page.goto(`/${query}`);
	await page.locator(EDITOR).click();
	await page.keyboard.press('ControlOrMeta+a');
	await page.keyboard.press('Delete');
};

const direction = (locator: Locator) =>
	locator.evaluate((element) => getComputedStyle(element).direction);

test.describe('direction', () => {
	test('an Arabic line reads right to left in an English document', async ({
		page
	}) => {
		await open(page);
		await page.keyboard.type('Hello');
		await page.keyboard.press('Enter');
		await page.keyboard.type(ARABIC);

		const [english, arabic] = [0, 1].map((index) =>
			page.locator(`${EDITOR} > p`).nth(index)
		);
		expect(await direction(english!)).toBe('ltr');
		expect(await direction(arabic!)).toBe('rtl');

		// The Arabic text sits against the right edge.
		const box = (await arabic!.boundingBox())!;
		const textRight = await arabic!.evaluate((element) => {
			const range = document.createRange();
			range.selectNodeContents(element);
			return range.getBoundingClientRect().right;
		});
		expect(box.x + box.width - textRight).toBeLessThan(4);

		// Nothing about it is stored.
		await expect(page.locator('.sandbox__json')).not.toContainText('"dir"');
	});

	test('an Arabic list has its markers on the right', async ({ page }) => {
		await open(page);
		await page.keyboard.type(`- ${ARABIC}`);

		const list = page.locator(`${EDITOR} ul`).first();
		expect(await direction(list)).toBe('rtl');
		const padding = await list.evaluate((element) => {
			const style = getComputedStyle(element);
			return [
				parseFloat(style.paddingLeft),
				parseFloat(style.paddingRight)
			];
		});
		expect(padding[0]).toBe(0);
		expect(padding[1]).toBeGreaterThan(0);
	});

	test('`dir="rtl"` turns the editor, and an English line still reads left to right', async ({
		page
	}) => {
		await open(page, '?rtl');
		await expect(page.locator('.blockleaf-editor').first()).toHaveAttribute(
			'dir',
			'rtl'
		);
		// An empty line takes the editor's direction, so the caret starts
		// on the right.
		const first = page.locator(`${EDITOR} > p`).first();
		expect(await direction(first)).toBe('rtl');

		await page.keyboard.type('Hello');
		expect(await direction(first)).toBe('ltr');
	});

	test('the drag handle sits in the right-hand gutter', async ({ page }) => {
		await open(page, '?rtl');
		await page.keyboard.type(ARABIC);
		const block = page.locator(`${EDITOR} > p`).first();
		await block.hover();
		const handle = page.locator('.blockleaf-block-handle');
		await expect(handle).toBeVisible();

		const [blockBox, handleBox] = await Promise.all([
			block.boundingBox(),
			handle.boundingBox()
		]);
		expect(handleBox!.x).toBeGreaterThanOrEqual(
			blockBox!.x + blockBox!.width - 1
		);
	});

	test('dragging a column divider left widens the column in RTL', async ({
		page
	}) => {
		await open(page, '?layout&rtl');
		await page.keyboard.type('/columns');
		await page.keyboard.press('Enter');
		await page.keyboard.press('Enter');
		await page.keyboard.type(ARABIC);

		const first = page
			.locator(`${EDITOR} .blockleaf-columns .blockleaf-column`)
			.first();
		const [a, b] = await Promise.all([
			first.boundingBox(),
			page
				.locator(`${EDITOR} .blockleaf-columns .blockleaf-column`)
				.nth(1)
				.boundingBox()
		]);
		// The first column is on the right.
		expect(a!.x).toBeGreaterThan(b!.x);

		await first.hover();
		const divider = first.locator('.blockleaf-column__resize');
		const box = (await divider.boundingBox())!;
		// The divider is on the first column's left, its end.
		expect(box.x).toBeLessThan(a!.x);
		const before = a!.width;
		await page.mouse.move(box.x + box.width / 2, box.y + 10);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2 - 120, box.y + 10, {
			steps: 5
		});
		await page.mouse.up();

		expect((await first.boundingBox())!.width).toBeGreaterThan(before + 80);
	});

	test('the column bar turns its arrows in RTL', async ({ page }) => {
		await open(page, '?layout&rtl');
		await page.keyboard.type('/columns');
		await page.keyboard.press('Enter');
		await page.keyboard.press('Enter');

		const first = page
			.locator(`${EDITOR} .blockleaf-columns .blockleaf-column`)
			.first();
		await first.hover();
		const icon = first.locator('.blockleaf-column__action--move-after svg');
		await expect(icon).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)');
	});

	test('the renderer turns an English line in an RTL page', async ({
		page
	}) => {
		await open(page, '?rtl');
		await page.keyboard.type(ARABIC);
		await page.keyboard.press('Enter');
		await page.keyboard.type('Hello');

		await page.getByRole('tab', { name: 'Renderer' }).click();
		const rendered = page.locator('.sandbox__rendered');
		await expect(rendered).toHaveAttribute('dir', 'rtl');
		await expect(
			rendered.locator('p', { hasText: 'Hello' })
		).toHaveAttribute('dir', 'ltr');
		await expect(
			rendered.locator('p', { hasText: ARABIC })
		).not.toHaveAttribute('dir', /.*/);
	});
});
