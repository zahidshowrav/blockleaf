/**
 * Columns: blocks side by side, two to six in a row.
 *
 * In the standard preset, so an editor has them without importing this.
 * The same exports are on the root, `@blockleaf/editor`; this path stays so
 * existing imports keep working. `withLayout` passes options.
 */
export { COLUMN_NODE, COLUMNS_NODE } from './core/constants.js';
export {
	Column,
	Columns,
	MAX_COLUMNS,
	createLayout,
	withLayout,
	type ColumnsOptions
} from './core/nodes/columns.js';
