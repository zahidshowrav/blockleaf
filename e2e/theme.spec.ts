import { expect, test, type Page } from '@playwright/test';

const EDITOR = '.blockleaf-editor .ProseMirror';

/** The bubble toolbar's background, once some text is selected. */
const toolbarBackground = async (page: Page) => {
	await page.locator(EDITOR).click();
	await page.keyboard.type('Some words');
	await page.keyboard.press('Shift+Home');
	const toolbar = page.locator('.blockleaf-bubble-menu').first();
	await expect(toolbar).toBeVisible();
	return toolbar.evaluate((node) => getComputedStyle(node).backgroundColor);
};

const isDark = (color: string) => {
	const [r = 0, g = 0, b = 0] = (color.match(/\d+/g) ?? []).map(Number);
	return (r + g + b) / 3 < 128;
};

test.describe('the sandbox theme switch', () => {
	test('starts in the system theme and switches the editor and its menus', async ({
		page
	}) => {
		await page.emulateMedia({ colorScheme: 'dark' });
		await page.goto('/');
		const editor = page.locator('.blockleaf-editor').first();
		const toggle = page.getByRole('switch', { name: 'Dark mode' });
		await expect(toggle).toBeChecked();
		await expect(editor).toHaveAttribute('data-theme', 'dark');
		expect(isDark(await toolbarBackground(page))).toBe(true);

		// Light on a dark system: the editor and the toolbar inside it.
		await toggle.click();
		await expect(editor).toHaveAttribute('data-theme', 'light');
		expect(page.url()).toContain('theme=light');
		expect(isDark(await toolbarBackground(page))).toBe(false);

		// The slash menu, on the body, takes the editor's theme too.
		await page.keyboard.press('End');
		await page.keyboard.press('Enter');
		await page.keyboard.type('/');
		const slash = page.locator('.blockleaf-slash-menu');
		await expect(slash).toBeVisible();
		expect(
			isDark(
				await slash.evaluate(
					(node) => getComputedStyle(node).backgroundColor
				)
			)
		).toBe(false);
	});

	test('keeps the choice across a reload', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' });
		await page.goto('/?theme=dark');
		await expect(
			page.getByRole('switch', { name: 'Dark mode' })
		).toBeChecked();
		await expect(page.locator('.blockleaf-editor').first()).toHaveAttribute(
			'data-theme',
			'dark'
		);
		expect(
			await page.evaluate(
				() => document.documentElement.style.colorScheme
			)
		).toBe('dark');
	});
});
