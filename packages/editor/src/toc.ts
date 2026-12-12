/**
 * The table of contents and the word count.
 *
 * The block is in the standard preset, so an editor has it without
 * importing this. The same exports are on the root, `@blockleaf/editor`;
 * this path stays so existing imports keep working. `withTableOfContents`
 * passes options to the block.
 *
 * The word count is React and needs no extension: put `<TextCount />` inside
 * `BlockleafEditor`, or call `useTextCount`.
 */
export { TABLE_OF_CONTENTS_NODE } from './core/constants.js';
export {
	TableOfContents,
	createTableOfContents,
	withTableOfContents,
	type TableOfContentsOptions
} from './core/nodes/table-of-contents.js';
export { getTableOfContents, type TableOfContentsEntry } from './core/toc.js';
export { useTableOfContents } from './react/use-table-of-contents.js';
export { countText, type TextCounts } from './core/text-count.js';
export { useTextCount, type TextCountState } from './react/use-text-count.js';
export { TextCount, type TextCountProps } from './ui/text-count/text-count.js';
