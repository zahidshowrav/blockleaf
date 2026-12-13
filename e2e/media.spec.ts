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

	test('any other file becomes a file block, with its download button at the end', async ({
		page
	}) => {
		await open(page);
		await dropFile(page, 'report.pdf', 'start', 'application/pdf');

		const file = page.locator(`${EDITOR} .blockleaf-attachment`);
		await expect(file).toBeVisible({ timeout: 10000 });
		await expect(file).toContainText('report.pdf');
		const size = file.locator('.blockleaf-attachment__size');
		await expect(size).toHaveText('4 B');
		const download = file.getByRole('link', {
			name: 'Download report.pdf, 4 B'
		});
		await expect(download).toHaveAttribute('href', '/media/report.pdf');
		await expect(download).toHaveAttribute('download', 'report.pdf');

		// The button sits at the card's far end, with the size just before it.
		const card = (await file.boundingBox())!;
		const button = (await download.boundingBox())!;
		const label = (await size.boundingBox())!;
		expect(card.x + card.width - (button.x + button.width)).toBeLessThan(
			16
		);
		expect(label.x + label.width).toBeLessThanOrEqual(button.x);

		// A click on the card selects it; only the button downloads.
		const url = page.url();
		await file.locator('.blockleaf-attachment__name').click();
		expect(page.url()).toBe(url);
		await expect(file).toHaveClass(/ProseMirror-selectednode/);
		await expect(
			page.getByRole('toolbar', { name: 'Media' })
		).toBeVisible();
		await expect(json(page)).toContainText('"mime": "application/pdf"');
	});

	for (const [name, file, type, selector] of [
		['a file', 'report.pdf', 'application/pdf', '.blockleaf-attachment'],
		['audio', 'voice_memo.m4a', 'audio/mp4', 'audio.blockleaf-audio']
	] as const) {
		test(`${name} can be resized, aligned and set to full width`, async ({
			page
		}) => {
			await open(page);
			await dropFile(page, file, 'start', type);
			const block = page.locator(`${EDITOR} ${selector}`);
			await expect(block).toBeAttached({ timeout: 10000 });
			await block.click({ position: { x: 4, y: 4 }, force: true });
			const toolbar = page.getByRole('toolbar', { name: 'Media' });
			await expect(toolbar).toBeVisible();

			await toolbar.getByRole('button', { name: 'Align right' }).click();
			await expect(block).toHaveAttribute('data-align', 'right');
			const content = (await page.locator(EDITOR).boundingBox())!;
			const right = (await block.boundingBox())!;
			expect(right.x + right.width).toBeGreaterThan(
				content.x + content.width - 80
			);

			await toolbar.getByRole('button', { name: 'Full width' }).click();
			await expect(block).toHaveAttribute('data-width', 'full');
			await toolbar.getByRole('button', { name: 'Full width' }).click();
			await expect(block).not.toHaveAttribute('data-width', 'full');

			const before = (await block.boundingBox())!.width;
			const handle = page.locator(
				'.blockleaf-resize__handle[data-side="left"]'
			);
			await expect(handle).toBeVisible();
			const box = (await handle.boundingBox())!;
			await page.mouse.move(
				box.x + box.width / 2,
				box.y + box.height / 2
			);
			await page.mouse.down();
			await page.mouse.move(box.x - 120, box.y + box.height / 2, {
				steps: 5
			});
			await page.mouse.up();
			await expect(json(page)).toContainText(/"width": \d+/);
			await expect
				.poll(async () => (await block.boundingBox())!.width)
				.toBeGreaterThan(before + 100);

			await toolbar.getByRole('button', { name: 'Add caption' }).click();
			await expect(
				page.locator(`${EDITOR} figure ${selector}`)
			).toBeAttached();
		});
	}

	test('a selected video can be aligned and captioned from its toolbar', async ({
		page
	}) => {
		await open(page);
		await dropFile(page, 'launch.mp4', 'start', 'video/mp4');
		const video = page.locator(`${EDITOR} video`);
		await expect(video).toBeVisible({ timeout: 10000 });

		// Near the top middle: the controls are along the bottom, and the
		// drag handle sits over the top-left corner when there is no gutter.
		await video.click({ position: { x: 150, y: 16 }, force: true });
		const toolbar = page.getByRole('toolbar', { name: 'Media' });
		await expect(toolbar).toBeVisible();

		await toolbar.getByRole('button', { name: 'Align centre' }).click();
		await expect(video).toHaveAttribute('data-align', 'center');

		await toolbar.getByRole('button', { name: 'Add caption' }).click();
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

	test('Replace video puts a new address in, keeping the size, alignment and caption', async ({
		page
	}) => {
		await page.route(/youtube-nocookie\.com/, (route) =>
			route.fulfill({ contentType: 'text/html', body: '<html></html>' })
		);
		await open(page, '/?media&embeds');
		await dropFile(page, 'launch.mp4', 'start', 'video/mp4');
		const video = page.locator(`${EDITOR} video`);
		await expect(video).toBeVisible({ timeout: 10000 });
		await video.click({ position: { x: 150, y: 16 }, force: true });
		const toolbar = page.getByRole('toolbar', { name: 'Media' });
		await toolbar.getByRole('button', { name: 'Align centre' }).click();
		await toolbar.getByRole('button', { name: 'Add caption' }).click();
		await page.keyboard.type('Launch day');
		await video.click({ position: { x: 150, y: 16 }, force: true });

		await toolbar.getByRole('button', { name: 'Replace video' }).click();
		const tabs = page.locator('.blockleaf-bubble-menu [role="tab"]');
		await expect(tabs).toHaveText(['Upload', 'Embed']);
		await expect(
			page.getByRole('button', { name: 'Upload video' })
		).toBeFocused();
		const results = await new AxeBuilder({ page })
			.include('.blockleaf-bubble-menu')
			.analyze();
		expect(results.violations).toEqual([]);

		await page.getByRole('tab', { name: 'Embed' }).click();
		const field = page.getByRole('textbox', { name: 'Media address' });
		await field.fill('http://cdn.test/b.mp4');
		await field.press('Enter');
		await expect(page.getByRole('alert')).toContainText('https://');
		await field.fill('https://cdn.test/b.mp4');
		await field.press('Enter');
		await expect(video).toHaveAttribute('src', 'https://cdn.test/b.mp4');
		await expect(video).toHaveAttribute('data-align', 'center');
		await expect(page.locator(`${EDITOR} figcaption`)).toHaveText(
			'Launch day'
		);

		// A video page turns the block into an embed, in the same place.
		await expect(toolbar).toBeVisible();
		await toolbar.getByRole('button', { name: 'Replace video' }).click();
		await page.getByRole('tab', { name: 'Embed' }).click();
		await field.fill('https://youtu.be/dQw4w9WgXcQ');
		await field.press('Enter');
		const frame = page.locator(`${EDITOR} figure iframe.blockleaf-embed`);
		await expect(frame).toHaveAttribute('data-align', 'center');
		await expect(page.locator(`${EDITOR} video`)).toHaveCount(0);
		await expect(page.locator(`${EDITOR} figcaption`)).toHaveText(
			'Launch day'
		);

		// An embed's Replace has the same two tabs, open on Embed.
		await expect(toolbar).toBeVisible();
		await toolbar.getByRole('button', { name: 'Replace embed' }).click();
		await expect(
			page.locator('.blockleaf-bubble-menu [role="tab"]')
		).toHaveText(['Upload', 'Embed']);
		await expect(page.getByRole('tab', { name: 'Embed' })).toHaveAttribute(
			'aria-selected',
			'true'
		);
		const address = page.getByRole('textbox', { name: 'Embed address' });
		await expect(address).toBeFocused();
		await address.fill('https://example.com/nothing');
		await address.press('Enter');
		await expect(page.getByRole('alert')).toContainText(
			'cannot be embedded'
		);
		await address.press('Escape');
		await expect(toolbar).toBeVisible();
	});

	test('the Replace panel keeps its side when a shorter tab opens', async ({
		page
	}) => {
		await open(page);
		await dropFile(page, 'old.mp4', 'start', 'video/mp4');
		const video = page.locator(`${EDITOR} video`);
		await expect(video).toHaveAttribute('src', '/media/old.mp4', {
			timeout: 10000
		});
		await video.click({ position: { x: 150, y: 16 }, force: true });
		const toolbar = page.getByRole('toolbar', { name: 'Media' });
		await toolbar.getByRole('button', { name: 'Replace video' }).click();
		await page.getByRole('tab', { name: 'Embed' }).click();
		const field = page.getByRole('textbox', { name: 'Media address' });
		await field.fill('https://youtu.be/dQw4w9WgXcQ');
		await field.press('Enter');
		const frame = page.locator(`${EDITOR} iframe.blockleaf-embed`);
		await expect(frame).toBeVisible();

		await toolbar.getByRole('button', { name: 'Replace embed' }).click();
		const panel = page.locator(
			'.blockleaf-bubble-menu .blockleaf-media-picker'
		);
		await expect(panel).toBeVisible();
		const below = async () => {
			const box = await panel.boundingBox();
			const block = await frame.boundingBox();
			return box!.y > block!.y;
		};
		const startedBelow = await below();

		// Each button in the panel has a border, as in the slash menu.
		for (const name of ['Replace embed', 'Upload media']) {
			if (name === 'Upload media')
				await page.getByRole('tab', { name: 'Upload' }).click();
			const button = panel.getByRole('button', { name, exact: true });
			await expect(button).toHaveCSS('border-top-style', 'solid');
			await expect(button).not.toHaveCSS('border-top-width', '0px');
		}
		await page.waitForTimeout(200);
		expect(await below()).toBe(startedBelow);
		await page.getByRole('tab', { name: 'Embed' }).click();
		await page.waitForTimeout(200);
		expect(await below()).toBe(startedBelow);
	});

	test('Replace video uploads a new file into the same block', async ({
		page
	}) => {
		await open(page);
		await dropFile(page, 'old.mp4', 'start', 'video/mp4');
		const video = page.locator(`${EDITOR} video`);
		await expect(video).toHaveAttribute('src', '/media/old.mp4', {
			timeout: 10000
		});
		await video.click({ position: { x: 150, y: 16 }, force: true });
		const toolbar = page.getByRole('toolbar', { name: 'Media' });
		await toolbar.getByRole('button', { name: 'Align right' }).click();
		const [chooser] = await Promise.all([
			page.waitForEvent('filechooser'),
			(async () => {
				await toolbar
					.getByRole('button', { name: 'Replace video' })
					.click();
				await page
					.getByRole('button', { name: 'Upload video' })
					.click();
			})()
		]);
		expect(chooser.isMultiple()).toBe(false);
		await chooser.setFiles({
			name: 'new.mp4',
			mimeType: 'video/mp4',
			buffer: Buffer.from([0, 0, 0, 24])
		});
		await expect(video).toHaveAttribute('src', '/media/new.mp4', {
			timeout: 10000
		});
		await expect(video).toHaveAttribute('data-align', 'right');
		await expect(page.locator(`${EDITOR} video`)).toHaveCount(1);
	});

	test('the image toolbar offers Replace image, with the same tabs', async ({
		page
	}) => {
		await open(page, '/?media&embeds');
		await dropFile(page, 'old.png', 'start', 'image/png');
		const image = page.locator(`${EDITOR} img`);
		await expect(image).toBeVisible({ timeout: 10000 });
		await image.click();
		const toolbar = page.getByRole('toolbar', { name: 'Image' });
		await toolbar.getByRole('button', { name: 'Replace image' }).click();
		await expect(
			page.locator('.blockleaf-bubble-menu [role="tab"]')
		).toHaveText(['Upload', 'Embed']);
		await page.getByRole('tab', { name: 'Embed' }).click();
		const field = page.getByRole('textbox', { name: 'Media address' });
		await field.fill('https://youtu.be/dQw4w9WgXcQ');
		await field.press('Enter');
		await expect(page.getByRole('alert')).toContainText('not a file');
		await field.fill('https://cdn.test/new.png');
		await field.press('Enter');
		await expect(image).toHaveAttribute('src', 'https://cdn.test/new.png');
		await expect(page.locator(`${EDITOR} img`)).toHaveCount(1);
	});

	test('a file and an audio clip can be renamed from the toolbar', async ({
		page
	}) => {
		await open(page);
		await dropFile(page, 'report.pdf', 'start', 'application/pdf');
		const file = page.locator(`${EDITOR} .blockleaf-attachment`);
		await expect(file).toBeVisible({ timeout: 10000 });
		await file.locator('.blockleaf-attachment__name').click();
		const toolbar = page.getByRole('toolbar', { name: 'Media' });
		await toolbar.getByRole('button', { name: 'Rename' }).click();
		const field = page.getByRole('textbox', { name: 'File name' });
		await expect(field).toBeFocused();
		await expect(field).toHaveValue('report.pdf');
		await field.fill('Annual report.pdf');
		await field.press('Enter');
		await expect(file).toContainText('Annual report.pdf');
		await expect(
			file.locator('.blockleaf-attachment__download')
		).toHaveAttribute('download', 'Annual report.pdf');

		await dropFile(page, 'voice_memo.m4a', 'end', 'audio/mp4');
		const audio = page.locator(`${EDITOR} audio`);
		await expect(audio).toBeAttached({ timeout: 10000 });
		await audio.click({ position: { x: 4, y: 4 }, force: true });
		await toolbar.getByRole('button', { name: 'Rename' }).click();
		const title = page.getByRole('textbox', { name: 'Audio title' });
		await title.fill('Interview, part one');
		await title.press('Enter');
		await expect(audio).toHaveAttribute(
			'aria-label',
			'Interview, part one'
		);

		await expect(json(page)).toContainText(
			'"title": "Interview, part one"'
		);
	});

	test('a click on a player selects its block again later', async ({
		page
	}) => {
		await open(page);
		await dropFile(page, 'launch.mp4', 'start', 'video/mp4');
		await dropFile(page, 'voice_memo.m4a', 'end', 'audio/mp4');
		const toolbar = page.getByRole('toolbar', { name: 'Media' });
		for (const selector of ['audio', 'video']) {
			const player = page.locator(`${EDITOR} ${selector}`);
			await expect(player).toBeAttached({ timeout: 10000 });
			// Elsewhere first, so the block has lost the selection.
			await page.locator(`${EDITOR} p`).last().click();
			await expect(player).not.toHaveClass(/ProseMirror-selectednode/);
			// On the controls, along the bottom of the player.
			const box = (await player.boundingBox())!;
			await page.mouse.click(
				box.x + box.width / 2,
				box.y + box.height - 8
			);
			await expect(player).toHaveClass(/ProseMirror-selectednode/);
			await expect(toolbar).toBeVisible();
			await expect(page.locator('.blockleaf-resize')).toBeVisible();
		}
	});

	test('the slash menu offers video, audio and file', async ({ page }) => {
		await open(page);
		await page.keyboard.type('/');
		const menu = page.getByRole('listbox');
		for (const name of ['Video', 'Audio', 'File']) {
			// The name starts with the title; Embed's description says "video"
			// too.
			await expect(
				menu.getByRole('option', { name: new RegExp(`^${name} `) })
			).toBeVisible();
		}
	});

	test('without the media blocks a PDF is refused and only images upload', async ({
		page
	}) => {
		await open(page, '/?without=media');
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
