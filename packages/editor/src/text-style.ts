/**
 * Text styles: text colour, font family and size, subscript, superscript and
 * text alignment.
 *
 * In the standard preset, so an editor has them without importing this. The
 * same exports are on the root, `@blockleaf/editor`; this path stays so
 * existing imports keep working.
 */
import type { Extensions } from '@tiptap/core';

import {
	SUBSCRIPT_MARK,
	SUPERSCRIPT_MARK,
	TEXT_ALIGN_EXTENSION_NAME,
	TEXT_COLOR_MARK,
	FONT_FAMILY_MARK,
	FONT_SIZE_MARK
} from './core/constants.js';
import { FontFamily } from './core/marks/font-family.js';
import { FontSize } from './core/marks/font-size.js';
import { Subscript, Superscript } from './core/marks/script.js';
import { TextColor } from './core/marks/text-color.js';
import { TextAlign } from './core/text-align.js';

export {
	SUBSCRIPT_MARK,
	SUPERSCRIPT_MARK,
	TEXT_ALIGNMENTS,
	TEXT_ALIGN_EXTENSION_NAME,
	TEXT_COLORS,
	TEXT_COLOR_MARK,
	FONT_FAMILIES,
	FONT_FAMILY_MARK,
	FONT_SIZES,
	FONT_SIZE_MARK,
	MAX_FONT_SIZE,
	MIN_FONT_SIZE
} from './core/constants.js';
export { FontFamily } from './core/marks/font-family.js';
export { FontSize } from './core/marks/font-size.js';
export { Subscript, Superscript } from './core/marks/script.js';
export { TextColor, readColorToken } from './core/marks/text-color.js';
export { readStyleToken } from './core/marks/token-mark.js';
export { TextAlign, type TextAlignment } from './core/text-align.js';

/** Every text style, ready to add to an extension list. */
export const createTextStyle = (): Extensions => [
	Subscript,
	Superscript,
	TextAlign,
	TextColor,
	FontFamily,
	FontSize
];

const NAMES: ReadonlySet<string> = new Set([
	SUBSCRIPT_MARK,
	SUPERSCRIPT_MARK,
	TEXT_ALIGN_EXTENSION_NAME,
	TEXT_COLOR_MARK,
	FONT_FAMILY_MARK,
	FONT_SIZE_MARK
]);

/**
 * Adds the text styles to an extension list, replacing any extension of the
 * same name already in it — two with one name is a Tiptap warning and an
 * undefined winner.
 */
export const withTextStyle = (extensions: Extensions): Extensions => [
	...extensions.filter((extension) => !NAMES.has(extension.name)),
	...createTextStyle()
];
