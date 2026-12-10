import { expect, test, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * The + and ⋮⋮ handle shows beside every top-level block on hover,
 * including blocks with no text in them: media, files and embeds. Those
 * are leaf nodes, and a frame or player inside them may not take the
 * pointer, which is why they need a real browser.
 */

const HANDLE = '.blockleaf-block-handle';

/** A new line, then `/<item>`, the Embed tab and an address. */
const addByLink = async (page: Page, item: string, url: string) => {
	await page.keyboard.type(`/${item}`);
	await page.keyboard.press('Enter');
	if (item === 'embed') {
		await page.getByRole('textbox', { name: 'Embed address' }).fill(url);
	} else {
		await page.getByRole('tab', { name: 'Embed' }).click();
		await page.getByRole('textbox', { name: 'Media address' }).fill(url);
	}
	await page.keyboard.press('Enter');
};

test.describe('the block handle', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/?media&embeds');
		await page.locator(EDITOR).click();
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.press('Delete');
	});

	for (const [item, url, selector] of [
		['image', 'https://cdn.test/a.png', 'img'],
		['video', 'https://cdn.test/a.mp4', 'video'],
		['audio', 'https://cdn.test/a.mp3', 'audio'],
		['file', 'https://cdn.test/a.pdf', '.blockleaf-attachment'],
		['embed', 'https://youtu.be/dQw4w9WgXcQ', 'iframe']
	] as const) {
		test(`shows beside a ${item} block on hover`, async ({ page }) => {
			await addByLink(page, item, url);
			// The block is the top-level element, or wraps it.
			const block = page.locator(
				`${EDITOR} > :is(${selector}), ${EDITOR} > :has(${selector})`
			);
			await expect(block.first()).toBeVisible();
			// Leave, so the hover below is a fresh one.
			await page.mouse.move(0, 0);
			const box = (await block.first().boundingBox())!;
			// In the gutter, level with the block's middle, then over it.
			await page.mouse.move(box.x - 20, box.y + box.height / 2);
			await page.mouse.move(box.x + 10, box.y + box.height / 2);

			const handle = page.locator(HANDLE);
			await expect(handle).toBeVisible();
			const handleBox = (await handle.boundingBox())!;
			expect(handleBox.y).toBeGreaterThanOrEqual(box.y - 4);
			expect(handleBox.y).toBeLessThan(box.y + box.height);
		});
	}

	test('+ adds a line under a video, and ⋮⋮ opens its menu', async ({
		page
	}) => {
		await addByLink(page, 'video', 'https://cdn.test/a.mp4');
		const video = page.locator(`${EDITOR} video`);
		await page.mouse.move(0, 0);
		const box = (await video.boundingBox())!;
		await page.mouse.move(box.x + 10, box.y + box.height / 2);

		await page.getByRole('button', { name: 'Block actions' }).click();
		await expect(page.locator('.blockleaf-block-menu')).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.locator('.blockleaf-block-menu')).toHaveCount(0);

		await page.mouse.move(box.x + 10, box.y + box.height / 2);
		await page.locator(`${HANDLE} button`).first().click();
		// The new line takes focus a frame later; keys typed before it are lost.
		await expect(page.locator(EDITOR)).toBeFocused();
		await page.keyboard.type('after');
		const children = page.locator(`${EDITOR} > *`);
		const index = await children.evaluateAll((elements) =>
			elements.findIndex((element) =>
				element.matches('video, :has(video)')
			)
		);
		await expect(children.nth(index + 1)).toHaveText('after');
	});
});
