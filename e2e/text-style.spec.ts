import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * PA-05, PA-06, PA-07, PA-10, PA-11 and PA-22. Shortcuts, bubble-menu buttons, a palette and a
 * block-menu entry acting on a real selection — and the colour a token
 * actually resolves to, which only a browser computes.
 */

const open = async (page: Page, text: string) => {
	await page.goto('/');
	await page.locator(EDITOR).click();
	await expect(page.locator(EDITOR)).toBeFocused();
	await page.keyboard.type(text);
};

/**
 * Selects the last `count` characters typed, and waits until the editor's
 * own selection — not just the browser's — covers them. A shortcut sent
 * before the editor has read the selection acts on the old, empty one.
 */
const selectBack = async (page: Page, count: number) => {
	for (let index = 0; index < count; index += 1) {
		await page.keyboard.press('Shift+ArrowLeft');
	}
	await page.waitForFunction((size) => {
		type Dom = HTMLElement & {
			editor?: { state: { selection: { from: number; to: number } } };
		};
		const selection = document.querySelector<Dom>('.tiptap.ProseMirror')
			?.editor?.state.selection;
		return (
			selection !== undefined && selection.to - selection.from === size
		);
	}, count);
};

test.describe('subscript and superscript', () => {
	test('Mod-, and Mod-. toggle them, never both at once', async ({
		page
	}) => {
		await open(page, 'H2');
		await selectBack(page, 1);

		await page.keyboard.press('ControlOrMeta+,');
		await expect(page.locator(`${EDITOR} sub`)).toHaveText('2');

		await page.keyboard.press('ControlOrMeta+.');
		await expect(page.locator(`${EDITOR} sup`)).toHaveText('2');
		await expect(page.locator(`${EDITOR} sub`)).toHaveCount(0);
		await expect(page.locator('.sandbox__json')).toContainText(
			'"type": "superscript"'
		);
	});

	test('the bubble menu offers them where the subpath is loaded', async ({
		page
	}) => {
		await open(page, 'x2');
		await selectBack(page, 1);

		await page.getByRole('button', { name: 'Superscript' }).click();
		await expect(page.locator(`${EDITOR} sup`)).toHaveText('2');
		await expect(
			page.getByRole('button', { name: 'Superscript' })
		).toHaveAttribute('aria-pressed', 'true');
	});

	test('the bubble menu does not offer them where it is not', async ({
		page
	}) => {
		await page.goto('/?without=textstyle');
		await page.locator(EDITOR).click();
		await page.keyboard.type('x2');
		await selectBack(page, 1);

		await expect(
			page.getByRole('toolbar', { name: 'Text formatting' })
		).toBeVisible();
		await expect(
			page.getByRole('button', { name: 'Superscript' })
		).toHaveCount(0);
	});
});

test.describe('text alignment', () => {
	test('Mod-Shift-E centres a paragraph, and again takes it off', async ({
		page
	}) => {
		await open(page, 'Centred');
		const paragraph = page.locator(`${EDITOR} p`).first();

		await page.keyboard.press('ControlOrMeta+Shift+e');
		await expect(paragraph).toHaveCSS('text-align', 'center');
		await expect(page.locator('.sandbox__json')).toContainText(
			'"textAlign": "center"'
		);

		await page.keyboard.press('ControlOrMeta+Shift+e');
		await expect(paragraph).not.toHaveAttribute('style', /text-align/);
		await expect(page.locator('.sandbox__json')).not.toContainText(
			'textAlign'
		);
	});

	test('the block menu aligns the block it was opened on', async ({
		page
	}) => {
		await open(page, 'Right');
		await page.keyboard.press('Shift+F10');
		const menu = page.getByRole('menu', { name: 'Block actions' });
		await expect(menu).toBeVisible();

		await menu.getByRole('menuitem', { name: 'Right' }).click();
		await expect(page.locator(`${EDITOR} p`).first()).toHaveCSS(
			'text-align',
			'right'
		);
	});

	test('an editor without the text styles shows a stored alignment and offers no menu entry', async ({
		page
	}) => {
		await page.goto('/?without=textstyle');
		await page.locator(EDITOR).click();
		await page.evaluate(() => {
			type Dom = HTMLElement & {
				editor?: {
					commands: { setContent: (content: unknown) => boolean };
				};
			};
			document
				.querySelector<Dom>('.tiptap.ProseMirror')
				?.editor?.commands.setContent({
					type: 'doc',
					content: [
						{
							type: 'paragraph',
							attrs: { textAlign: 'center' },
							content: [{ type: 'text', text: 'Kept' }]
						}
					]
				});
		});
		const paragraph = page.locator(`${EDITOR} p`, { hasText: 'Kept' });
		await expect(paragraph).toHaveCSS('text-align', 'center');

		await paragraph.click();
		await page.keyboard.press('Shift+F10');
		const menu = page.getByRole('menu', { name: 'Block actions' });
		await expect(menu).toBeVisible();
		await expect(
			menu.getByRole('menuitem', { name: 'Center' })
		).toHaveCount(0);
	});
});

