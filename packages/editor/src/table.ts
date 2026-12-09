/**
 * Column resizing for tables, as an opt-in subpath.
 *
 * Tables are in the main entry; resizing their columns is not, so an editor
 * that never needs it does not ship it. A column's width is stored in each
 * cell's `colwidth`, which `@blockleaf/renderer` has always drawn.
 *
 * ```ts
 * import { presets } from '@blockleaf/editor/extensions';
 * import { withTableResize } from '@blockleaf/editor/table';
 *
 * const extensions = withTableResize(presets.standard());
 * ```
 */
export { TABLE_RESIZE_EXTENSION_NAME } from './core/constants.js';
export {
	MIN_COLUMN_WIDTH,
	TableResize,
	withTableResize
} from './core/table-resize.js';
