import type { Extensions } from '@tiptap/core';

import { createExtensions } from '../src/core/extensions.js';

/**
 * The standard preset without the named extensions: an editor that left a
 * feature out, which is still a thing a host can do.
 */
export const standardWithout = (...names: string[]): Extensions =>
	createExtensions('standard').filter(
		(extension) => !names.includes(extension.name)
	);

/** The names each feature's extensions go by in the standard preset. */
export const FEATURE = {
	layout: ['columns', 'column'],
	embeds: ['embed', 'linkPreview'],
	media: ['video', 'audio', 'attachment'],
	toc: ['tableOfContents'],
	resize: ['mediaResize'],
	textStyle: [
		'subscript',
		'superscript',
		'textAlign',
		'textColor',
		'fontFamily',
		'fontSize'
	]
} as const;