test.describe('text color', () => {
	test('the palette colours the selection with a token', async ({ page }) => {
		await open(page, 'Warning');
		await selectBack(page, 7);

		await page.getByRole('button', { name: 'Color', exact: true }).click();
		const palette = page.getByRole('radiogroup', {
			name: 'Text',
			exact: true
		});
		await expect(palette).toBeVisible();
		await palette.getByRole('radio', { name: 'Red', exact: true }).click();

		const span = page.locator(`${EDITOR} span[data-color="red"]`);
		await expect(span).toHaveText('Warning');
		await expect(span).toHaveCSS('color', 'rgb(185, 28, 28)');
		await expect(page.locator('.sandbox__json')).toContainText(
			'"color": "red"'
		);
	});

	test('the same token is a lighter red on the dark theme', async ({
		page
	}) => {
		await page.emulateMedia({ colorScheme: 'dark' });
		await open(page, 'Warning');
		await selectBack(page, 7);
		await page.getByRole('button', { name: 'Color', exact: true }).click();
		await page
			.getByRole('radiogroup', { name: 'Text', exact: true })
			.getByRole('radio', { name: 'Red', exact: true })
			.click();

		await expect(
			page.locator(`${EDITOR} span[data-color="red"]`)
		).toHaveCSS('color', 'rgb(248, 113, 113)');
	});

	test('the palette works from the keyboard', async ({ page }) => {
		await open(page, 'Note');
		await selectBack(page, 4);
		const button = page.getByRole('button', { name: 'Color', exact: true });
		await expect(button).toBeVisible();
		await button.focus();
		await page.keyboard.press('Enter');

		// Focus lands on the text group's "Default"; two steps right is Brown.
		const text = page.getByRole('radiogroup', {
			name: 'Text',
			exact: true
		});
		await expect(
			text.getByRole('radio', { name: 'Default' })
		).toBeFocused();
		await page.keyboard.press('ArrowRight');
		await page.keyboard.press('ArrowRight');
		await expect(
			text.getByRole('radio', { name: 'Brown', exact: true })
		).toBeFocused();
		await page.keyboard.press('Enter');

		await expect(
			page.locator(`${EDITOR} span[data-color="brown"]`)
		).toHaveText('Note');
	});
});

test.describe('font family', () => {
	test('the font panel sets the selection in a family token', async ({
		page
	}) => {
		await open(page, 'Quote');
		await selectBack(page, 5);

		await page.getByRole('button', { name: 'Font' }).click();
		const group = page.getByRole('radiogroup', { name: 'Typeface' });
		await expect(group).toBeVisible();
		await expect(
			group.getByRole('radio', { name: 'Default' })
		).toBeFocused();
		await group.getByRole('radio', { name: 'Serif', exact: true }).click();

		const span = page.locator(`${EDITOR} span[data-font-family="serif"]`);
		await expect(span).toHaveText('Quote');
		await expect(span).toHaveCSS('font-family', /serif/);
		await expect(page.locator('.sandbox__json')).toContainText(
			'"family": "serif"'
		);
	});
});

