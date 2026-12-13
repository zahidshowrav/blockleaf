import { expect, test, type Page } from '@playwright/test';

import { EDITOR } from './helpers.js';

/**
 * Embeds. The slash menu's address field takes focus away from the editor,
 * and a frame swallows clicks unless the page stops it — both are things
 * only a browser shows.
 */

const PLAYER = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';

const open = async (page: Page) => {
	// The tests never reach the real provider: every frame gets an empty page.
	await page.route(
		/youtube-nocookie\.com|player\.vimeo\.com|stackblitz\.com|codesandbox\.io|jsfiddle\.net|figma\.com|docs\.google\.com|miro\.com|soundcloud\.com|drawsql\.app|twitch\.tv/,
		(route) =>
			route.fulfill({ contentType: 'text/html', body: '<html></html>' })
	);
	await page.goto('/?embeds');
	await page.locator(EDITOR).click();
};

const json = (page: Page) => page.locator('.sandbox__json');

const frame = (page: Page) => page.locator(`${EDITOR} iframe.blockleaf-embed`);

/** Pastes text the way the browser does, with a real `paste` event. */
const paste = (page: Page, text: string) =>
	page.locator(EDITOR).evaluate((element, value) => {
		const clipboardData = new DataTransfer();
		clipboardData.setData('text/plain', value);
		element.dispatchEvent(
			new ClipboardEvent('paste', {
				clipboardData,
				bubbles: true,
				cancelable: true
			})
		);
	}, text);

const insertFromSlashMenu = async (page: Page, url: string) => {
	await page.keyboard.type('/embed');
	await page.keyboard.press('Enter');
	const field = page.getByRole('textbox', { name: 'Embed address' });
	await expect(field).toBeFocused();
	await field.fill(url);
	await field.press('Enter');
};

