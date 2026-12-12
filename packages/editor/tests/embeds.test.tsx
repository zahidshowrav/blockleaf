import { Editor, type JSONContent } from '@tiptap/core';
import { Slice } from '@tiptap/pm/model';
import { afterEach, describe, expect, it } from 'vitest';

import { FEATURE, standardWithout } from './preset.js';
import { createExtensions } from '../src/core/extensions.js';
import { resolveLabels } from '../src/core/labels.js';
import {
	EMBED_NODE,
	MEDIA_MENU_EXTENSION_NAME,
	MEDIA_RESIZE_EXTENSION_NAME,
	createEmbeds,
	embedProviderOf,
	sanitizeEmbedSrc,
	toEmbedSrc,
	withEmbeds
} from '../src/embeds.js';
import {
	defaultMediaActions,
	mediaMenuShouldShow,
	withMedia
} from '../src/media.js';
import { defaultSlashCommands } from '../src/ui/slash-menu/registry.js';
import { safeValidateDocument } from '../src/validate.js';

const editors: Editor[] = [];

afterEach(() => {
	while (editors.length) editors.pop()?.destroy();
});

/** The block without its toolbars, which need layout jsdom does not have. */
const blocks = () => createEmbeds({ mediaMenu: false, captionMenu: false });

const open = (content: JSONContent[] | string, extra = blocks()) => {
	const editor = new Editor({
		extensions: [...standardWithout(...FEATURE.embeds), ...extra],
		content:
			typeof content === 'string' ? content : { type: 'doc', content }
	});
	editors.push(editor);
	return editor;
};

const YOUTUBE = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';

const embed: JSONContent = {
	type: EMBED_NODE,
	attrs: { src: YOUTUBE, width: 560, align: 'center' }
};

const top = (editor: Editor) =>
	((editor.getJSON() as JSONContent).content ?? []).map((node) => node.type);

const first = (editor: Editor) =>
	(editor.getJSON() as JSONContent).content?.[0];

const selectFirst = (editor: Editor, type: string) => {
	let target = -1;
	editor.state.doc.descendants((node, pos) => {
		if (target === -1 && node.type.name === type) target = pos;
	});
	editor.commands.setNodeSelection(target);
};

/** Pastes plain text the way a browser hands it over. */
const pasteText = (editor: Editor, text: string): boolean => {
	const { view } = editor;
	const event = new Event('paste') as unknown as ClipboardEvent;
	Object.defineProperty(event, 'clipboardData', {
		value: {
			getData: (format: string) => (format === 'text/plain' ? text : '')
		}
	});
	return Boolean(
		view.someProp('handlePaste', (handle) =>
			handle(view, event, Slice.empty)
		)
	);
};

