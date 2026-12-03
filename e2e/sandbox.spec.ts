import { expect, test } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * The workbench itself: its tabs, the "All features" switch and the device
 * preview. Nothing here ships, but a broken workbench hides broken features.
 */
test.describe('the sandbox', () => {
	test('shows one tab at a time, the editor first', async ({ page }) => {
		await page.goto('/');
		await page.locator(EDITOR).click();
		await page.keyboard.type('Hello there');

		await expect(page.locator(EDITOR)).toBeVisible();
		await expect(page.locator('.sandbox__json')).toBeHidden();

		await page.getByRole('tab', { name: 'Document' }).click();
		await expect(page.locator('.sandbox__json')).toBeVisible();
		await expect(page.locator('.sandbox__json')).toContainText(
			'Hello there'
		);
		await expect(page.locator(EDITOR)).toBeHidden();

		await page.getByRole('tab', { name: 'Renderer' }).click();
		await expect(page.locator('.sandbox__rendered')).toContainText(
			'Hello there'
		);
	});

	test('the switch turns every opt-in feature on, and keeps the text', async ({
		page
	}) => {
		await page.goto('/');
		await page.locator(EDITOR).click();
		await page.keyboard.type('Kept');

		await page.getByRole('switch', { name: 'All features' }).check();
		await expect(page).toHaveURL(/[?&]all/);
		await expect(page.locator(EDITOR)).toContainText('Kept');

		// Columns come from an opt-in subpath.
		await page.locator(EDITOR).click();
		await page.keyboard.press('ControlOrMeta+End');
		await page.keyboard.press('Enter');
		await page.keyboard.type('/columns');
		await page.keyboard.press('Enter');
		await page.keyboard.press('Enter');
		await expect(
			page.locator(`${EDITOR} .blockleaf-columns`)
		).toBeVisible();
	});

	test('the phone preview is a phone-wide frame, and edits come back', async ({
		page
	}) => {
		await page.goto('/');
		await page.getByRole('button', { name: 'Phone' }).click();

		const frame = page.locator('.sandbox__device');
		await expect(frame).toBeVisible();
		expect((await frame.boundingBox())!.width).toBeCloseTo(390, -1);

		const inner = page.frameLocator('.sandbox__device').locator(EDITOR);
		await inner.click();
		await inner.pressSequentially('From the phone');
		await expect(page.locator('.sandbox__json')).toContainText(
			'From the phone'
		);

		await page.getByRole('button', { name: 'Full' }).click();
		await expect(page.locator(EDITOR)).toContainText('From the phone');
	});
});
