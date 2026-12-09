import { withEmbeds, type FetchLinkPreview } from '@blockleaf/editor/embeds';
import { withEmoji } from '@blockleaf/editor/emoji';
import { presets } from '@blockleaf/editor/extensions';
import { withLayout } from '@blockleaf/editor/layout';
import { withMedia } from '@blockleaf/editor/media';
import { withMentions, type MentionItem } from '@blockleaf/editor/mentions';
import { withTableResize } from '@blockleaf/editor/table';
import { withTextStyle } from '@blockleaf/editor/text-style';
import { withTableOfContents } from '@blockleaf/editor/toc';
import { withMath } from '@blockleaf/math';

import { params } from './params.js';

/**
 * Mentions, reached with `?mentions`. The lookup is async on purpose, as a
 * host's always is, so the picker's loading line is exercised too.
 */
const PEOPLE: MentionItem[] = [
	{ id: 'u_1', label: 'Ada Lovelace', description: 'ada@example.com' },
	{ id: 'u_2', label: 'Grace Hopper', description: 'grace@example.com' },
	{ id: 'u_3', label: 'Alan Turing', description: 'alan@example.com' }
];

type Extensions = ReturnType<typeof presets.standard>;

const withSandboxMentions = (base: Extensions): Extensions =>
	withMentions(base, {
		kind: 'user',
		items: async ({ query }) => {
			await new Promise((resolve) => setTimeout(resolve, 50));
			return PEOPLE.filter((person) =>
				person.label.toLowerCase().includes(query.toLowerCase())
			);
		}
	});

/**
 * A stand-in for the server a host would ask for a page's title and picture:
 * it answers from the address alone, after a short wait, so the card can be
 * seen filling in.
 */
const sandboxLinkPreview: FetchLinkPreview = (url) =>
	new Promise((resolve) => {
		setTimeout(() => {
			const { hostname, pathname } = new URL(url);
			resolve({
				title: `A page at ${pathname}`,
				description: 'Filled in by the sandbox, as a host would.',
				siteName: hostname
			});
		}, 150);
	});

/**
 * The opt-in subpaths, each behind its own flag so a test loads only what it
 * exercises. The header's "All features" switch, or `?all`, turns every one
 * on.
 */
const FLAGS = [
	'mentions',
	'textstyle',
	'emoji',
	'toc',
	'media',
	'embeds',
	'math',
	'layout',
	'table'
] as const;

export type Flag = (typeof FLAGS)[number];

/** Whether a subpath is on, given the state of the "All features" switch. */
export const isOn = (flag: Flag, all: boolean) => all || params.has(flag);

/**
 * The extensions for the editor. With no flag and the switch off, it is
 * `undefined`: the default preset, as a host that installs nothing gets it.
 */
export const buildExtensions = (all: boolean): Extensions | undefined => {
	const on = (flag: Flag) => isOn(flag, all);
	if (!FLAGS.some(on)) return undefined;
	let base = presets.standard();
	if (on('mentions')) base = withSandboxMentions(base);
	if (on('textstyle')) base = withTextStyle(base);
	if (on('emoji')) base = withEmoji(base);
	if (on('toc')) base = withTableOfContents(base);
	if (on('media')) base = withMedia(base);
	if (on('embeds')) {
		base = withEmbeds(base, { fetchLinkPreview: sandboxLinkPreview });
	}
	// `?math=html` draws with KaTeX's own layout, which needs its stylesheet.
	if (params.get('math') === 'html') {
		void import('katex/dist/katex.min.css');
	}
	if (on('layout')) base = withLayout(base);
	if (on('table')) base = withTableResize(base);
	if (on('math')) {
		base = withMath(base, {
			output: params.get('math') === 'html' ? 'html' : 'mathml'
		});
	}
	return base;
};
