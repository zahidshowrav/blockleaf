import { expect, test, type Page } from '@playwright/test';

import { EDITOR, dropFile } from './helpers.js';

/**
 * HD-10. A caption sits beside the table, inside a `figure`, so where the
 * caret goes on Enter and Backspace is decided by the browser's selection —
 * which jsdom cannot show.
 */

const captionedTable = async (page: Page) => {
	await page.goto('/');
	await page.locator(EDITOR).click();
	await page.keyboard.type('||| ');
	await expect(page.locator(`${EDITOR} table`)).toBeVisible();

	// The caption belongs to the whole table, so it is in the block menu.
	await page.keyboard.press('Shift+F10');
	await page
		.getByRole('menu', { name: 'Block actions' })
		.getByRole('menuitem', { name: 'Add caption' })
		.click();
	// Tiptap's `focus()` lands a frame later. Keys typed before it go to the
	// menu item, which is about to unmount, and are lost.
	await expect(page.locator(EDITOR)).toBeFocused();
};

test.describe('table caption', () => {
	test('a caption is typed under the table, and Enter leaves it', async ({
		page
	}) => {
		await captionedTable(page);

		const editor = page.locator(EDITOR);
		const caption = editor.locator('figure > figcaption');
		await expect(caption).toBeVisible();
		await expect(caption).toHaveAttribute(
			'data-placeholder',
			'Write a caption'
		);

		await page.keyboard.type('Sales by quarter');
		await expect(caption).toHaveText('Sales by quarter');

		await page.keyboard.press('Enter');
		await page.keyboard.type('After');
		await expect(caption).toHaveText('Sales by quarter');
		await expect(editor.locator('figure + p')).toHaveText('After');

		const json = page.locator('.sandbox__json');
		await expect(json).toContainText('"type": "figure"');
		await expect(json).toContainText('"type": "caption"');
		await expect(json).toContainText('Sales by quarter');
	});

	test('Backspace in an empty caption removes it and goes back to the table', async ({
		page
	}) => {
		await captionedTable(page);

		await page.keyboard.press('Backspace');

		const editor = page.locator(EDITOR);
		await expect(editor.locator('figure')).toHaveCount(0);
		await expect(editor.locator('table')).toBeVisible();

		// The caret is back in the last cell.
		await page.keyboard.type('last');
		await expect(editor.locator('td').last()).toHaveText('last');
	});

	test('deleting the table deletes its caption with it', async ({ page }) => {
		await captionedTable(page);
		await page.keyboard.type('Goes too');

		await page.locator(`${EDITOR} td`).first().click();
		await page.keyboard.press('Shift+F10');
		await page
			.getByRole('menu', { name: 'Block actions' })
			.getByRole('menuitem', { name: 'Delete', exact: true })
			.click();

		const editor = page.locator(EDITOR);
		await expect(editor.locator('table')).toHaveCount(0);
		await expect(editor.locator('figure')).toHaveCount(0);
		await expect(page.locator('.sandbox__json')).not.toContainText(
			'Goes too'
		);
	});

	test('the block menu of a table offers only whole-table actions', async ({
		page
	}) => {
		await page.goto('/');
		await page.locator(EDITOR).click();
		await page.keyboard.type('||| ');
		await expect(page.locator(`${EDITOR} table`)).toBeVisible();

		await page.keyboard.press('Shift+F10');
		const menu = page.getByRole('menu', { name: 'Block actions' });
		await expect(menu).toBeVisible();
		await expect(
			menu.getByRole('group', { name: 'Turn into' })
		).toHaveCount(0);
		await expect(
			menu.getByRole('menuitem', { name: 'Add caption' })
		).toBeVisible();
		await expect(
			menu.getByRole('menuitem', { name: 'Remove caption' })
		).toHaveCount(0);
		await menu.getByRole('menuitem', { name: 'Add caption' }).click();
		await expect(page.locator(EDITOR)).toBeFocused();

		await page.locator(`${EDITOR} td`).first().click();
		await page.keyboard.press('Shift+F10');
		await expect(
			menu.getByRole('menuitem', { name: 'Remove caption' })
		).toBeVisible();
		await expect(
			menu.getByRole('menuitem', { name: 'Add caption' })
		).toHaveCount(0);
		await page.keyboard.press('Escape');

		// The row and column menus keep to rows and columns. Back into a
		// cell first: the controls show only while the editor has focus.
		await page.locator(`${EDITOR} td`).first().click();
		await expect(
			page.locator('.blockleaf-table-controls__handle[data-axis="row"]')
		).toBeVisible();
		await page.keyboard.press('Control+Alt+r');
		const rowMenu = page.getByRole('menu', { name: 'Row actions' });
		await expect(rowMenu).toBeVisible();
		for (const name of ['Delete table', 'Add caption', 'Remove caption']) {
			await expect(rowMenu.getByRole('menuitem', { name })).toHaveCount(
				0
			);
		}
	});
});