describe('the provider list', () => {
	it.each([
		['https://www.youtube.com/watch?v=dQw4w9WgXcQ', YOUTUBE],
		['https://youtu.be/dQw4w9WgXcQ', YOUTUBE],
		['https://m.youtube.com/watch?v=dQw4w9WgXcQ&list=x', YOUTUBE],
		['https://www.youtube.com/shorts/dQw4w9WgXcQ', YOUTUBE],
		['https://www.youtube.com/embed/dQw4w9WgXcQ', YOUTUBE],
		['https://youtu.be/dQw4w9WgXcQ?t=90', `${YOUTUBE}?start=90`],
		[
			'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s',
			`${YOUTUBE}?start=90`
		],
		[
			'https://vimeo.com/76979871',
			'https://player.vimeo.com/video/76979871'
		],
		[
			'https://vimeo.com/76979871/af1d2c3b4e',
			'https://player.vimeo.com/video/76979871?h=af1d2c3b4e'
		],
		[
			'https://player.vimeo.com/video/76979871?h=af1d2c3b4e&autoplay=1',
			'https://player.vimeo.com/video/76979871?h=af1d2c3b4e'
		],
		[
			'https://www.loom.com/share/0123456789abcdef0123456789abcdef',
			'https://www.loom.com/embed/0123456789abcdef0123456789abcdef'
		],
		[
			'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc',
			'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC'
		],
		[
			'https://open.spotify.com/intl-de/album/4uLU6hMCjMI75M1A2tKUQC',
			'https://open.spotify.com/embed/album/4uLU6hMCjMI75M1A2tKUQC'
		],
		[
			'https://codepen.io/someone/pen/abcDEF1',
			'https://codepen.io/someone/embed/abcDEF1'
		],
		[
			'https://codepen.io/someone/full/abcDEF1',
			'https://codepen.io/someone/embed/abcDEF1'
		],
		[
			'https://codepen.io/someone/embed/preview/abcDEF1?default-tab=result',
			'https://codepen.io/someone/embed/abcDEF1'
		],
		[
			'https://codepen.io/team/codepen/pen/PNaGbb',
			'https://codepen.io/team/codepen/embed/PNaGbb'
		],
		[
			'https://codepen.io/editor/chriscoyier/pen/01a2151d-24db-751e-b43a-22c1800a9fd5',
			'https://codepen.io/editor/chriscoyier/embed/01a2151d-24db-751e-b43a-22c1800a9fd5'
		],
		[
			'https://codepen.io/editor/someone/pen/019d657e-d7bc-746a-9bc3-4df2244c97cc/24ac30a5aad27b2b927702d3557c6e70',
			'https://codepen.io/editor/someone/embed/019d657e-d7bc-746a-9bc3-4df2244c97cc'
		],
		[
			'https://codepen.io/chriscoyier/embed/01A2151D-24DB-751E-B43A-22C1800A9FD5',
			'https://codepen.io/editor/chriscoyier/embed/01a2151d-24db-751e-b43a-22c1800a9fd5'
		],
		[
			'https://stackblitz.com/edit/vitejs-vite-y8mdxg?file=index.html',
			'https://stackblitz.com/edit/vitejs-vite-y8mdxg?embed=1&file=index.html'
		],
		[
			'https://stackblitz.com/edit/angular',
			'https://stackblitz.com/edit/angular?embed=1'
		],
		[
			'https://codesandbox.io/s/new-abc12',
			'https://codesandbox.io/embed/new-abc12'
		],
		[
			'https://codesandbox.io/p/sandbox/abc12',
			'https://codesandbox.io/embed/abc12'
		],
		[
			'https://jsfiddle.net/zalun/NmudS/',
			'https://jsfiddle.net/zalun/NmudS/embedded/'
		],
		[
			'https://jsfiddle.net/zalun/NmudS/3/',
			'https://jsfiddle.net/zalun/NmudS/embedded/'
		],
		['https://jsfiddle.net/NmudS/', 'https://jsfiddle.net/NmudS/embedded/'],
		[
			'https://jsfiddle.net/zalun/NmudS/embedded/result,js/',
			'https://jsfiddle.net/zalun/NmudS/embedded/'
		],
		[
			'https://www.figma.com/design/BAZsTPbh6W1r66Bdo/Example-design-file',
			'https://embed.figma.com/design/BAZsTPbh6W1r66Bdo?embed-host=blockleaf'
		],
		[
			'https://www.figma.com/file/BAZsTPbh6W1r66Bdo/Old-link',
			'https://embed.figma.com/design/BAZsTPbh6W1r66Bdo?embed-host=blockleaf'
		],
		[
			'https://www.figma.com/proto/AZBcScMePxSpiX9j/Proto?node-id=2654-15&t=x',
			'https://embed.figma.com/proto/AZBcScMePxSpiX9j?node-id=2654-15&embed-host=blockleaf'
		],
		[
			'https://stackblitz.com/edit/abc?file=<script>',
			'https://stackblitz.com/edit/abc?embed=1'
		],
		[
			'https://embed.figma.com/design/abc?embed-host=elsewhere',
			'https://embed.figma.com/design/abc?embed-host=blockleaf'
		],
		[
			'https://www.figma.com/board/BAZsTPbh6W1r66Bdo/Board',
			'https://embed.figma.com/board/BAZsTPbh6W1r66Bdo?embed-host=blockleaf'
		],
		[
			'https://docs.google.com/document/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit?usp=sharing',
			'https://docs.google.com/document/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/preview'
		],
		[
			'https://docs.google.com/document/u/0/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/view',
			'https://docs.google.com/document/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/preview'
		],
		[
			'https://docs.google.com/document/d/e/2PACX-1vQabc_DEF-123/pub',
			'https://docs.google.com/document/d/e/2PACX-1vQabc_DEF-123/pub?embedded=true'
		],
		[
			'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=42',
			'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/preview#gid=42'
		],
		[
			'https://docs.google.com/spreadsheets/d/e/2PACX-1vQabc/pubhtml?gid=7&single=true',
			'https://docs.google.com/spreadsheets/d/e/2PACX-1vQabc/pubhtml?gid=7&single=true&widget=true&headers=false'
		],
		[
			'https://docs.google.com/presentation/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#slide=id.p',
			'https://docs.google.com/presentation/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/embed?start=false&loop=false&delayms=3000'
		],
		[
			'https://docs.google.com/presentation/d/e/2PACX-1vQabc/pub?start=true',
			'https://docs.google.com/presentation/d/e/2PACX-1vQabc/embed?start=false&loop=false&delayms=3000'
		],
		[
			'https://miro.com/app/board/o9J_kkQxX78=/?share_link_id=1',
			'https://miro.com/app/live-embed/o9J_kkQxX78=/'
		],
		[
			'https://miro.com/app/board/uXjVOabc12Q%3D/',
			'https://miro.com/app/live-embed/uXjVOabc12Q=/'
		],
		[
			'https://soundcloud.com/forss/flickermood',
			'https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fforss%2Fflickermood'
		],
		[
			'https://soundcloud.com/forss/sets/soulhack',
			'https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fforss%2Fsets%2Fsoulhack'
		],
		[
			'https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/tracks/293&color=%23ff5500&auto_play=true',
			'https://w.soundcloud.com/player/?url=https%3A%2F%2Fapi.soundcloud.com%2Ftracks%2F293'
		],
		[
			'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2624.9!2d2.29!3d48.85!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sen!2sfr!4v1',
			'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2624.9!2d2.29!3d48.85!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sen!2sfr!4v1'
		],
		[
			'https://www.google.com/maps/place/Eiffel+Tower/@48.8583701,2.2944813,17z/data=!3m1',
			'https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1sEiffel%20Tower!6i17'
		],
		[
			'https://www.google.com/maps?q=Big+Ben',
			'https://www.google.com/maps/embed?origin=mfe&pb=!1m2!2m1!1sBig%20Ben'
		],
		[
			'https://www.twitch.tv/Monstercat',
			'https://player.twitch.tv/?channel=monstercat'
		],
		[
			'https://www.twitch.tv/videos/1234567',
			'https://player.twitch.tv/?video=v1234567'
		],
		[
			'https://www.twitch.tv/monstercat/clip/Funny-Clip_abc',
			'https://clips.twitch.tv/embed?clip=Funny-Clip_abc'
		],
		[
			'https://player.twitch.tv/?channel=monstercat&parent=example.com',
			'https://player.twitch.tv/?channel=monstercat'
		],
		[
			'https://drawsql.app/teams/templates/diagrams/koel',
			'https://drawsql.app/teams/templates/diagrams/koel/embed'
		],
		[
			'https://github.com/octocat/Hello-World',
			'https://stackblitz.com/github/octocat/Hello-World?embed=1&ctl=1&view=editor'
		],
		[
			'https://github.com/vitejs/vite/blob/main/packages/vite/src/node/index.ts',
			'https://stackblitz.com/github/vitejs/vite/tree/main?embed=1&ctl=1&view=editor&file=packages/vite/src/node/index.ts'
		]
	])('turns %s into its player address', (page, player) => {
		expect(toEmbedSrc(page)).toBe(player);
		expect(sanitizeEmbedSrc(player)).toBe(player);
	});

	it.each([
		'https://example.com/watch?v=dQw4w9WgXcQ',
		'https://www.youtube.com/watch?v=short',
		'https://www.youtube.com/@channel',
		'https://evil.test/www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
		'https://www.youtube-nocookie.com.evil.test/embed/dQw4w9WgXcQ',
		'javascript:alert(1)',
		'data:text/html,<script>alert(1)</script>',
		'https://vimeo.com/channels/staffpicks',
		'https://open.spotify.com/user/someone',
		'https://codepen.io/team/pen/abc',
		'https://codepen.io/someone/collection/abc',
		'https://codepen.io/someone/embed/abc-def',
		'https://codepen.io/editor/someone/pen/abc',
		'https://stackblitz.com/@someone',
		'https://codesandbox.io/dashboard',
		'https://jsfiddle.net/',
		'https://jsfiddle.net/a/b/c/d/',
		'https://www.figma.com/community/file/123',
		'https://codepen.io/editor/team/codepen/pen/01a2151d-24db-751e-b43a-22c1800a9fd5',
		'https://docs.google.com/document/d/short/edit',
		'https://docs.google.com/forms/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit',
		'https://miro.com/app/dashboard/',
		'https://soundcloud.com/forss',
		'https://www.google.com/search?q=maps',
		'https://www.twitch.tv/directory/game/x',
		'https://drawsql.app/teams/acme',
		'https://github.com/octocat',
		'https://w.soundcloud.com/player/?url=https%3A%2F%2Fevil.test%2Fa%2Fb',
		'not a url',
		''
	])('refuses %s', (input) => {
		expect(toEmbedSrc(input)).toBeNull();
	});

	it('only accepts a player address as stored', () => {
		expect(sanitizeEmbedSrc('https://youtu.be/dQw4w9WgXcQ')).toBeNull();
		expect(
			sanitizeEmbedSrc(
				'http://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
			)
		).toBeNull();
		expect(sanitizeEmbedSrc(`${YOUTUBE}?autoplay=1`)).toBeNull();
		// A page is rebuilt from its id, so extra parameters never get through.
		expect(toEmbedSrc(`${YOUTUBE}?autoplay=1`)).toBe(YOUTUBE);
		expect(embedProviderOf(YOUTUBE)).toBe('youtube');
		expect(embedProviderOf('https://example.com')).toBeNull();
	});
});

