/**
 * Embeds: a video, song, pen or other page from a fixed list of sites,
 * shown in a frame; and a link preview card for any `https:` link.
 *
 * Both blocks are in the standard preset, so an editor has them without
 * importing this. The same exports are on the root, `@blockleaf/editor`;
 * this path stays so existing imports keep working. `withEmbeds` passes
 * options, such as the host's `fetchLinkPreview`:
 *
 * ```ts
 * import { presets } from '@blockleaf/editor/extensions';
 * import { withEmbeds } from '@blockleaf/editor';
 *
 * const extensions = withEmbeds(presets.standard(), { fetchLinkPreview });
 * ```
 */
import { type Extensions } from '@tiptap/core';

import {
	CAPTION_MENU_EXTENSION_NAME,
	EMBED_NODE,
	LINK_PREVIEW_NODE,
	MEDIA_MENU_EXTENSION_NAME,
	MEDIA_RESIZE_EXTENSION_NAME
} from './core/constants.js';
import { MediaResize } from './core/media-resize.js';
import { Embed } from './core/nodes/embed.js';
import {
	LinkPreview,
	type FetchLinkPreview
} from './core/nodes/link-preview.js';
import {
	createCaptionMenu,
	type CaptionMenuOptions
} from './ui/caption/index.js';
import { createMediaMenu, type MediaMenuOptions } from './ui/media/index.js';

export {
	EMBED_NODE,
	LINK_PREVIEW_NODE,
	MEDIA_MENU_EXTENSION_NAME,
	MEDIA_RESIZE_EXTENSION_NAME
} from './core/constants.js';
export {
	EMBED_PROVIDERS,
	embedProviderOf,
	sanitizeEmbedSrc,
	toEmbedSrc,
	type EmbedProvider
} from './core/embed-providers.js';
export {
	Embed,
	type EmbedAttributes,
	type EmbedOptions
} from './core/nodes/embed.js';
export {
	LinkPreview,
	sanitizeLinkPreviewUrl,
	type FetchLinkPreview,
	type LinkPreviewAttributes,
	type LinkPreviewData,
	type LinkPreviewOptions
} from './core/nodes/link-preview.js';

export type EmbedsOptions = {
	/**
	 * Pasting a supported link alone on an empty line embeds it. `false`
	 * leaves it a link; the slash menu still embeds.
	 */
	pasteToEmbed?: boolean;
	/**
	 * The names of the sites the editor runs on, such as `example.com`.
	 * A Twitch player plays only on the sites its address names. By
	 * default, the page's own host.
	 */
	hosts?: string[];
	/**
	 * Fetches the title, description, site name and picture for a link
	 * card added without them. Without it, a card shows its address.
	 */
	fetchLinkPreview?: FetchLinkPreview;
	/** Resize handles and full width; `false` leaves them out. */
	resize?: false;
	/** The toolbar for a selected embed, or `false`. */
	mediaMenu?: Partial<MediaMenuOptions> | false;
	/** The caption toolbar's options, or `false` to leave it out. */
	captionMenu?: Partial<CaptionMenuOptions> | false;
};

const NAMES: ReadonlySet<string> = new Set([
	EMBED_NODE,
	LINK_PREVIEW_NODE,
	MEDIA_MENU_EXTENSION_NAME,
	MEDIA_RESIZE_EXTENSION_NAME,
	CAPTION_MENU_EXTENSION_NAME
]);

/**
 * The embed and link preview blocks and their chrome: the media toolbar,
 * the caption toolbar and resizing, the same ones `withMedia`
 * adds.
 */
export const createEmbeds = (options: EmbedsOptions = {}): Extensions => [
	options.pasteToEmbed === false || options.hosts
		? Embed.configure({
				pasteToEmbed: options.pasteToEmbed !== false,
				hosts: options.hosts ?? []
			})
		: Embed,
	options.fetchLinkPreview
		? LinkPreview.configure({ fetchLinkPreview: options.fetchLinkPreview })
		: LinkPreview,
	...(options.resize === false ? [] : [MediaResize]),
	// Turned off, each stays in the list switched off, so `BlockleafEditor`
	// does not add its own.
	options.mediaMenu === false
		? createMediaMenu({ enabled: false })
		: createMediaMenu(options.mediaMenu),
	options.captionMenu === false
		? createCaptionMenu({ enabled: false })
		: createCaptionMenu(options.captionMenu)
];

/**
 * Adds the embed block and its chrome to an extension list, replacing any
 * already there. With `withMedia` as well, the toolbars and resizing are
 * shared: each is in the list once.
 */
export const withEmbeds = (
	extensions: Extensions,
	options: EmbedsOptions = {}
): Extensions => [
	...extensions.filter((extension) => !NAMES.has(extension.name)),
	...createEmbeds(options)
];