test.describe('the default font', () => {
	const fontOf = (page: Page, selector: string) =>
		page
			.locator(selector)
			.first()
			.evaluate((element) => getComputedStyle(element).fontFamily);

	test("is the host page's, until --bl-font-body is set", async ({
		page
	}) => {
		await open(page, 'Host');
		await page.addStyleTag({
			content: 'body { font-family: Papyrus, fantasy }'
		});
		expect(await fontOf(page, `${EDITOR} p`)).toBe('Papyrus, fantasy');

		await page.addStyleTag({
			content: '.blockleaf-editor { --bl-font-body: Optima, serif }'
		});
		expect(await fontOf(page, `${EDITOR} p`)).toBe('Optima, serif');
	});

	test('a named typeface resolves to its own stack', async ({ page }) => {
		await open(page, 'Typed');
		await selectBack(page, 5);
		await page.getByRole('button', { name: 'Font' }).click();
		await page
			.getByRole('radiogroup', { name: 'Typeface' })
			.getByRole('radio', { name: 'Georgia' })
			.click();
		expect(
			await fontOf(page, `${EDITOR} span[data-font-family="georgia"]`)
		).toMatch(/^Georgia/);
	});
});

test.describe('font size', () => {
	const openPanel = async (page: Page, text: string) => {
		await open(page, text);
		await selectBack(page, text.length);
		await page.getByRole('button', { name: 'Font' }).click();
		await expect(
			page
				.getByRole('radiogroup', { name: 'Typeface' })
				.getByRole('radio', { name: 'Default' })
		).toBeFocused();
	};

	test('Tab reaches the field, then the common sizes', async ({ page }) => {
		await openPanel(page, 'Big');

		await page.keyboard.press('Tab');
		const field = page.getByRole('spinbutton', { name: 'Custom size' });
		await expect(field).toBeFocused();
		// The size the text is drawn at now.
		await expect(field).toHaveAttribute('placeholder', '16');

		await page.keyboard.press('Tab');
		const size = page.getByRole('radiogroup', { name: 'Size' });
		await expect(
			size.getByRole('radio', { name: 'Default' })
		).toBeFocused();
		await page.keyboard.press('End');
		await expect(size.getByRole('radio', { name: '96' })).toBeFocused();
		await page.keyboard.press('Enter');

		const span = page.locator(`${EDITOR} span[data-font-size="96"]`);
		await expect(span).toHaveText('Big');
		await expect(span).toHaveCSS('font-size', '96px');
	});

	test('any size can be typed, and the text keeps its selection', async ({
		page
	}) => {
		await openPanel(page, 'Fine print');
		const field = page.getByRole('spinbutton', { name: 'Custom size' });
		await field.fill('10.5');
		await field.press('Enter');

		const span = page.locator(`${EDITOR} span[data-font-size="10.5"]`);
		await expect(span).toHaveText('Fine print');
		await expect(span).toHaveCSS('font-size', '10.5px');
		await expect(page.locator('.sandbox__json')).toContainText(
			'"size": 10.5'
		);
		// Focus is back in the document, on the same words.
		await page.keyboard.press('ControlOrMeta+b');
		await expect(page.locator(`${EDITOR} strong`)).toHaveText('Fine print');
	});

	test('the font panel has no accessibility violations', async ({ page }) => {
		await openPanel(page, 'Panel');
		const results = await new AxeBuilder({ page })
			.include('.blockleaf-font-panel')
			.analyze();
		expect(results.violations).toEqual([]);
	});
});

test.describe('background colour', () => {
	test('the colour panel sets a background token on the highlight', async ({
		page
	}) => {
		await open(page, 'Shaded');
		await selectBack(page, 6);
		await page.getByRole('button', { name: 'Color', exact: true }).click();

		await page
			.getByRole('radiogroup', { name: 'Background' })
			.getByRole('radio', { name: 'Blue', exact: true })
			.click();

		const mark = page.locator(`${EDITOR} mark[data-color="blue"]`);
		await expect(mark).toHaveText('Shaded');
		await expect(mark).toHaveCSS('background-color', 'rgb(219, 232, 254)');
		await expect(page.locator('.sandbox__json')).toContainText(
			'"type": "highlight"'
		);
	});
});
