import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { EDITOR, dropFile } from './helpers.js';

/**
 * PA-12 to PA-14. Video, audio and files arrive the way images do — dropped,
 * pasted or picked — and become their own blocks. Which block a file becomes,
 * and how a click on a player or a link behaves inside the editor, is
 * browser behaviour jsdom cannot show.
 */

const open = async (page: Page, path = '/?media') => {
	await page.goto(path);
	await page.locator(EDITOR).click();
};

const json = (page: Page) => page.locator('.sandbox__json');

test.describe('media blocks', () => {
	test('a dropped video becomes a video block with controls', async ({
		page
	}) => {
		await open(page);
		await dropFile(page, 'launch.mp4', 'start', 'video/mp4');

		const video = page.locator(`${EDITOR} video.blockleaf-video`);
		await expect(video).toBeVisible({ timeout: 10000 });
		await expect(video).toHaveAttribute('controls', '');
		await expect(video).toHaveAttribute('src', '/media/launch.mp4');
		await expect(json(page)).toContainText('"type": "video"');
	});

	test('a dropped sound becomes audio, named after the file', async ({
		page
	}) => {
		await open(page);
		await dropFile(page, 'voice_memo.m4a', 'start', 'audio/mp4');

		const audio = page.locator(`${EDITOR} audio.blockleaf-audio`);
		await expect(audio).toBeAttached({ timeout: 10000 });
		await expect(audio).toHaveAttribute('aria-label', 'voice memo');
		await expect(json(page)).toContainText('"type": "audio"');
	});

	test('any other file becomes a file block, and a click does not leave the page', async ({
		page
	}) => {
		await open(page);
		await dropFile(page, 'report.pdf', 'start', 'application/pdf');

		const file = page.locator(`${EDITOR} a.blockleaf-attachment`);
		await expect(file).toBeVisible({ timeout: 10000 });
		await expect(file).toContainText('report.pdf');
		await expect(file).toContainText('4 B');

		const url = page.url();
		await file.click();
		expect(page.url()).toBe(url);
		await expect(
			page.locator(
				`${EDITOR} a.blockleaf-attachment.ProseMirror-selectednode`
			)
		).toBeVisible();
		await expect(
			page.getByRole('toolbar', { name: 'Media' })
		).toBeVisible();
		await expect(json(page)).toContainText('"mime": "application/pdf"');
	});

	test('a selected video can be aligned and captioned from its toolbar', async ({
		page
	}) => {
		await open(page);
		await dropFile(page, 'launch.mp4', 'start', 'video/mp4');
		const video = page.locator(`${EDITOR} video`);
		await expect(video).toBeVisible({ timeout: 10000 });

		// Near the top middle: the controls are along the bottom, and the
		// drag handle sits over the top-left corner when there is no gutter.
		await video.click({ position: { x: 150, y: 16 } });
		const toolbar = page.getByRole('toolbar', { name: 'Media' });
		await expect(toolbar).toBeVisible();

		await toolbar.getByRole('button', { name: 'Align centre' }).click();
		await expect(video).toHaveAttribute('data-align', 'center');

		await toolbar.getByRole('button', { name: 'Toggle caption' }).click();
		await expect(page.locator(EDITOR)).toBeFocused();
		await page.keyboard.type('Launch day');
		await expect(page.locator(`${EDITOR} figure > figcaption`)).toHaveText(
			'Launch day'
		);
		// Unaligned, the caption follows the video into the middle.
		await expect(page.locator(`${EDITOR} figcaption`)).toHaveCSS(
			'text-align',
			'center'
		);
	});

	test('the slash menu offers video, audio and file', async ({ page }) => {
		await open(page);
		await page.keyboard.type('/');
		const menu = page.getByRole('listbox');
		for (const name of ['Video', 'Audio', 'File']) {
			await expect(menu.getByRole('option', { name })).toBeVisible();
		}
	});

	test('without the media subpath a PDF is refused and only images upload', async ({
		page
	}) => {
		await open(page, '/');
		await dropFile(page, 'report.pdf', 'start', 'application/pdf');
		await expect(page.locator('.sandbox__upload-error')).toBeVisible();
		await expect(
			page.locator(`${EDITOR} .blockleaf-attachment`)
		).toHaveCount(0);
	});
});

