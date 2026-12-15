import { expect, test, type Page } from '@playwright/test';

/**
 * TB-09, on a desktop. A table wider than its box, as `@blockleaf/renderer`
 * publishes it, scrolls inside its own wrapper by the browser's own means:
 * a trackpad's sideways swipe, Shift and the mouse wheel, and the keyboard
 * once the wrapper has focus. The renderer adds no script for any of it, so
 * these tests are what stops a stylesheet change breaking it quietly.
 *
 * The touch path is in `touch.spec.ts`, which runs on an emulated phone.
 */

const SCROLLER = '.sandbox__rendered .blockleaf-table-scroll';

/** `?wide` stores three 260px columns: 780px, wider than this window. */
const openWideTable = async (page: Page) => {
	await page.setViewportSize({ width: 500, height: 800 });
	await page.goto('/?wide');
	await page.getByRole('tab', { name: 'Renderer' }).click();
	await expect(page.locator(`${SCROLLER} table`)).toBeVisible();
};

const scrollLeft = (page: Page) =>
	page
		.locator(SCROLLER)
		.evaluate((element) => Math.round(element.scrollLeft));

/** Moves the pointer over the table, so the wheel lands on its wrapper. */
const hoverTable = async (page: Page) => {
	const box = await page.locator(SCROLLER).boundingBox();
	if (!box) throw new Error('the table wrapper has no box');
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
};

test.describe('A wide table in the renderer', () => {
	test('scrolls inside its own box and leaves the page alone', async ({
		page
	}) => {
		await openWideTable(page);

		const overflow = await page.locator(SCROLLER).evaluate((wrapper) => ({
			scrolls: wrapper.scrollWidth > wrapper.clientWidth,
			withinViewport:
				wrapper.getBoundingClientRect().right <= window.innerWidth,
			pageOverflows:
				document.documentElement.scrollWidth > window.innerWidth
		}));

		expect(overflow).toEqual({
			scrolls: true,
			withinViewport: true,
			pageOverflows: false
		});
	});

	test('a sideways trackpad swipe scrolls it', async ({ page }) => {
		await openWideTable(page);
		await hoverTable(page);

		// A trackpad's sideways swipe reaches the page as a wheel event
		// with a horizontal delta.
		await page.mouse.wheel(120, 0);
		await expect.poll(() => scrollLeft(page)).toBeGreaterThan(0);
	});

	test('Shift and the mouse wheel scroll it', async ({ page }) => {
		await openWideTable(page);
		await hoverTable(page);

		await page.keyboard.down('Shift');
		await page.mouse.wheel(0, 120);
		await page.keyboard.up('Shift');
		await expect.poll(() => scrollLeft(page)).toBeGreaterThan(0);
	});

	test('the keyboard scrolls it once it has focus', async ({ page }) => {
		await openWideTable(page);

		const scroller = page.getByRole('region', {
			name: 'Table, scrollable'
		});
		// In the tab order, so a keyboard can reach it at all.
		await expect(scroller).toHaveAttribute('tabindex', '0');

		await scroller.focus();
		await expect(scroller).toBeFocused();
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => scrollLeft(page)).toBeGreaterThan(0);
	});
});
