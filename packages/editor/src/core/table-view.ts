import { TableView } from '@tiptap/extension-table';
import { type Node as ProseMirrorNode } from '@tiptap/pm/model';

import { TABLE_FULL_WIDTH } from './constants.js';
import { MIN_COLUMN_WIDTH, storedWidths } from './table-resize.js';

/**
 * The width of a column that stores none, through a custom property a host
 * can set. The renderer writes the same value, so a table reads as it edits.
 */
export const DEFAULT_COLUMN_WIDTH = 'var(--bl-table-column-width, 160px)';

/** Sets one inline style only when it changes, so a redraw costs nothing. */
const setStyle = (element: HTMLElement, name: string, value: string) => {
	if (element.style.getPropertyValue(name) !== value) {
		if (value) element.style.setProperty(name, value);
		else element.style.removeProperty(name);
	}
};

/**
 * Draws a table's columns and its width from what it stores.
 *
 * A column with a stored width is that many pixels; one without is the
 * default width. The table is the sum of its columns, so each new column
 * makes it wider, and once it is wider than its container it scrolls. A
 * table stored with `width: "full"` fills its container instead, and a
 * column without a width shares what is left.
 */
export const drawTableColumns = (
	node: ProseMirrorNode,
	colgroup: HTMLElement,
	table: HTMLElement
) => {
	const full = node.attrs.width === TABLE_FULL_WIDTH;
	const widths = storedWidths(node);
	const cols = Array.from(colgroup.children) as HTMLElement[];
	let pixels = 0;
	let unset = 0;
	widths.forEach((width, index) => {
		const col = cols[index];
		if (width === null) unset += 1;
		else pixels += width;
		if (!col) return;
		setStyle(col, 'min-width', '');
		setStyle(
			col,
			'width',
			width !== null ? `${width}px` : full ? '' : DEFAULT_COLUMN_WIDTH
		);
	});

	if (full) {
		table.dataset.width = TABLE_FULL_WIDTH;
		setStyle(table, 'width', '100%');
		setStyle(table, 'min-width', `${pixels + unset * MIN_COLUMN_WIDTH}px`);
	} else {
		delete table.dataset.width;
		setStyle(
			table,
			'width',
			unset === 0
				? `${pixels}px`
				: `calc(${pixels}px + ${unset} * ${DEFAULT_COLUMN_WIDTH})`
		);
		setStyle(table, 'min-width', '');
	}
};

/**
 * Tiptap's table view, drawing the columns as {@link drawTableColumns} does
 * after each of its own updates. Its own drawing gives a column with no
 * width only a minimum, and never clears a width a column has lost.
 */
export class BlockleafTableView extends TableView {
	constructor(...args: ConstructorParameters<typeof TableView>) {
		super(...args);
		drawTableColumns(this.node, this.colgroup, this.table);
	}

	override update(node: ProseMirrorNode): boolean {
		if (!super.update(node)) return false;
		drawTableColumns(this.node, this.colgroup, this.table);
		return true;
	}
}
