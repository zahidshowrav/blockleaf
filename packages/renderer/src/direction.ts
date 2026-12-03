import { type RenderableNode } from './types.js';

/**
 * Which way a block reads, from its own first letter, the way the editor
 * decides it. The editor's copy works on ProseMirror nodes and this one on
 * stored JSON; the renderer cannot import the editor, so the rule is kept
 * twice and a test holds the two to each other.
 */

/** Which way a block's text reads. */
export type TextDirection = 'ltr' | 'rtl';

/**
 * The right-to-left scripts: Hebrew, Arabic, Syriac, Thaana, N'Ko and their
 * neighbours, their presentation forms, and the historic and newer scripts
 * written right to left outside the first plane.
 */
const RIGHT_TO_LEFT =
	/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/u;
const LETTER = /\p{L}/u;

/**
 * The direction of a piece of text, from its first letter. Text with no
 * letter at all, such as `42` or nothing, has none.
 */
export const textDirection = (text: string): TextDirection | undefined => {
	const letter = LETTER.exec(text);
	if (!letter) return undefined;
	return RIGHT_TO_LEFT.test(letter[0]) ? 'rtl' : 'ltr';
};

/**
 * The blocks that take a direction from their first letter: the text
 * blocks, and the blocks that hold them, so a list's markers and a quote's
 * bar sit on the side its text starts from.
 */
const DIRECTED: ReadonlySet<string> = new Set([
	'paragraph',
	'heading',
	'caption',
	'blockquote',
	'bulletList',
	'orderedList',
	'listItem',
	'taskList',
	'taskItem',
	'callout',
	'details',
	'tableCell',
	'tableHeader'
]);

/** Blocks that always read left to right. */
const LEFT_TO_RIGHT: ReadonlySet<string> = new Set(['codeBlock', 'mathBlock']);

const firstDirection = (node: RenderableNode): TextDirection | undefined => {
	for (const child of node.content ?? []) {
		const type = child.type ?? '';
		if (LEFT_TO_RIGHT.has(type)) continue;
		const found =
			type === 'text'
				? textDirection(child.text ?? '')
				: firstDirection(child);
		if (found) return found;
	}
	return undefined;
};

/**
 * The direction a block is drawn with: always left to right for code and
 * formulas, its first letter's for text and the blocks that hold it, and
 * none for anything else, which takes its parent's.
 */
export const blockDirection = (
	node: RenderableNode
): TextDirection | undefined => {
	const type = node.type ?? '';
	if (LEFT_TO_RIGHT.has(type)) return 'ltr';
	return DIRECTED.has(type) ? firstDirection(node) : undefined;
};
