import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * PA-03. The picker opens on a character typed into a real selection, and
 * its list is a chunk the browser fetches the first time — neither of which
 * jsdom has.
 */

const MENU = '.blockleaf-emoji-menu';

const open = async (page: Page) => {
	await page.goto('/?emoji');
	await page.locator(EDITOR).click();
	await expect(page.locator(EDITOR)).toBeFocused();
};

test.describe('emoji', () => {
	test('typing :tada and Enter inserts the emoji as plain text', async ({
		page
	}) => {
		await open(page);
		await page.keyboard.type('Shipped :tada');
		const option = page.locator(`${MENU} [role="option"]`).first();
		await expect(option).toContainText('party popper');

		await page.keyboard.press('Enter');
		await expect(page.locator(MENU)).toHaveCount(0);
		await page.keyboard.type('!');

		await expect(page.locator(`${EDITOR} p`).first()).toHaveText(
			'Shipped 🎉!'
		);
		// Plain text: no node, no mark, nothing a renderer has to know.
		const json = page.locator('.sandbox__json');
		await expect(json).toContainText('"text": "Shipped 🎉!"');
	});

	test('one character after the colon is not enough to open it', async ({
		page
	}) => {
		await open(page);
		await page.keyboard.type('Nice :)');
		await expect(page.locator(MENU)).toHaveCount(0);
		await page.keyboard.press('Enter');
		await expect(page.locator(`${EDITOR} p`).first()).toHaveText('Nice :)');

		await page.keyboard.type('Meet at 10:30');
		await expect(page.locator(MENU)).toHaveCount(0);
	});

	test('the arrow keys choose and a click picks', async ({ page }) => {
		await open(page);
		await page.keyboard.type(':heart');
		const options = page.locator(`${MENU} [role="option"]`);
		await expect(options.first()).toBeVisible();

		await page.keyboard.press('ArrowDown');
		await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
		const emoji =
			(await options
				.nth(1)
				.locator('.blockleaf-emoji-menu__emoji')
				.textContent()) ?? '';
		expect(emoji).not.toBe('');

		await options.nth(1).click();
		await expect(page.locator(`${EDITOR} p`).first()).toHaveText(emoji);
		await expect(page.locator(EDITOR)).toBeFocused();
	});

	test('Escape closes it and keeps what was typed', async ({ page }) => {
		await open(page);
		await page.keyboard.type(':rocket');
		await expect(page.locator(MENU)).toBeVisible();

		await page.keyboard.press('Escape');
		await expect(page.locator(MENU)).toHaveCount(0);
		await expect(page.locator(`${EDITOR} p`).first()).toHaveText(':rocket');
	});
});

test.describe('/emoji', () => {
	const PICKER = '.blockleaf-emoji-picker';
	const search = (page: Page) =>
		page.locator(`${PICKER} .blockleaf-emoji-picker__search`);
	const options = (page: Page) => page.locator(`${PICKER} [role="option"]`);
	const footer = (page: Page) =>
		page.locator(`${PICKER} .blockleaf-emoji-picker__name`);
	const paragraph = (page: Page) => page.locator(`${EDITOR} p`).first();

	/** A new empty line, then `/emoji` and Enter. */
	const openPicker = async (page: Page) => {
		await open(page);
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.press('Delete');
		await page.keyboard.type('/emoji');
		await page.keyboard.press('Enter');
		await expect(options(page).first()).toBeVisible();
	};

	test('opens a grid in groups, with the search field focused', async ({
		page
	}) => {
		await openPicker(page);
		await expect(search(page)).toBeFocused();
		await expect(
			page.locator(`${PICKER} .blockleaf-emoji-picker__heading`).first()
		).toHaveText('Smileys & emotion');
		await expect(
			page.locator(`${PICKER} .blockleaf-emoji-picker__heading`).last()
		).toHaveText('Flags');
		// The first emoji is chosen, and named below the grid.
		await expect(options(page).first()).toHaveAttribute(
			'aria-selected',
			'true'
		);
		await expect(footer(page)).toHaveText('grinning face');

		// Nine to a row.
		const [first, tenth] = await Promise.all([
			options(page).nth(0).boundingBox(),
			options(page).nth(9).boundingBox()
		]);
		expect(tenth!.y).toBeGreaterThan(first!.y);
		expect(Math.abs(tenth!.x - first!.x)).toBeLessThan(2);
	});

	test('Enter puts the chosen emoji where /emoji was', async ({ page }) => {
		await openPicker(page);
		await page.keyboard.press('Enter');
		await expect(page.locator(PICKER)).toHaveCount(0);
		await expect(paragraph(page)).toHaveText('😀');
		await expect(page.locator(EDITOR)).toBeFocused();
	});

	test('searches by name, keyword or :shortcode', async ({ page }) => {
		await openPicker(page);
		await search(page).fill(':tada');
		await expect(
			page.locator(`${PICKER} .blockleaf-emoji-picker__heading`)
		).toHaveText(['Results']);
		await expect(options(page).first()).toHaveAttribute(
			'aria-label',
			'party popper'
		);
		await search(page).fill('rocket');
		await expect(footer(page)).toHaveText('rocket');
		await page.keyboard.press('Enter');
		await expect(paragraph(page)).toHaveText('🚀');
	});

	test('says so when nothing matches', async ({ page }) => {
		await openPicker(page);
		await search(page).fill('zzzzzz');
		await expect(options(page)).toHaveCount(0);
		await expect(
			page.locator(`${PICKER} .blockleaf-emoji-picker__status`)
		).toHaveText('No emoji found');
	});

	test('the arrow keys move through the grid, and a click picks', async ({
		page
	}) => {
		await openPicker(page);
		await page.keyboard.press('ArrowRight');
		await expect(options(page).nth(1)).toHaveAttribute(
			'aria-selected',
			'true'
		);
		await page.keyboard.press('ArrowDown');
		await expect(options(page).nth(10)).toHaveAttribute(
			'aria-selected',
			'true'
		);
		await page.keyboard.press('ArrowUp');
		await page.keyboard.press('ArrowLeft');
		await expect(options(page).nth(0)).toHaveAttribute(
			'aria-selected',
			'true'
		);

		await options(page).nth(2).hover();
		await expect(footer(page)).toHaveText(
			'grinning face with smiling eyes'
		);
		await options(page).nth(2).click();
		await expect(paragraph(page)).toHaveText('😄');
	});

	test('Escape goes back to the slash menu', async ({ page }) => {
		await openPicker(page);
		await page.keyboard.press('Escape');
		await expect(page.locator(PICKER)).toHaveCount(0);
		await expect(page.locator(EDITOR)).toBeFocused();
		await expect(paragraph(page)).toHaveText('/emoji');
	});

	test('typing :smile in the text still opens the inline list', async ({
		page
	}) => {
		await open(page);
		await page.keyboard.type(' :smile');
		await expect(
			page.locator(`${MENU} [role="option"]`).first()
		).toBeVisible();
	});

	test('has no accessibility violations', async ({ page }) => {
		await openPicker(page);
		const results = await new AxeBuilder({ page })
			.include(PICKER)
			.analyze();
		expect(results.violations).toEqual([]);
	});
});
