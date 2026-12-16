import { expect, test, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * HD-04, on a phone.
 *
 * Run under the `mobile-chrome` project, which emulates a Pixel 7 with touch
 * and a coarse pointer. A touch device never fires `mousemove`, so everything
 * the desktop suite reaches by hovering has to be reached another way here.
 */

/** Smallest side of the element's box, in CSS px. */
const smallestSide = async (page: Page, selector: string) => {
	const box = await page.locator(selector).first().boundingBox();
	if (!box) throw new Error(`${selector} has no box`);
	return Math.min(box.width, box.height);
};

test.describe('The editor on a phone', () => {
	test('the block handle follows the caret, because nothing hovers', async ({
		page
	}) => {
		await page.goto('/');
		await page.locator(EDITOR).tap();
		await page.keyboard.type('First block');
		await page.keyboard.press('Enter');
		await page.keyboard.type('Second block');

		const handle = page.locator('.blockleaf-block-handle');
		await expect(handle).toBeVisible();

		// It moves with the caret, not with a pointer that does not exist.
		// Polled rather than measured once: the move is a React render away.
		const anchorY = async () =>
			(await page.locator('.blockleaf-block-handle-anchor').boundingBox())
				?.y ?? -1;

		const onSecond = await anchorY();
		await page.locator(`${EDITOR} p`).first().tap();
		await expect.poll(anchorY).toBeLessThan(onSecond);
	});

	test('the block menu opens from a tap on that handle', async ({ page }) => {
		await page.goto('/');
		await page.locator(EDITOR).tap();
		await page.keyboard.type('A block to act on');

		await page.locator('.blockleaf-block-handle__button').last().tap();

		await expect(
			page.getByRole('menu', { name: 'Block actions' })
		).toBeVisible();
	});

	// Reordering by dragging needs a pointer. Move up and Move down are the
	// same capability, reachable by thumb.
	test('a block can be moved without dragging it', async ({ page }) => {
		await page.goto('/');
		await page.locator(EDITOR).tap();
		await page.keyboard.type('First');
		await page.keyboard.press('Enter');
		await page.keyboard.type('Second');

		await page.locator('.blockleaf-block-handle__button').last().tap();
		await page.getByRole('menuitem', { name: 'Move up' }).tap();

		await expect(page.locator(`${EDITOR} p`).first()).toHaveText('Second');
	});

	test('the handle goes away when the editor loses the caret', async ({
		page
	}) => {
		await page.goto('/');
		await page.locator(EDITOR).tap();
		await page.keyboard.type('A block');
		await expect(page.locator('.blockleaf-block-handle')).toBeVisible();

		await page.locator('.sandbox__bar h1').tap();

		await expect(page.locator('.blockleaf-block-handle')).toBeHidden();
	});

	test('touch targets are at least 44px', async ({ page }) => {
		await page.goto('/');
		await page.locator(EDITOR).tap();
		await page.keyboard.type('Some text to format');

		expect(
			await smallestSide(page, '.blockleaf-block-handle__button')
		).toBeGreaterThanOrEqual(44);

		await page.keyboard.press('Shift+Home');
		await expect(page.locator('.blockleaf-bubble-menu')).toBeVisible();
		expect(
			await smallestSide(page, '.blockleaf-bubble-menu__button')
		).toBeGreaterThanOrEqual(44);
	});

	test('the slash menu stays on screen and its items are tappable', async ({
		page
	}) => {
		await page.goto('/');
		await page.locator(EDITOR).tap();
		await page.keyboard.type('/');

		const menu = page.locator('.blockleaf-slash-menu');
		await expect(menu).toBeVisible();

		const box = await menu.boundingBox();
		const width = page.viewportSize()?.width ?? 0;
		expect(box?.x).toBeGreaterThanOrEqual(0);
		expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);

		expect(
			await smallestSide(page, '.blockleaf-slash-menu__item')
		).toBeGreaterThanOrEqual(44);
	});

	test('a table does not push the page sideways', async ({ page }) => {
		await page.goto('/');
		await page.locator(EDITOR).tap();
		await page.keyboard.type('||| ');
		await expect(page.locator(`${EDITOR} table`)).toBeVisible();

		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth > window.innerWidth
			)
		).toBe(false);
	});

	// A stored `colwidth` is the author's, and a phone does not get to
	// overrule it — the table keeps its width and scrolls inside its own box
	// instead of cutting the document off at the screen edge. `?wide` serves a
	// document whose columns are 260px each, which no phone can show at once.
	test('a table wider than the screen scrolls rather than overflowing', async ({
		page
	}) => {
		// Autofocus into this document used to throw on a phone, and the throw
		// stopped Tiptap's `create` event, so the paragraph after the table
		// never arrived. Tiptap issue 8546.
		const errors: Error[] = [];
		page.on('pageerror', (error) => errors.push(error));
		await page.goto('/?wide');
		await expect(page.locator(`${EDITOR} table`)).toBeVisible();

		const overflow = await page.evaluate(() => {
			const wrapper = document.querySelector(
				'.tiptap.ProseMirror .tableWrapper'
			) as HTMLElement;
			return {
				scrolls: wrapper.scrollWidth > wrapper.clientWidth,
				withinViewport: wrapper.clientWidth <= window.innerWidth,
				pageOverflows:
					document.documentElement.scrollWidth > window.innerWidth
			};
		});

		expect(overflow.scrolls).toBe(true);
		expect(overflow.withinViewport).toBe(true);
		expect(overflow.pageOverflows).toBe(false);
		expect(errors).toEqual([]);
		await expect(
			page.locator('.blockleaf-editor__content > :last-child')
		).toHaveJSProperty('tagName', 'P');
	});
});