/**
 * PA-20. An image takes the same caption, from the image's own toolbar. The
 * image stays an atom beside its caption, so the caret moving between the two
 * is again the browser's selection, not jsdom's.
 */
const captionedImage = async (page: Page, path = '/') => {
	await page.goto(path);
	await page.locator(EDITOR).click();
	await dropFile(page, 'red-balloon.png');
	const image = page.locator(`${EDITOR} img.blockleaf-image`);
	await expect(image).toBeVisible({ timeout: 10000 });

	await image.click();
	await page
		.getByRole('toolbar', { name: 'Image' })
		.getByRole('button', { name: 'Add caption' })
		.click();
	await expect(page.locator(EDITOR)).toBeFocused();
};

test.describe('image caption', () => {
	test('a caption is typed under the image, and Enter leaves it', async ({
		page
	}) => {
		await captionedImage(page);

		const editor = page.locator(EDITOR);
		const caption = editor.locator('figure > figcaption');
		await expect(editor.locator('figure > img')).toBeVisible();
		await expect(caption).toHaveAttribute(
			'data-placeholder',
			'Write a caption'
		);

		await page.keyboard.type('Photo: Ada');
		await expect(caption).toHaveText('Photo: Ada');

		await page.keyboard.press('Enter');
		await page.keyboard.type('After');
		await expect(caption).toHaveText('Photo: Ada');
		await expect(editor.locator('figure + p')).toHaveText('After');

		const json = page.locator('.sandbox__json');
		await expect(json).toContainText('"type": "figure"');
		await expect(json).toContainText('Photo: Ada');
	});

	test('Backspace in an empty caption removes it and selects the image', async ({
		page
	}) => {
		await captionedImage(page);

		await page.keyboard.press('Backspace');

		const editor = page.locator(EDITOR);
		await expect(editor.locator('figure')).toHaveCount(0);
		await expect(
			editor.locator('img.blockleaf-image.ProseMirror-selectednode')
		).toBeVisible();
		// The image toolbar is back, because the image is selected again.
		await expect(
			page.getByRole('toolbar', { name: 'Image' })
		).toBeVisible();
	});

	test('deleting the image deletes its caption with it', async ({ page }) => {
		await captionedImage(page);
		await page.keyboard.type('gone');

		await page.locator(`${EDITOR} figure > img`).click();
		await page
			.getByRole('toolbar', { name: 'Image' })
			.getByRole('button', { name: 'Delete image' })
			.click();

		const editor = page.locator(EDITOR);
		await expect(editor.locator('figure')).toHaveCount(0);
		await expect(editor.locator('figcaption')).toHaveCount(0);
		await expect(page.locator('.sandbox__json')).not.toContainText('gone');
	});
});

/**
 * PA-21. The caption toolbar, from `@blockleaf/editor/media`: it appears for
 * a caret in a caption, and stands down for a selection, which the text
 * toolbar owns.
 */
test.describe('caption toolbar', () => {
	test('aligns a caption on its own, and back to following the image', async ({
		page
	}) => {
		await captionedImage(page, '/?media');
		await page.keyboard.type('Photo: Ada');

		const toolbar = page.getByRole('toolbar', { name: 'Caption' });
		await expect(toolbar).toBeVisible();
		const left = toolbar.getByRole('button', {
			name: 'Align caption left'
		});
		const right = toolbar.getByRole('button', {
			name: 'Align caption right'
		});
		// The image is unaligned, so the caption reads as left.
		await expect(left).toHaveAttribute('aria-pressed', 'true');

		await right.click();
		const caption = page.locator(`${EDITOR} figcaption`);
		await expect(caption).toHaveCSS('text-align', 'right');
		await expect(right).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator('.sandbox__json')).toContainText(
			'"textAlign": "right"'
		);

		await right.click();
		await expect(caption).toHaveCSS('text-align', 'start');
		await expect(page.locator('.sandbox__json')).not.toContainText(
			'"textAlign"'
		);
	});

	test('stands down for a selection, so the text toolbar can link it', async ({
		page
	}) => {
		await captionedImage(page, '/?media');
		await page.keyboard.type('Photo');
		await expect(
			page.getByRole('toolbar', { name: 'Caption' })
		).toBeVisible();

		await page.keyboard.press('Shift+Home');
		await expect(
			page.getByRole('toolbar', { name: 'Caption' })
		).toBeHidden();
		await expect(
			page.getByRole('toolbar', { name: 'Text formatting' })
		).toBeVisible();
	});

	test('removes the caption', async ({ page }) => {
		await captionedImage(page, '/?media');
		await page.keyboard.type('gone');
		await page
			.getByRole('toolbar', { name: 'Caption' })
			.getByRole('button', { name: 'Remove caption' })
			.click();
		await expect(page.locator(`${EDITOR} figure`)).toHaveCount(0);
		await expect(page.locator(`${EDITOR} img`)).toBeVisible();
	});
});
