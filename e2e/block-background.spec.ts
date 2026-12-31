import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * A block's background colour, set from the block menu. The menu is
 * portalled out of the editor, so whether its swatches show the colours at
 * all — and whether the coloured block still reads — needs a browser.
 */

const open = async (page: Page, text: string) => {
	await page.goto('/');
	await page.locator(EDITOR).click();
	await page.keyboard.type(text);
};

/** Opens the block menu's Background palette. */
const openPalette = async (page: Page) => {
	await page.keyboard.press('Shift+F10');
	await menu(page).getByRole('menuitem', { name: 'Background' }).click();
	const palette = page.getByRole('radiogroup', { name: 'Background' });
	await expect(palette).toBeVisible();
	return palette;
};

/** A pick comes back to the menu; Escape there goes back to the text. */
const closeMenu = async (page: Page) => {
	await page.keyboard.press('Escape');
	await expect(menu(page)).toBeHidden();
};

const menu = (page: Page) => page.getByRole('menu', { name: 'Block actions' });

test.describe('block background colour', () => {
	test('the block menu colours the block it was opened on, and Default takes it off', async ({
		page
	}) => {
		await open(page, 'A note worth seeing');
		const palette = await openPalette(page);
		await palette
			.getByRole('radio', { name: 'Yellow', exact: true })
			.click();
		const paragraph = page.locator(`${EDITOR} p`).first();
		await expect(paragraph).toHaveAttribute('data-background', 'yellow');
		await expect(paragraph).toHaveCSS(
			'background-color',
			'rgb(254, 240, 138)'
		);
		await expect(page.locator('.sandbox__json')).toContainText(
			'"backgroundColor": "yellow"'
		);

		await closeMenu(page);
		const again = await openPalette(page);
		await expect(
			again.getByRole('radio', { name: 'Yellow', exact: true })
		).toHaveAttribute('aria-checked', 'true');
		await again.getByRole('radio', { name: 'Default' }).click();
		await expect(paragraph).not.toHaveAttribute('data-background');
		await expect(page.locator('.sandbox__json')).not.toContainText(
			'backgroundColor'
		);
	});

	test("the palette shows the editor's colours, a host's own too, though it is outside the editor", async ({
		page
	}) => {
		await open(page, 'Swatches');
		await page.addStyleTag({
			content: '.blockleaf-editor { --bl-highlight-blue: rgb(1, 2, 3) }'
		});
		const palette = await openPalette(page);
		const swatch = (name: string) =>
			palette
				.getByRole('radio', { name, exact: true })
				.locator('.blockleaf-color-panel__background');
		await expect(swatch('Blue')).toHaveCSS(
			'background-color',
			'rgb(1, 2, 3)'
		);
		await expect(swatch('Strong red')).toHaveCSS(
			'background-color',
			'rgb(252, 165, 165)'
		);
	});

	test('a coloured block and the menu have no accessibility violations', async ({
		page
	}) => {
		await open(page, 'Readable on every colour');
		for (const color of ['Gray', 'Red', 'Strong purple']) {
			const palette = await openPalette(page);
			await palette
				.getByRole('radio', { name: color, exact: true })
				.click();
			await closeMenu(page);
			const results = await new AxeBuilder({ page })
				.include(EDITOR)
				.analyze();
			expect(results.violations).toEqual([]);
		}

		await openPalette(page);
		const results = await new AxeBuilder({ page })
			.include('.blockleaf-block-menu')
			.include('.blockleaf-menu-flyout')
			.analyze();
		expect(results.violations).toEqual([]);
	});
});
