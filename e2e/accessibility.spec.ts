import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { EDITOR, dropFile } from './helpers.js';

/**
 * The browser half of CH-05, widened by HD-01 to every surface the chrome
 * puts on screen.
 *
 * The unit suite runs axe over each surface in jsdom, which has no layout —
 * so colour contrast, focus visibility and anything that depends on where an
 * element actually ends up can only be checked here.
 */

const violations = async (page: Page, selector: string) =>
	(await new AxeBuilder({ page }).include(selector).analyze()).violations;

const openEditor = async (page: Page) => {
	await page.goto('/');
	await page.locator(EDITOR).click();
};

test.describe('Chrome accessibility in a real browser', () => {
	test('the editor at rest has no violations', async ({ page }) => {
		await openEditor(page);

		expect(await violations(page, '.blockleaf-editor')).toEqual([]);
	});

	test('the slash menu has no violations, contrast included', async ({
		page
	}) => {
		await openEditor(page);
		await page.keyboard.type('/');
		await expect(page.locator('.blockleaf-slash-menu')).toBeVisible();

		expect(await violations(page, '.blockleaf-slash-menu')).toEqual([]);
	});

	test('the bubble menu has no violations, contrast included', async ({
		page
	}) => {
		await openEditor(page);
		await page.keyboard.type('Some text to format');
		await page.keyboard.press('Shift+Home');
		await expect(page.locator('.blockleaf-bubble-menu')).toBeVisible();

		expect(await violations(page, '.blockleaf-bubble-menu')).toEqual([]);
	});

	test('the link editor has no violations', async ({ page }) => {
		await openEditor(page);
		await page.keyboard.type('Link this text');
		await page.keyboard.press('Shift+Home');
		await expect(page.locator('.blockleaf-bubble-menu')).toBeVisible();
		await page.keyboard.press('Control+k');
		await expect(page.getByLabel('Link address')).toBeFocused();

		expect(await violations(page, '.blockleaf-bubble-menu')).toEqual([]);
	});

	test('the table grid picker has no violations', async ({ page }) => {
		await openEditor(page);
		await page.keyboard.type('/table');
		await page.keyboard.press('Enter');
		await expect(page.locator('.blockleaf-grid-picker')).toBeVisible();

		expect(await violations(page, '.blockleaf-grid-picker')).toEqual([]);
	});

	// The menu is a scroll container, so axe wants it reachable by keyboard
	// rather than merely focusable in script — otherwise a keyboard user can
	// reach the items but never scroll to the ones below the fold.
	test('the block menu has no violations', async ({ page }) => {
		await openEditor(page);
		await page.keyboard.type('A block to act on');
		await page.keyboard.press('Shift+F10');
		await expect(
			page.getByRole('menu', { name: 'Block actions' })
		).toBeVisible();

		expect(await violations(page, '.blockleaf-block-menu')).toEqual([]);
	});

	test('the drag handle has no violations', async ({ page }) => {
		await openEditor(page);
		await page.keyboard.type('Hover me');
		await page.locator(`${EDITOR} p`).first().hover();
		await expect(page.locator('.blockleaf-block-handle')).toBeVisible();

		expect(
			await violations(page, '.blockleaf-block-handle-anchor')
		).toEqual([]);
	});

	test('the table and its controls have no violations', async ({ page }) => {
		await openEditor(page);
		await page.keyboard.type('||| ');
		await expect(page.locator(`${EDITOR} table`)).toBeVisible();

		// The header cells are filled first on purpose. An empty `th` is a real
		// axe finding, but it is also a brand-new table's honest state, and the
		// header semantics that answer it belong to HD-07.
		await page.keyboard.type('Name');
		await page.keyboard.press('Tab');
		await page.keyboard.type('Role');
		await page.keyboard.press('Tab');
		await page.keyboard.type('Since');

		expect(await violations(page, '.blockleaf-table-controls')).toEqual([]);
		expect(await violations(page, `${EDITOR} table`)).toEqual([]);
	});

	// The renderer has always emitted `scope`; the editor did not, so the same
	// document announced one way while it was edited and another once it was
	// published. Both now decide it the same way.
	test("a table's header cells carry scope", async ({ page }) => {
		await openEditor(page);
		await page.keyboard.type('||| ');
		await expect(page.locator(`${EDITOR} table`)).toBeVisible();

		await expect(page.locator(`${EDITOR} th`).first()).toHaveAttribute(
			'scope',
			'col'
		);
	});

	// The browser focuses the scroll box for a double-click on an empty
	// cell; the editor takes it back so typing still lands, with no ring.
	test('a double-click in an empty cell keeps the caret in the editor', async ({
		page
	}) => {
		await openEditor(page);
		await page.keyboard.type('||| ');
		const empty = page.locator(`${EDITOR} td`).first();
		await expect(empty).toBeVisible();
		await empty.dblclick();

		await expect(page.locator(EDITOR)).toBeFocused();
		await page.keyboard.type('typed');
		await expect(empty).toHaveText('typed');
	});

	// A scroll container nobody can focus is one nobody without a pointer can
	// scroll. prosemirror-tables owns the wrapper, so this is set on the DOM.
	test('a table sits in a reachable scroll region', async ({ page }) => {
		await openEditor(page);
		await page.keyboard.type('||| ');
		await expect(page.locator(`${EDITOR} table`)).toBeVisible();

		const wrapper = page.locator(`${EDITOR} .tableWrapper`);
		await expect(wrapper).toHaveAttribute('tabindex', '0');
		await expect(wrapper).toHaveAttribute('role', 'region');
		await expect(wrapper).toHaveAttribute(
			'aria-label',
			'Table, scrollable'
		);

		// `empty-table-header` is excepted, and only it. A header cell in a
		// table nobody has typed in yet is genuinely empty, and the editor
		// cannot invent its text. It carries an `aria-label` instead, which a
		// screen reader announces — axe's rule checks visible text only, so it
		// reports a cell that is in fact named. See table-a11y.test.ts.
		const results = await new AxeBuilder({ page })
			.include(`${EDITOR} .tableWrapper`)
			.disableRules(['empty-table-header'])
			.analyze();

		expect(results.violations).toEqual([]);
	});

	test('the row menu has no violations', async ({ page }) => {
		await openEditor(page);
		await page.keyboard.type('||| ');
		await expect(page.locator(`${EDITOR} table`)).toBeVisible();
		await page.keyboard.press('Control+Alt+r');
		await expect(
			page.getByRole('menu', { name: 'Row actions' })
		).toBeVisible();

		expect(await violations(page, '.blockleaf-table-menu')).toEqual([]);

		await page.keyboard.press('Enter');
		await expect(
			page.getByRole('radiogroup', { name: 'Background' })
		).toBeVisible();
		expect(await violations(page, '.blockleaf-table-menu')).toEqual([]);
		expect(await violations(page, '.blockleaf-menu-flyout')).toEqual([]);
	});

	test('the cell menu and its colour and align panels have no violations', async ({
		page
	}) => {
		await openEditor(page);
		await page.keyboard.type('||| ');
		await expect(page.locator(`${EDITOR} table`)).toBeVisible();
		await page.keyboard.press('Alt+F10');
		const menu = page.getByRole('toolbar', { name: 'Cell actions' });
		await expect(menu).toBeVisible();
		expect(await violations(page, '.blockleaf-bubble-menu')).toEqual([]);

		await menu.getByRole('button', { name: 'Cell color' }).click();
		await expect(
			page.getByRole('radiogroup', { name: 'Background' })
		).toBeVisible();
		expect(await violations(page, '.blockleaf-bubble-menu')).toEqual([]);
		await page.keyboard.press('Escape');

		await menu.getByRole('button', { name: 'Align' }).click();
		await expect(
			page.getByRole('radiogroup', { name: 'Vertical' })
		).toBeVisible();
		expect(await violations(page, '.blockleaf-bubble-menu')).toEqual([]);
	});

	test('a toggle has no violations, open or closed', async ({ page }) => {
		await openEditor(page);
		await page.keyboard.type('/toggle');
		await page.keyboard.press('Enter');
		await page.keyboard.type('Title');
		await page.keyboard.press('Enter');
		await page.keyboard.type('Body');

		expect(await violations(page, `${EDITOR} .blockleaf-details`)).toEqual(
			[]
		);
		await page.locator('.blockleaf-details__toggle').click();
		expect(await violations(page, `${EDITOR} .blockleaf-details`)).toEqual(
			[]
		);
	});

	test('the mention picker and a mention have no violations, contrast included', async ({
		page
	}) => {
		await page.goto('/?mentions');
		await page.locator(EDITOR).click();
		await page.keyboard.type('@a');
		await expect(
			page.locator('.blockleaf-mention-menu [role="option"]')
		).toHaveCount(3);
		expect(await violations(page, '.blockleaf-mention-menu')).toEqual([]);

		await page.keyboard.press('Enter');
		await expect(page.locator(`${EDITOR} .blockleaf-mention`)).toHaveCount(
			1
		);
		expect(await violations(page, `${EDITOR} p`)).toEqual([]);
	});

	test('the text color palette has no violations, contrast included', async ({
		page
	}) => {
		await page.goto('/?textstyle');
		await page.locator(EDITOR).click();
		await page.keyboard.type('Colour');
		for (let index = 0; index < 6; index += 1) {
			await page.keyboard.press('Shift+ArrowLeft');
		}
		await page.getByRole('button', { name: 'Color', exact: true }).click();
		const palette = page.getByRole('radiogroup', {
			name: 'Text',
			exact: true
		});
		await expect(palette).toBeVisible();

		expect(await violations(page, '.blockleaf-color-panel')).toEqual([]);

		await palette
			.getByRole('radio', { name: 'Yellow', exact: true })
			.click();
		await expect(page.locator(`${EDITOR} span[data-color]`)).toBeVisible();
		expect(await violations(page, `${EDITOR} p`)).toEqual([]);
	});

	test('the font panel has no violations', async ({ page }) => {
		await page.goto('/?textstyle');
		await page.locator(EDITOR).click();
		await page.keyboard.type('Type');
		for (let index = 0; index < 4; index += 1) {
			await page.keyboard.press('Shift+ArrowLeft');
		}
		await page.getByRole('button', { name: 'Font' }).click();
		await expect(page.locator('.blockleaf-font-panel')).toBeVisible();

		expect(await violations(page, '.blockleaf-font-panel')).toEqual([]);
	});

	test('the emoji picker has no violations, contrast included', async ({
		page
	}) => {
		await page.goto('/?emoji');
		await page.locator(EDITOR).click();
		await page.keyboard.type(':smile');
		await expect(
			page.locator('.blockleaf-emoji-menu [role="option"]').first()
		).toBeVisible();

		expect(await violations(page, '.blockleaf-emoji-menu')).toEqual([]);
	});

	test('a table of contents has no violations, contrast included', async ({
		page
	}) => {
		await page.goto('/?toc');
		await page.locator(EDITOR).click();
		await page.keyboard.type('# Intro');
		await page.keyboard.press('Enter');
		await page.keyboard.type('/contents');
		await expect(
			page.getByRole('option', { name: /Table of contents/ })
		).toBeVisible();
		await page.keyboard.press('Enter');
		await expect(page.locator('nav.blockleaf-toc a')).toHaveText('Intro');

		expect(await violations(page, 'nav.blockleaf-toc')).toEqual([]);
	});

	test('the word count has no violations, contrast included', async ({
		page
	}) => {
		await page.goto('/?toc');
		await page.locator(EDITOR).click();
		await page.keyboard.type('Counted words');
		await expect(page.getByLabel('Word count')).toContainText('2 words');

		expect(await violations(page, '.blockleaf-text-count')).toEqual([]);
	});

	test('a captioned table has no violations', async ({ page }) => {
		await openEditor(page);
		await page.keyboard.type('||| ');
		await expect(page.locator(`${EDITOR} table`)).toBeVisible();
		// Every header written, so the one rule the table test has to
		// except is not needed here.
		for (const heading of ['Name', 'Role', 'Team']) {
			await page.keyboard.type(heading);
			await page.keyboard.press('Tab');
		}
		await page.keyboard.press('Shift+F10');
		await page.getByRole('menuitem', { name: 'Add caption' }).click();
		// Tiptap's `focus()` lands a frame later; keys typed before it are lost.
		await expect(page.locator(EDITOR)).toBeFocused();
		await page.keyboard.type('People');
		await expect(page.locator(`${EDITOR} figcaption`)).toHaveText('People');

		expect(await violations(page, `${EDITOR} figure`)).toEqual([]);
	});

	test('a captioned image has no violations', async ({ page }) => {
		await openEditor(page);
		await dropFile(page, 'red-balloon.png');
		const image = page.locator(`${EDITOR} img`);
		await expect(image).toBeVisible();
		await image.click();
		await page
			.getByRole('toolbar', { name: 'Image' })
			.getByRole('button', { name: 'Add caption' })
			.click();
		await expect(page.locator(EDITOR)).toBeFocused();
		await page.keyboard.type('A red balloon over the river');
		await expect(page.locator(`${EDITOR} figcaption`)).toHaveText(
			'A red balloon over the river'
		);

		expect(await violations(page, `${EDITOR} figure`)).toEqual([]);
	});

	test('the caption toolbar has no violations, contrast included', async ({
		page
	}) => {
		await page.goto('/?media');
		await page.locator(EDITOR).click();
		await dropFile(page, 'red-balloon.png');
		const image = page.locator(`${EDITOR} img`);
		await expect(image).toBeVisible();
		await image.click();
		await page
			.getByRole('toolbar', { name: 'Image' })
			.getByRole('button', { name: 'Add caption' })
			.click();
		await expect(page.locator(EDITOR)).toBeFocused();
		await page.keyboard.type('Balloon');
		const toolbar = page.getByRole('toolbar', { name: 'Caption' });
		await expect(toolbar).toBeVisible();

		expect(
			await violations(page, '[role="toolbar"][aria-label="Caption"]')
		).toEqual([]);
	});

	test('video, audio, a file and the media toolbar have no violations', async ({
		page
	}) => {
		await page.goto('/?media');
		await page.locator(EDITOR).click();
		await dropFile(page, 'report.pdf', 'start', 'application/pdf');
		await dropFile(page, 'voice_memo.m4a', 'start', 'audio/mp4');
		await dropFile(page, 'launch.mp4', 'start', 'video/mp4');
		await expect(page.locator(`${EDITOR} video`)).toBeVisible({
			timeout: 10000
		});
		await expect(page.locator(`${EDITOR} audio`)).toBeAttached();
		const file = page.locator(`${EDITOR} .blockleaf-attachment`);
		await expect(file).toBeVisible();

		expect(await violations(page, EDITOR)).toEqual([]);

		await file.click();
		await expect(
			page.getByRole('toolbar', { name: 'Media' })
		).toBeVisible();
		expect(
			await violations(page, '[role="toolbar"][aria-label="Media"]')
		).toEqual([]);
	});

	test('an embed and the slash menu address field have no violations', async ({
		page
	}) => {
		// A stand-in for the provider's page: axe looks inside frames, and
		// the real player is not this library's markup to check.
		await page.route(/youtube-nocookie\.com/, (route) =>
			route.fulfill({
				contentType: 'text/html',
				body: '<!doctype html><html lang="en"><title>Player</title><main><h1>Player</h1></main></html>'
			})
		);
		await page.goto('/?embeds');
		await page.locator(EDITOR).click();
		await page.keyboard.type('/embed');
		await page.keyboard.press('Enter');
		const field = page.getByRole('textbox', { name: 'Embed address' });
		await field.fill('https://example.com');
		await field.press('Enter');
		await expect(page.getByRole('alert')).toBeVisible();
		expect(await violations(page, '.blockleaf-slash-menu')).toEqual([]);

		await field.fill('https://youtu.be/dQw4w9WgXcQ');
		await field.press('Enter');
		const frame = page.locator(`${EDITOR} iframe`);
		await expect(frame).toBeVisible();
		expect(await violations(page, EDITOR)).toEqual([]);

		// A new embed is selected, so its toolbar is already showing.
		await expect(
			page.getByRole('toolbar', { name: 'Media' })
		).toBeVisible();
		expect(
			await violations(page, '[role="toolbar"][aria-label="Media"]')
		).toEqual([]);
	});

	test('a link preview card has no violations', async ({ page }) => {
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
		await page.goto('/?embeds');
		await page.locator(EDITOR).click();
		await page.keyboard.type('/preview');
		await page.keyboard.press('Enter');
		const field = page.getByRole('textbox', {
			name: 'Link preview address'
		});
		await field.fill('https://example.com/notes');
		await field.press('Enter');
		const card = page.locator(`${EDITOR} .blockleaf-link-preview`);
		await expect(card).toContainText('A page at /notes');

		expect(await violations(page, EDITOR)).toEqual([]);
	});

	test('a selected image with its resize handles has no violations', async ({
		page
	}) => {
		await page.goto('/?media');
		await page.locator(EDITOR).click();
		await dropFile(page, 'red-balloon.png');
		const image = page.locator(`${EDITOR} img`);
		await expect(image).toBeVisible();
		await image.click();
		await expect(page.locator('.blockleaf-resize')).toBeVisible();

		expect(await violations(page, '.blockleaf-editor')).toEqual([]);
	});

	test('the callout has no violations', async ({ page }) => {
		await openEditor(page);
		await page.keyboard.type('/callout');
		await page.keyboard.press('Enter');
		await page.keyboard.type('Worth knowing');
		await expect(page.locator('.blockleaf-callout')).toBeVisible();

		expect(await violations(page, '.blockleaf-callout')).toEqual([]);
	});

	test("a failed upload's placeholder has no violations", async ({
		page
	}) => {
		await openEditor(page);
		await dropFile(page, 'fail.png');
		await expect(
			page.locator('.blockleaf-upload[data-state="error"]')
		).toBeVisible();

		expect(await violations(page, '.blockleaf-upload')).toEqual([]);
	});

	// A missing `alt` is the one critical finding an uploaded image can carry:
	// a screen reader falls back to announcing the URL.
	test('an uploaded image carries alt text', async ({ page }) => {
		await openEditor(page);
		await dropFile(page, 'red-balloon.png');

		const image = page.locator(`${EDITOR} img`);
		await expect(image).toBeVisible();
		await expect(image).toHaveAttribute('alt', 'red balloon');

		expect(await violations(page, `${EDITOR} img`)).toEqual([]);
	});
});