test.describe('the Upload and Embed popup', () => {
	const POPUP = '.blockleaf-media-picker';

	/** An empty line, then `/<name>` and Enter. */
	const choose = async (
		page: Page,
		name: string,
		path = '/?media&embeds'
	) => {
		await open(page, path);
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.press('Delete');
		await page.keyboard.type(`/${name}`);
		await page.keyboard.press('Enter');
		await expect(page.locator(POPUP)).toBeVisible();
	};

	test('/image opens on Upload, whose button opens the file picker', async ({
		page
	}) => {
		await choose(page, 'image');
		const tabs = page.locator(`${POPUP} [role="tab"]`);
		await expect(tabs).toHaveText(['Upload', 'Embed']);
		await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
		const button = page.getByRole('button', { name: 'Upload image' });
		await expect(button).toBeFocused();

		const [chooser] = await Promise.all([
			page.waitForEvent('filechooser'),
			button.click()
		]);
		await chooser.setFiles({
			name: 'photo.png',
			mimeType: 'image/png',
			buffer: Buffer.from(
				'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
				'base64'
			)
		});
		await expect(page.locator(`${EDITOR} img`)).toBeVisible({
			timeout: 10000
		});
		await expect(page.locator(`${EDITOR}`)).not.toContainText('/image');
	});

	test('the Embed tab puts an address into the block', async ({ page }) => {
		await choose(page, 'video');
		await page.getByRole('tab', { name: 'Embed' }).click();
		const field = page.getByRole('textbox', { name: 'Media address' });
		await expect(field).toBeFocused();
		await expect(field).toHaveAttribute('placeholder', 'Enter URL');

		await field.fill('clip.mp4');
		await page.getByRole('button', { name: 'Embed video' }).click();
		await expect(page.getByRole('alert')).toHaveText(
			'Use a link that starts with https://.'
		);

		await field.fill('https://cdn.test/clip.mp4');
		await page.keyboard.press('Enter');
		const video = page.locator(`${EDITOR} video.blockleaf-video`);
		await expect(video).toHaveAttribute('src', 'https://cdn.test/clip.mp4');
		await expect(page.locator(POPUP)).toHaveCount(0);
		await expect(page.locator(EDITOR)).not.toContainText('/video');
	});

	test('the arrow keys move between the tabs, and Escape goes back', async ({
		page
	}) => {
		await choose(page, 'audio');
		await page.getByRole('tab', { name: 'Upload' }).focus();
		await page.keyboard.press('ArrowRight');
		await expect(page.getByRole('tab', { name: 'Embed' })).toBeFocused();
		await expect(page.getByRole('tab', { name: 'Embed' })).toHaveAttribute(
			'aria-selected',
			'true'
		);
		await page.keyboard.press('Escape');
		await expect(page.locator(POPUP)).toHaveCount(0);
		await expect(page.locator(EDITOR)).toBeFocused();
		await expect(page.locator(EDITOR)).toContainText('/audio');
	});

	test('/embed makes a link to a media file its own block', async ({
		page
	}) => {
		await open(page, '/?media&embeds');
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.press('Delete');
		await page.keyboard.type('/embed');
		await page.keyboard.press('Enter');
		await page
			.getByRole('textbox', { name: 'Embed address' })
			.fill('https://cdn.test/song.mp3');
		await page.keyboard.press('Enter');
		await expect(
			page.locator(`${EDITOR} audio.blockleaf-audio`)
		).toHaveAttribute('src', 'https://cdn.test/song.mp3');
		await expect(page.locator(`${EDITOR} iframe`)).toHaveCount(0);
	});

	test('has no accessibility violations', async ({ page }) => {
		await choose(page, 'file');
		let results = await new AxeBuilder({ page }).include(POPUP).analyze();
		expect(results.violations).toEqual([]);
		await page.getByRole('tab', { name: 'Embed' }).click();
		results = await new AxeBuilder({ page }).include(POPUP).analyze();
		expect(results.violations).toEqual([]);
	});
});
