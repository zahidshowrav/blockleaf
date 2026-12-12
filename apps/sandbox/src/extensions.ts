import {
	LINK_PREVIEW_NODE,
	LinkPreview,
	withEmbeds,
	type FetchLinkPreview,
	type LinkPreviewData
} from '@blockleaf/editor';
import { presets } from '@blockleaf/editor/extensions';
import { withMentions, type MentionItem } from '@blockleaf/editor/mentions';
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
 * Asks the sandbox's dev server for a page's title, description, picture
 * and site name, as a host's own server would. The server lives in
 * `link-preview-server.ts`, outside the browser bundle.
 */
const sandboxLinkPreview: FetchLinkPreview = async (url, { signal }) => {
	const response = await fetch(
		`/api/link-preview?url=${encodeURIComponent(url)}`,
		{ signal }
	);
	if (!response.ok) return null;
	return (await response.json()) as LinkPreviewData | null;
};

/** The preset's link preview block, given the sandbox's fetcher. */
const withSandboxLinkPreview = (base: Extensions): Extensions =>
	base.map((extension) =>
		extension.name === LINK_PREVIEW_NODE
			? LinkPreview.configure({ fetchLinkPreview: sandboxLinkPreview })
			: extension
	);

/**
 * What the default editor does not have, each behind its own flag so a test
 * loads only what it exercises: mentions, formulas, and `withEmbeds` given
 * the sandbox's link preview fetcher. Text styles, the table of contents,
 * emoji, media, embeds, link cards that fill themselves in and columns are
 * in the default editor. The header's "All features" switch, or `?all`,
 * turns every flag on.
 */
export type Flag = 'mentions' | 'embeds' | 'math';

/**
 * What `?without=` leaves out of the default editor, comma-separated, so a
 * test can see an editor that left a feature out: `?without=media,textstyle`.
 */
const LEAVE_OUT: Record<string, readonly string[]> = {
	textstyle: [
		'subscript',
		'superscript',
		'textAlign',
		'textColor',
		'fontFamily',
		'fontSize'
	],
	toc: ['tableOfContents'],
	media: ['video', 'audio', 'attachment'],
	embeds: ['embed', 'linkPreview'],
	layout: ['columns', 'column']
};

const leftOut = (): Set<string> =>
	new Set(
		(params.get('without') ?? '')
			.split(',')
			.flatMap((feature) => LEAVE_OUT[feature.trim()] ?? [])
	);

/** Whether a subpath is on, given the state of the "All features" switch. */
export const isOn = (flag: Flag, all: boolean) => all || params.has(flag);

/**
 * The extensions for the editor. With no flag and the switch off, it is the
 * default preset, as a host that installs nothing gets it, with only the
 * link preview fetcher added so cards fill themselves in.
 */
export const buildExtensions = (all: boolean): Extensions => {
	const on = (flag: Flag) => isOn(flag, all);
	const without = leftOut();
	let base = withSandboxLinkPreview(
		presets.standard().filter((extension) => !without.has(extension.name))
	);
	if (on('mentions')) base = withSandboxMentions(base);
	if (on('embeds')) {
		base = withEmbeds(base, { fetchLinkPreview: sandboxLinkPreview });
	}
	// `?math=html` draws with KaTeX's own layout, which needs its stylesheet.
	if (params.get('math') === 'html') {
		void import('katex/dist/katex.min.css');
	}
	if (on('math')) {
		base = withMath(base, {
			output: params.get('math') === 'html' ? 'html' : 'mathml'
		});
	}
	return base;
};
