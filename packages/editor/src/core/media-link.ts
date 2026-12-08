import type { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';

import {
	ATTACHMENT_NODE,
	AUDIO_NODE,
	EMBED_NODE,
	VIDEO_NODE
} from './constants.js';

/** The blocks an address can be put into instead of being uploaded. */
export const MEDIA_KINDS = ['image', 'video', 'audio', 'file'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

/** The node each kind is stored as. */
export const MEDIA_KIND_NODE: Record<MediaKind, string> = {
	image: 'image',
	video: VIDEO_NODE,
	audio: AUDIO_NODE,
	file: ATTACHMENT_NODE
};

/**
 * File endings that say what an address holds. A link is only turned into
 * a block by its ending: nothing is fetched to find out.
 */
const ENDINGS: Record<MediaKind, readonly string[]> = {
	image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg'],
	video: ['mp4', 'webm', 'ogv', 'mov', 'm4v'],
	audio: ['mp3', 'wav', 'ogg', 'oga', 'm4a', 'aac', 'flac', 'opus'],
	file: [
		'pdf',
		'zip',
		'txt',
		'csv',
		'json',
		'md',
		'rtf',
		'epub',
		'doc',
		'docx',
		'xls',
		'xlsx',
		'ppt',
		'pptx',
		'odt',
		'ods',
		'odp'
	]
};

/**
 * The address as a `URL` when it is a whole `https:` address, else `null`.
 * Only those are taken from a typed link: a relative path means something
 * different on every site the document is shown on.
 */
const httpsUrl = (input: string): URL | null => {
	try {
		const url = new URL(input.trim());
		return url.protocol === 'https:' ? url : null;
	} catch {
		return null;
	}
};

/** Whether a typed address is a whole `https:` address. */
export const isHttpsAddress = (input: string): boolean =>
	httpsUrl(input) !== null;

/**
 * What a link points at, by the ending of its path: `photo.png` is an
 * image, `talk.mp4` a video. `null` for anything else, or a link that is
 * not `https:`.
 */
export const mediaKindOf = (input: string): MediaKind | null => {
	const url = httpsUrl(input);
	if (!url) return null;
	const ending = /\.([a-z\d]+)$/i.exec(url.pathname)?.[1]?.toLowerCase();
	if (!ending) return null;
	return MEDIA_KINDS.find((kind) => ENDINGS[kind].includes(ending)) ?? null;
};

/** The last part of an address's path, as a file's name. */
export const fileNameOf = (input: string): string => {
	const url = httpsUrl(input);
	const last = url?.pathname.split('/').filter(Boolean).pop() ?? '';
	try {
		return decodeURIComponent(last) || url?.hostname || input.trim();
	} catch {
		return last || input.trim();
	}
};

/**
 * Whether a block of this kind can hold the address here: the editor has
 * the block, and the address is a whole `https:` address.
 */
export const canInsertMediaLink = (
	editor: Editor,
	kind: MediaKind,
	input: string
): boolean =>
	editor.schema.nodes[MEDIA_KIND_NODE[kind]] !== undefined &&
	isHttpsAddress(input);

/**
 * Puts an address into a new block of this kind at the selection: the
 * file is shown from where it is, not copied. False when it cannot.
 */
export const insertMediaLink = (
	editor: Editor,
	kind: MediaKind,
	input: string
): boolean => {
	if (!canInsertMediaLink(editor, kind, input)) return false;
	const src = input.trim();
	const chain = editor.chain().focus();
	switch (kind) {
		case 'image':
			return chain.setImage({ src }).run();
		case 'video':
			return chain.setVideo({ src }).run();
		case 'audio':
			return chain.setAudio({ src }).run();
		case 'file':
			return chain.setAttachment({ src, name: fileNameOf(src) }).run();
	}
};

/** The kind of a media block, from its node's name. */
export const mediaKindOfNode = (name: string): MediaKind | null =>
	MEDIA_KINDS.find((kind) => MEDIA_KIND_NODE[kind] === name) ?? null;

/** Why a new address was refused, or `null` once it is in place. */
export type ReplaceLinkResult = 'invalid' | 'notAFile' | null;

/**
 * Puts a new address into the selected image, video, audio clip, file or
 * embed. Its width, alignment and caption stay. What was written about it
 * stays too, the alt text and the title, while a file's name follows the
 * new file.
 *
 * A video or audio page, such as a YouTube link, turns a video or audio
 * block into an embed, and a link to a file turns an embed into that
 * file's block. An image or a file cannot show a page: `'notAFile'`.
 */
export const replaceMediaLink = (
	editor: Editor,
	input: string
): ReplaceLinkResult => {
	const { selection, schema } = editor.state;
	if (!(selection instanceof NodeSelection)) return 'invalid';
	const { node, from: pos } = selection;
	const type = node.type.name;
	const src = input.trim();
	const kept = {
		width: node.attrs.width ?? null,
		align: node.attrs.align ?? null
	};
	// Swaps the block for another type at the same place, keeping it
	// selected, so a figure around it and its caption stay.
	const swap = (name: string, attrs: Record<string, unknown>) =>
		editor
			.chain()
			.focus()
			.command(({ tr }) => {
				const created = schema.nodes[name]?.createAndFill(attrs);
				if (!created) return false;
				tr.replaceWith(pos, pos + node.nodeSize, created);
				tr.setSelection(NodeSelection.create(tr.doc, pos));
				return true;
			});

	if (editor.can().setEmbed?.({ src })) {
		if (type === EMBED_NODE) {
			editor.chain().focus().updateEmbed({ src }).run();
			return null;
		}
		if (type !== VIDEO_NODE && type !== AUDIO_NODE) return 'notAFile';
		// The page's player address comes from the embed's own command.
		swap(EMBED_NODE, { ...kept, src: null })
			.updateEmbed({ src })
			.run();
		return null;
	}

	if (!isHttpsAddress(src)) return 'invalid';
	const kind = type === EMBED_NODE ? mediaKindOf(src) : mediaKindOfNode(type);
	if (!kind || !schema.nodes[MEDIA_KIND_NODE[kind]]) return 'invalid';
	const own =
		kind === 'file'
			? { name: fileNameOf(src), size: null, mime: null }
			: {};
	if (type === EMBED_NODE) {
		swap(MEDIA_KIND_NODE[kind], { ...kept, ...own, src }).run();
		return null;
	}
	editor
		.chain()
		.focus()
		.command(({ tr }) => {
			tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...own, src });
			tr.setSelection(NodeSelection.create(tr.doc, pos));
			return true;
		})
		.run();
	return null;
};