test.describe('embeds', () => {
	for (const [name, link, src, height] of [
		[
			'StackBlitz',
			'https://stackblitz.com/edit/angular',
			'https://stackblitz.com/edit/angular?embed=1',
			500
		],
		[
			'CodeSandbox',
			'https://codesandbox.io/s/new',
			'https://codesandbox.io/embed/new',
			500
		],
		[
			'JSFiddle',
			'https://jsfiddle.net/zalun/NmudS/',
			'https://jsfiddle.net/zalun/NmudS/embedded/',
			500
		],
		[
			'Figma',
			'https://www.figma.com/design/BAZsTPbh6W1r66Bdo/Example',
			'https://embed.figma.com/design/BAZsTPbh6W1r66Bdo?embed-host=blockleaf',
			450
		],
		[
			'Google Docs',
			'https://docs.google.com/document/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit',
			'https://docs.google.com/document/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/preview',
			500
		],
		[
			'Miro',
			'https://miro.com/app/board/o9J_kkQxX78=/',
			'https://miro.com/app/live-embed/o9J_kkQxX78=/',
			500
		],
		[
			'SoundCloud',
			'https://soundcloud.com/forss/flickermood',
			'https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fforss%2Fflickermood',
			166
		],
		[
			'DrawSQL',
			'https://drawsql.app/teams/templates/diagrams/koel',
			'https://drawsql.app/teams/templates/diagrams/koel/embed',
			500
		],
		[
			'GitHub',
			'https://github.com/octocat/Hello-World',
			'https://stackblitz.com/github/octocat/Hello-World?embed=1&ctl=1&view=editor',
			500
		]
	] as const) {
		test(`a ${name} link becomes its embed`, async ({ page }) => {
			await open(page);
			await insertFromSlashMenu(page, link);
			await expect(frame(page)).toHaveAttribute('src', src);
			const box = await frame(page).boundingBox();
			expect(Math.round(box!.height)).toBe(height);
		});
	}

	test('a Twitch player names the page it plays on', async ({ page }) => {
		await open(page);
		await insertFromSlashMenu(page, 'https://www.twitch.tv/monstercat');
		await expect(frame(page)).toHaveAttribute(
			'src',
			'https://player.twitch.tv/?channel=monstercat&parent=localhost'
		);
		await expect(json(page)).toContainText(
			'"src": "https://player.twitch.tv/?channel=monstercat"'
		);
	});

	test('the slash menu asks for an address and embeds the player', async ({
		page
	}) => {
		await open(page);
		await insertFromSlashMenu(
			page,
			'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
		);

		await expect(frame(page)).toHaveAttribute('src', PLAYER);
		await expect(frame(page)).toHaveAttribute('title', 'YouTube video');
		await expect(json(page)).toContainText('"type": "embed"');
		await expect(page.locator(EDITOR)).not.toContainText('/embed');
	});

	test('the address field says why it refused an address, and Escape goes back', async ({
		page
	}) => {
		await open(page);
		await page.keyboard.type('/embed');
		await page.keyboard.press('Enter');
		const field = page.getByRole('textbox', { name: 'Embed address' });
		await field.fill('https://example.com/video');
		await field.press('Enter');

		await expect(page.getByRole('alert')).toContainText(
			'This link cannot be embedded'
		);
		await expect(field).toHaveAttribute('aria-invalid', 'true');
		await expect(frame(page)).toHaveCount(0);

		await field.press('Escape');
		await expect(field).toHaveCount(0);
		await expect(page.locator(EDITOR)).toBeFocused();
		await expect(page.locator(EDITOR)).toContainText('/embed');
	});

	test('the address field says which sites and files it takes', async ({
		page
	}) => {
		await open(page);
		await page.keyboard.type('/embed');
		await page.keyboard.press('Enter');
		const field = page.getByRole('textbox', { name: 'Embed address' });
		await expect(field).toHaveAttribute('placeholder', 'Paste a link');
		const help = page.locator('.blockleaf-url-picker__help');
		await expect(help).toContainText('StackBlitz');
		await expect(help).toContainText('Google Docs');
		await expect(help).toContainText('video, audio and other files');
		await expect(field).toHaveAccessibleDescription(/Works with YouTube/);

		// Both tabs are as wide as the other media pickers.
		const width = async () =>
			(await page.locator('.blockleaf-media-picker').boundingBox())!
				.width;
		const embedWidth = await width();
		await page.getByRole('tab', { name: 'Upload' }).click();
		expect(await width()).toBe(embedWidth);
		await page.keyboard.press('Escape');
		await page.keyboard.press('Control+a');
		await page.keyboard.press('Backspace');
		await page.keyboard.type('/image');
		await page.keyboard.press('Enter');
		expect(await width()).toBe(embedWidth);
	});

	test('a supported link pasted alone on an empty line becomes an embed', async ({
		page
	}) => {
		await open(page);
		await paste(page, 'https://vimeo.com/76979871');

		await expect(frame(page)).toHaveAttribute(
			'src',
			'https://player.vimeo.com/video/76979871'
		);
	});

	test('a click selects the embed rather than reaching the player, and the toolbar sizes it', async ({
		page
	}) => {
		await open(page);
		await insertFromSlashMenu(page, 'https://youtu.be/dQw4w9WgXcQ');
		await expect(frame(page)).toBeVisible();
		// A new embed is selected; move off it first.
		await page.keyboard.press('ArrowDown');
		await expect(frame(page)).not.toHaveClass(/ProseMirror-selectednode/);

		// The editor lies over an unselected frame, which is the point; the
		// click lands where the frame is drawn.
		await frame(page).click({ force: true });
		await expect(frame(page)).toHaveClass(/ProseMirror-selectednode/);
		const toolbar = page.getByRole('toolbar', { name: 'Media' });
		await expect(toolbar).toBeVisible();

		await toolbar.getByRole('button', { name: 'Full width' }).click();
		await expect(frame(page)).toHaveAttribute('data-width', 'full');
		await expect(page.locator('.blockleaf-resize')).toBeVisible();

		// Selected, the player takes the click.
		await frame(page).click();
		await expect
			.poll(() => page.evaluate(() => document.activeElement?.tagName))
			.toBe('IFRAME');
	});

	test('a resized embed keeps its width after the drag', async ({ page }) => {
		await page.route(/youtube-nocookie\.com/, (route) =>
			route.fulfill({ contentType: 'text/html', body: '<html></html>' })
		);
		await page.goto('/?embeds&media');
		await page.locator(EDITOR).click();
		await insertFromSlashMenu(page, 'https://youtu.be/dQw4w9WgXcQ');
		await expect(page.locator('.blockleaf-resize')).toBeVisible();

		const before = (await frame(page).boundingBox())!.width;
		const handle = page.locator(
			'.blockleaf-resize__handle[data-side="right"]'
		);
		const box = (await handle.boundingBox())!;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x - 300, box.y + box.height / 2, {
			steps: 5
		});
		await page.mouse.up();

		await expect(json(page)).toContainText(/"width": \d+/);
		const stored = Number(await frame(page).getAttribute('width'));
		expect(stored).toBeLessThan(before - 200);
		// Drawn at the stored width, not back at the width of the page.
		await expect
			.poll(async () => (await frame(page).boundingBox())!.width)
			.toBeCloseTo(stored, 0);
		// The height follows the player's shape.
		const after = (await frame(page).boundingBox())!;
		expect(after.width / after.height).toBeCloseTo(16 / 9, 1);
	});

	test('a code embed takes a height from its bottom handle; a video has none', async ({
		page
	}) => {
		await page.route(/codepen\.io|youtube-nocookie\.com/, (route) =>
			route.fulfill({ contentType: 'text/html', body: '<html></html>' })
		);
		await page.goto('/?embeds&media');
		await page.locator(EDITOR).click();
		await insertFromSlashMenu(
			page,
			'https://codepen.io/someone/pen/abcDEF1'
		);
		const bottom = page.locator(
			'.blockleaf-resize__handle[data-side="bottom"]'
		);
		await expect(bottom).toBeVisible();
		const before = (await frame(page).boundingBox())!.height;
		const box = (await bottom.boundingBox())!;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2, box.y + 150, { steps: 5 });
		await page.mouse.up();
		await expect(json(page)).toContainText(/"height": \d+/);
		await expect
			.poll(async () => (await frame(page).boundingBox())!.height)
			.toBeGreaterThan(before + 100);

		// The keyboard does the same, 50 pixels a press.
		const stored = Math.round((await frame(page).boundingBox())!.height);
		await page.keyboard.press('Alt+Shift+ArrowDown');
		await expect
			.poll(async () =>
				Math.round((await frame(page).boundingBox())!.height)
			)
			.toBe(stored + 50);

		// A double click gives it back its own height.
		await bottom.dblclick();
		await expect
			.poll(async () =>
				Math.round((await frame(page).boundingBox())!.height)
			)
			.toBe(Math.round(before));

		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Enter');
		await insertFromSlashMenu(page, 'https://youtu.be/dQw4w9WgXcQ');
		await expect(page.locator('.blockleaf-resize')).toBeVisible();
		await expect(bottom).toBeHidden();
	});

	test('a new embed starts at 640px, and its caption is as wide as it', async ({
		page
	}) => {
		await page.route(/youtube-nocookie\.com/, (route) =>
			route.fulfill({ contentType: 'text/html', body: '<html></html>' })
		);
		await page.goto('/?embeds&media');
		await page.locator(EDITOR).click();
		await insertFromSlashMenu(page, 'https://youtu.be/dQw4w9WgXcQ');
		await expect(frame(page)).toHaveAttribute('width', '640');

		const toolbar = page.getByRole('toolbar', { name: 'Media' });
		await toolbar.getByRole('button', { name: 'Add caption' }).click();
		await page.keyboard.type('Under the player');
		await page.getByRole('button', { name: 'Centre caption' }).click();

		const caption = page.locator(`${EDITOR} .blockleaf-caption`);
		const player = (await frame(page).boundingBox())!;
		const under = (await caption.boundingBox())!;
		expect(under.x).toBeCloseTo(player.x, 0);
		expect(under.width).toBeCloseTo(player.width, 0);
		await expect(caption).toHaveCSS('text-align', 'center');

		// At full width, the figure and its caption are the page's width.
		await frame(page).click({ force: true });
		await toolbar.getByRole('button', { name: 'Full width' }).click();
		await expect(frame(page)).toHaveAttribute('data-width', 'full');
		const contentWidth = await page.locator(EDITOR).evaluate((element) => {
			const style = getComputedStyle(element);
			return (
				element.clientWidth -
				parseFloat(style.paddingLeft) -
				parseFloat(style.paddingRight)
			);
		});
		await expect
			.poll(async () => (await caption.boundingBox())!.width)
			.toBeCloseTo(contentWidth, 0);
	});

	test('a link preview asks for an address, shows its host, then what the host fetched', async ({
		page
	}) => {
		await open(page);
		// The sandbox's server would fetch the real page; the test answers instead.
		await page.route(/\/api\/link-preview\?/, (route) =>
			route.fulfill({
				json: {
					title: 'A page at /notes',
					description: 'Filled in by the test, as a host would.',
					siteName: 'example.com'
				}
			})
		);
		await page.keyboard.type('/preview');
		await page.keyboard.press('Enter');
		const field = page.getByRole('textbox', {
			name: 'Link preview address'
		});
		await expect(field).toBeFocused();
		await field.fill('http://example.com/a');
		await field.press('Enter');
		await expect(page.getByRole('alert')).toContainText('https://');

		await field.fill('https://example.com/notes');
		await field.press('Enter');
		const card = page.locator(`${EDITOR} a.blockleaf-link-preview`);
		await expect(card).toHaveAttribute('href', 'https://example.com/notes');
		await expect(card).toContainText('A page at /notes');
		await expect(json(page)).toContainText('"title": "A page at /notes"');

		// A click selects the card; it does not follow the link.
		const url = page.url();
		await page.keyboard.press('ArrowDown');
		await card.click();
		expect(page.url()).toBe(url);
		await expect(card).toHaveClass(/ProseMirror-selectednode/);
		await expect(
			page.getByRole('toolbar', { name: 'Media' })
		).toBeVisible();
	});

	test('a link preview resizes, lines up and takes a new link', async ({
		page
	}) => {
		await open(page);
		await page.route(/\/api\/link-preview\?/, (route) => {
			const url = new URL(route.request().url()).searchParams.get('url');
			return route.fulfill({
				json: { title: `Page ${new URL(url!).pathname}` }
			});
		});
		await page.keyboard.type('/preview');
		await page.keyboard.press('Enter');
		const field = page.getByRole('textbox', {
			name: 'Link preview address'
		});
		await field.fill('https://example.com/one');
		await field.press('Enter');
		const card = page.locator(`${EDITOR} a.blockleaf-link-preview`);
		await expect(card).toContainText('Page /one');
		await card.click();
		await expect(card).toHaveClass(/ProseMirror-selectednode/);

		// Narrower from the right-hand handle, then centred.
		const before = (await card.boundingBox())!.width;
		const handle = page.locator(
			'.blockleaf-resize__handle[data-side="right"]'
		);
		const box = (await handle.boundingBox())!;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x - 300, box.y + box.height / 2, {
			steps: 5
		});
		await page.mouse.up();
		await expect(json(page)).toContainText(/"width": \d+/);
		await expect
			.poll(async () => (await card.boundingBox())!.width)
			.toBeLessThan(before - 200);
		const toolbar = page.getByRole('toolbar', { name: 'Media' });
		await toolbar.getByRole('button', { name: 'Align centre' }).click();
		await expect(card).toHaveAttribute('data-align', 'center');

		// Change link: the same card, fetched again for the new page.
		await toolbar.getByRole('button', { name: 'Change link' }).click();
		const address = page.getByRole('textbox', {
			name: 'Link preview address'
		});
		await expect(address).toBeFocused();
		await address.fill('https://example.com/two');
		await address.press('Enter');
		await expect(card).toHaveAttribute('href', 'https://example.com/two');
		await expect(card).toContainText('Page /two');
		await expect(card).toHaveAttribute('data-align', 'center');
	});
});