describe('the embed block', () => {
	it('round-trips through its own HTML', () => {
		const html = open([embed]).getHTML();
		expect(html).toContain('<iframe');
		expect(html).toContain(`src="${YOUTUBE}"`);
		expect(html).toContain('data-provider="youtube"');
		expect(html).toContain('title="YouTube video"');
		expect(html).toContain('sandbox="allow-scripts');
		const again = open(html);
		expect(first(again)?.attrs).toMatchObject({
			src: YOUTUBE,
			width: 560,
			align: 'center'
		});
	});

	it('reads a provider embed code and stores the player address', () => {
		const editor = open(
			'<iframe width="560" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>'
		);
		expect(first(editor)?.type).toBe(EMBED_NODE);
		expect(first(editor)?.attrs?.src).toBe(YOUTUBE);
	});

	it('drops a frame from any other site', () => {
		const editor = open(
			'<iframe src="https://evil.test/page"></iframe><p>after</p>'
		);
		expect(top(editor)).not.toContain(EMBED_NODE);
	});

	it('never writes a stored address that is not on the list', () => {
		const editor = open([
			{ type: EMBED_NODE, attrs: { src: 'https://evil.test/page' } }
		]);
		expect(editor.getHTML()).not.toContain('evil.test');
	});

	it('embeds a page by its address, and refuses one it cannot', () => {
		const editor = open([{ type: 'paragraph' }]);
		expect(
			editor.commands.setEmbed({ src: 'https://example.com/video' })
		).toBe(false);
		expect(
			editor.commands.setEmbed({
				src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
			})
		).toBe(true);
		expect(top(editor)[0]).toBe(EMBED_NODE);
		expect(first(editor)?.attrs?.src).toBe(YOUTUBE);
		expect(typeof first(editor)?.attrs?.id).toBe('string');
	});

	it('starts a new embed at 640px, unless given a width', () => {
		const editor = open([{ type: 'paragraph' }]);
		editor.commands.setEmbed({ src: YOUTUBE });
		expect(first(editor)?.attrs?.width).toBe(640);

		const full = open([{ type: 'paragraph' }]);
		full.commands.setEmbed({ src: YOUTUBE, width: 'full' });
		expect(first(full)?.attrs?.width).toBe('full');
	});

	it('updates the selected embed, holding a new address to the list', () => {
		const editor = open([embed, { type: 'paragraph' }]);
		selectFirst(editor, EMBED_NODE);
		expect(editor.commands.updateEmbed({ align: 'right' })).toBe(true);
		expect(editor.commands.updateEmbed({ src: 'https://evil.test' })).toBe(
			false
		);
		expect(first(editor)?.attrs).toMatchObject({
			src: YOUTUBE,
			align: 'right'
		});
	});

	it('takes a caption', () => {
		const editor = open([embed, { type: 'paragraph' }]);
		selectFirst(editor, EMBED_NODE);
		expect(editor.commands.toggleCaption()).toBe(true);
		expect(top(editor)[0]).toBe('figure');
	});

	it('is a valid stored block only with a player address on the list', () => {
		const doc = (src: string) => ({
			type: 'doc',
			attrs: { schemaVersion: 2 },
			content: [
				{ type: EMBED_NODE, attrs: { id: 'e', src, width: 'full' } }
			]
		});
		expect(safeValidateDocument(doc(YOUTUBE)).success).toBe(true);
		expect(
			safeValidateDocument(
				doc('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
			).success
		).toBe(false);
		expect(safeValidateDocument(doc('https://evil.test')).success).toBe(
			false
		);
	});
});

describe('pasting a link', () => {
	it('embeds a supported address pasted alone on an empty line', () => {
		const editor = open([{ type: 'paragraph' }]);
		editor.commands.setTextSelection(1);
		expect(pasteText(editor, ' https://youtu.be/dQw4w9WgXcQ ')).toBe(true);
		expect(top(editor)[0]).toBe(EMBED_NODE);
	});

	it('leaves an address pasted into a sentence alone', () => {
		const editor = open([
			{ type: 'paragraph', content: [{ type: 'text', text: 'See ' }] }
		]);
		editor.commands.setTextSelection(5);
		expect(pasteText(editor, 'https://youtu.be/dQw4w9WgXcQ')).toBe(false);
	});

	it('leaves an address no provider serves alone', () => {
		const editor = open([{ type: 'paragraph' }]);
		editor.commands.setTextSelection(1);
		expect(pasteText(editor, 'https://example.com/page')).toBe(false);
	});

	it('leaves an address pasted into an empty code block alone', () => {
		const editor = open([{ type: 'codeBlock' }]);
		editor.commands.setTextSelection(1);
		expect(pasteText(editor, 'https://youtu.be/dQw4w9WgXcQ')).toBe(false);
	});

	it('does nothing when the host turns it off', () => {
		const editor = open(
			[{ type: 'paragraph' }],
			createEmbeds({
				pasteToEmbed: false,
				mediaMenu: false,
				captionMenu: false
			})
		);
		editor.commands.setTextSelection(1);
		expect(pasteText(editor, 'https://youtu.be/dQw4w9WgXcQ')).toBe(false);
	});
});

describe('the toolbar and resizing', () => {
	it('shows the media toolbar for a selected embed, with alignment and full width', () => {
		const editor = open([embed, { type: 'paragraph' }]);
		selectFirst(editor, EMBED_NODE);
		expect(
			mediaMenuShouldShow({ editor } as Parameters<
				typeof mediaMenuShouldShow
			>[0])
		).toBe(true);
		const byId = (id: string) =>
			defaultMediaActions.find((action) => action.id === id);
		expect(byId('align-center')?.isAvailable?.(editor)).toBe(true);
		expect(byId('align-center')?.isActive(editor)).toBe(true);
		byId('align-right')?.run(editor);
		expect(first(editor)?.attrs?.align).toBe('right');
		expect(byId('full-width')?.isAvailable?.(editor)).toBe(true);
	});

	it('resizes like a video', () => {
		const editor = open([embed, { type: 'paragraph' }]);
		selectFirst(editor, EMBED_NODE);
		expect(editor.commands.setMediaWidth('full')).toBe(true);
		expect(first(editor)?.attrs?.width).toBe('full');
	});

	const pen: JSONContent = {
		type: EMBED_NODE,
		attrs: { src: 'https://codepen.io/someone/embed/abcDEF1' }
	};

	it('sets the height of an embed that is not a video, kept from 120 to 2000', () => {
		const editor = open([pen, { type: 'paragraph' }]);
		selectFirst(editor, EMBED_NODE);
		expect(editor.commands.setMediaHeight(600)).toBe(true);
		expect(first(editor)?.attrs?.height).toBe(600);
		expect(editor.getHTML()).toContain('style="height: 600px;"');
		editor.commands.setMediaHeight(5000);
		expect(first(editor)?.attrs?.height).toBe(2000);
		editor.commands.setMediaHeight(10);
		expect(first(editor)?.attrs?.height).toBe(120);
		editor.commands.setMediaHeight(null);
		expect(first(editor)?.attrs?.height).toBeNull();
		expect(editor.getHTML()).not.toContain('height');
	});

	it('reads a height back from its HTML', () => {
		const editor = open(
			'<iframe src="https://codepen.io/someone/embed/abcDEF1" style="height: 640px"></iframe>'
		);
		expect(first(editor)?.attrs?.height).toBe(640);
	});

	it('names the sites a Twitch player may play on, and never stores them', () => {
		const twitch: JSONContent = {
			type: EMBED_NODE,
			attrs: { src: 'https://player.twitch.tv/?channel=monstercat' }
		};
		// By default, the page's own host.
		const here = open([twitch]);
		expect(here.getHTML()).toContain(
			`src="https://player.twitch.tv/?channel=monstercat&amp;parent=${location.hostname}"`
		);
		const named = open(
			[twitch],
			createEmbeds({
				mediaMenu: false,
				captionMenu: false,
				hosts: ['example.com', 'www.example.com', 'bad host/']
			})
		);
		expect(named.getHTML()).toContain(
			'channel=monstercat&amp;parent=example.com&amp;parent=www.example.com"'
		);
		expect(first(open(named.getHTML()))?.attrs?.src).toBe(
			'https://player.twitch.tv/?channel=monstercat'
		);
	});

	it('keeps a video player in its shape', () => {
		const editor = open([embed, { type: 'paragraph' }]);
		selectFirst(editor, EMBED_NODE);
		expect(editor.commands.setMediaHeight(600)).toBe(false);
		expect(first(editor)?.attrs?.height).toBeNull();
	});

	it('validates a stored height', () => {
		const doc = (height: unknown) => ({
			type: 'doc',
			attrs: { schemaVersion: 2 },
			content: [
				{ type: 'embed', attrs: { ...pen.attrs, id: 'e', height } }
			]
		});
		expect(safeValidateDocument(doc(600)).success).toBe(true);
		expect(safeValidateDocument(doc(null)).success).toBe(true);
		expect(safeValidateDocument(doc(50)).success).toBe(false);
		expect(safeValidateDocument(doc('tall')).success).toBe(false);
	});
});

describe('withEmbeds', () => {
	const count = (extensions: ReturnType<typeof withEmbeds>, name: string) =>
		extensions.filter((extension) => extension.name === name).length;

	it('shares the media toolbar and resizing with withMedia', () => {
		const both = withMedia(withEmbeds(createExtensions('standard')));
		expect(count(both, EMBED_NODE)).toBe(1);
		expect(count(both, MEDIA_MENU_EXTENSION_NAME)).toBe(1);
		expect(count(both, MEDIA_RESIZE_EXTENSION_NAME)).toBe(1);
		const other = withEmbeds(withMedia(createExtensions('standard')));
		expect(count(other, MEDIA_MENU_EXTENSION_NAME)).toBe(1);
		expect(count(other, 'video')).toBe(1);
	});
});

describe('the slash menu', () => {
	const item = () =>
		defaultSlashCommands.find((entry) => entry.id === 'embed');

	it('offers Embed only where the block is loaded, with an address picker', () => {
		expect(item()?.isAvailable?.(open([{ type: 'paragraph' }]))).toBe(true);
		expect(item()?.isAvailable?.(open([{ type: 'paragraph' }], []))).toBe(
			false
		);
		expect(item()?.picker).toBeDefined();
	});

	it('names each provider in every language a host gives', () => {
		const labels = resolveLabels({
			embeds: { frame: { youtube: 'Vidéo YouTube' } }
		});
		expect(labels.embeds.frame.youtube).toBe('Vidéo YouTube');
		expect(labels.embeds.frame.vimeo).toBe('Vimeo video');
	});
});