test.describe('Resizing a table column on a phone', () => {
	test('the caret column has a grip a finger can drag', async ({ page }) => {
		await page.goto('/');
		await page.locator(EDITOR).tap();
		await page.keyboard.press('ControlOrMeta+Alt+t');
		const cell = page.locator(`${EDITOR} tr`).first().locator('th').first();
		await cell.tap();

		// Nothing hovers, so the grip follows the caret, as wide as every other touch target.
		const grip = page.locator('.blockleaf-column-resize[data-first]');
		await expect(grip).toBeVisible();
		expect(
			await smallestSide(page, '.blockleaf-column-resize[data-first]')
		).toBeGreaterThanOrEqual(44);

		const before = await cell.boundingBox();
		const box = await grip.boundingBox();
		if (!before || !box) throw new Error('no box');
		const x = box.x + box.width / 2;
		const y = box.y + box.height / 2;

		// Playwright has no touch drag, so the touches go in through CDP.
		const cdp = await page.context().newCDPSession(page);
		const touch = (type: string, at: number) =>
			cdp.send('Input.dispatchTouchEvent', {
				type,
				touchPoints: type === 'touchEnd' ? [] : [{ x: at, y }]
			});
		await touch('touchStart', x);
		for (let step = 1; step <= 5; step += 1) {
			await touch('touchMove', x - step * 10);
		}
		await touch('touchEnd', x - 50);

		await expect
			.poll(async () => {
				const json = JSON.parse(
					(await page.locator('.sandbox__json').textContent()) ?? '{}'
				);
				const table = json.content?.find(
					(node: { type: string }) => node.type === 'table'
				);
				return table?.content?.[0]?.content?.[0]?.attrs?.colwidth;
			})
			.toEqual([Math.round(before.width - 50)]);
		// The page did not scroll sideways under the finger.
		expect(await page.evaluate(() => window.scrollX)).toBe(0);
	});
});

test.describe('Moving a table row on a phone', () => {
	test('a finger drags the row handle', async ({ page }) => {
		await page.goto('/');
		await page.locator(EDITOR).tap();
		await page.keyboard.press('ControlOrMeta+Alt+t');
		const bodyRows = page.locator(`${EDITOR} tr`);
		await bodyRows.nth(1).locator('td').first().tap();
		await page.keyboard.type('moved');

		const handle = page.locator(
			'.blockleaf-table-controls__handle[data-axis="row"]'
		);
		const start = await handle.boundingBox();
		const last = await bodyRows.nth(2).boundingBox();
		if (!start || !last) throw new Error('no box');
		const x = start.x + start.width / 2;
		const y = start.y + start.height / 2;
		const to = last.y + last.height - 4;

		const cdp = await page.context().newCDPSession(page);
		const touch = (type: string, at: number) =>
			cdp.send('Input.dispatchTouchEvent', {
				type,
				touchPoints: type === 'touchEnd' ? [] : [{ x, y: at }]
			});
		await touch('touchStart', y);
		for (let step = 1; step <= 5; step += 1) {
			await touch('touchMove', y + ((to - y) * step) / 5);
		}
		await touch('touchEnd', to);

		await expect(bodyRows.nth(2)).toContainText('moved');
		await expect(bodyRows.nth(1)).not.toContainText('moved');
	});
});

test.describe('Adding a table row on a phone', () => {
	test('the bottom strip shows with the caret, and one tap adds a row', async ({
		page
	}) => {
		await page.goto('/');
		await page.locator(EDITOR).tap();
		await page.keyboard.press('ControlOrMeta+Alt+t');
		await page.locator(`${EDITOR} td`).first().tap();

		const selector = '.blockleaf-table-edge[data-edge="row"]';
		await expect(page.locator(selector)).toBeVisible();
		expect(await smallestSide(page, selector)).toBeGreaterThanOrEqual(44);
		await page.locator(selector).tap();
		await expect(page.locator(`${EDITOR} tr`)).toHaveCount(4);
	});
});

// TB-09. The same wide table as `@blockleaf/renderer` publishes it, read on a
// phone: a finger swiping sideways scrolls the table's own box, and the page
// stays where it is. The renderer adds no script for this; the browser does it.
test.describe('A wide table in the renderer, on a phone', () => {
	test('a sideways swipe scrolls the table, not the page', async ({
		page
	}) => {
		await page.goto('/?wide');
		await page.getByRole('tab', { name: 'Renderer' }).tap();
		const scroller = page.locator(
			'.sandbox__rendered .blockleaf-table-scroll'
		);
		await expect(scroller.locator('table')).toBeVisible();

		const box = await scroller.boundingBox();
		if (!box) throw new Error('the table wrapper has no box');

		// Playwright has no swipe, so send Chromium the raw touch events: a
		// finger put down on the table and dragged 200px to the left.
		const x = Math.round(box.x + box.width / 2);
		const y = Math.round(box.y + box.height / 2);
		const session = await page.context().newCDPSession(page);
		const touch = (
			type: 'touchStart' | 'touchMove' | 'touchEnd',
			touchPoints: { x: number; y: number }[]
		) => session.send('Input.dispatchTouchEvent', { type, touchPoints });

		await touch('touchStart', [{ x, y }]);
		for (let step = 1; step <= 10; step++) {
			await touch('touchMove', [{ x: x - step * 20, y }]);
		}
		await touch('touchEnd', []);

		await expect
			.poll(() => scroller.evaluate((element) => element.scrollLeft))
			.toBeGreaterThan(0);
		expect(
			await page.evaluate(() => ({
				pageScrolledSideways: window.scrollX !== 0,
				pageOverflows:
					document.documentElement.scrollWidth > window.innerWidth
			}))
		).toEqual({ pageScrolledSideways: false, pageOverflows: false });
	});
});