test.describe('A document built without touching the mouse', () => {
	test('types a heading, a list and a table from the keyboard alone', async ({
		page
	}) => {
		await page.goto('/');
		await page.locator(EDITOR).click();

		const editor = page.locator(EDITOR);

		// A heading, via the slash menu.
		// `allowSpaces` is off in the suggestion plugin, so a space ends the
		// query. Aliases exist for exactly this.
		await page.keyboard.type('/h1');
		await page.keyboard.press('Enter');
		await page.keyboard.type('Quarterly review');
		await expect(editor.locator('h1')).toHaveText('Quarterly review');

		await page.keyboard.press('Enter');

		// A list, via the slash menu.
		await page.keyboard.type('/bullet');
		await page.keyboard.press('Enter');
		await page.keyboard.type('First point');
		await expect(editor.locator('ul > li').first()).toContainText(
			'First point'
		);

		await page.keyboard.press('Enter');
		await page.keyboard.press('Enter');

		// A table, via the slash menu and the grid picker — arrow keys only.
		await page.keyboard.type('/table');
		await page.keyboard.press('Enter');
		await expect(page.locator('.blockleaf-grid-picker')).toBeVisible();

		await page.keyboard.press('ArrowRight');
		await page.keyboard.press('Enter');

		const table = editor.locator('table');
		await expect(table).toBeVisible();
		await expect(table.locator('tr').first().locator('th')).toHaveCount(4);

		await page.keyboard.type('Metric');
		await expect(table.locator('th').first()).toContainText('Metric');
	});

	test('Backspace in the grid picker goes back to the list', async ({
		page
	}) => {
		await page.goto('/');
		await page.locator(EDITOR).click();

		await page.keyboard.type('/table');
		await page.keyboard.press('Enter');
		await expect(page.locator('.blockleaf-grid-picker')).toBeVisible();

		await page.keyboard.press('Backspace');
		await expect(page.locator('.blockleaf-grid-picker')).toBeHidden();
		await expect(page.locator('.blockleaf-slash-menu')).toBeVisible();
	});

	test('Escape in the grid picker dismisses the whole menu', async ({
		page
	}) => {
		await page.goto('/');
		await page.locator(EDITOR).click();

		await page.keyboard.type('/table');
		await page.keyboard.press('Enter');
		await expect(page.locator('.blockleaf-grid-picker')).toBeVisible();

		// Escape belongs to the suggestion plugin, which exits the whole
		// popup — consistent with Escape everywhere else in the chrome.
		await page.keyboard.press('Escape');
		await expect(page.locator('.blockleaf-grid-picker')).toBeHidden();
		await expect(page.locator('.blockleaf-slash-menu')).toBeHidden();
		await expect(page.locator(`${EDITOR} table`)).toHaveCount(0);
	});

	test('the block menu opens with the context-menu key', async ({ page }) => {
		await page.goto('/');
		await page.locator(EDITOR).click();
		await page.keyboard.type('A block to act on');

		await page.keyboard.press('Shift+F10');

		const menu = page.getByRole('menu', { name: 'Block actions' });
		await expect(menu).toBeVisible();

		await page.keyboard.press('Escape');
		await expect(menu).toBeHidden();
	});

	test('the row menu opens from the keyboard inside a table', async ({
		page
	}) => {
		await page.goto('/');
		await page.locator(EDITOR).click();
		await page.keyboard.type('||| ');
		await expect(page.locator(`${EDITOR} table`)).toBeVisible();

		await page.keyboard.press('Control+Alt+r');

		const menu = page.getByRole('menu', { name: 'Row actions' });
		await expect(menu).toBeVisible();

		// Past Cell color and Align, then "Insert row above", to the second
		// action: "Insert row below".
		for (let step = 0; step < 3; step += 1) {
			await page.keyboard.press('ArrowDown');
		}
		await page.keyboard.press('Enter');

		await expect(page.locator(`${EDITOR} table tr`)).toHaveCount(4);
	});

	test('the bubble menu link editor opens with Mod+K', async ({ page }) => {
		await page.goto('/');
		await page.locator(EDITOR).click();
		await page.keyboard.type('Link this text');
		await page.keyboard.press('Shift+Home');
		await expect(page.locator('.blockleaf-bubble-menu')).toBeVisible();

		await page.keyboard.press('Control+k');

		const field = page.getByLabel('Link address');
		await expect(field).toBeVisible();
		await expect(field).toBeFocused();

		await page.keyboard.type('https://example.com');
		await page.keyboard.press('Enter');

		await expect(page.locator(`${EDITOR} a`)).toHaveAttribute(
			'href',
			'https://example.com'
		);
	});

	test('Mod+K works before the toolbar has finished appearing', async ({
		page
	}) => {
		await page.goto('/');
		await page.locator(EDITOR).click();
		await page.keyboard.type('Link this text');
		await page.keyboard.press('Shift+Home');

		// Long enough for the selection transaction to land — `Mod+K` on an
		// empty selection correctly does nothing — but well inside the
		// toolbar's 250 ms update delay, where the field is created hidden
		// and `focus()` on it silently does nothing. The field has to end up
		// focused anyway, once the toolbar appears.
		await page.waitForTimeout(50);
		await page.keyboard.press('Control+k');

		await expect(page.getByLabel('Link address')).toBeFocused();
	});

	test('a rejected link says why and does not apply', async ({ page }) => {
		await page.goto('/');
		await page.locator(EDITOR).click();
		await page.keyboard.type('Link this text');
		await page.keyboard.press('Shift+Home');
		await expect(page.locator('.blockleaf-bubble-menu')).toBeVisible();
		await page.keyboard.press('Control+k');
		await expect(page.getByLabel('Link address')).toBeFocused();

		await page.keyboard.type('javascript:alert(1)');
		await page.keyboard.press('Enter');

		await expect(page.getByRole('alert')).toContainText(
			'Only https, mailto and relative links are allowed.'
		);
		await expect(page.locator(`${EDITOR} a`)).toHaveCount(0);
	});
});
