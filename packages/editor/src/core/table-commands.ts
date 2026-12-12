import { Extension } from '@tiptap/core';
import { type Node as ProseMirrorNode } from '@tiptap/pm/model';
import {
	TextSelection,
	type EditorState,
	type Transaction
} from '@tiptap/pm/state';
import {
	TableMap,
	addColumn,
	addRow,
	isInTable,
	moveTableColumn,
	moveTableRow,
	selectedRect,
	type TableRect
} from '@tiptap/pm/tables';

import {
	TABLE_COMMANDS_EXTENSION_NAME,
	TABLE_FULL_WIDTH
} from './constants.js';
import { storedWidths, writeColumnWidths } from './table-resize.js';

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		tableCommands: {
			/**
			 * Moves the row the caret is in to `index`, counted from 0 at
			 * the top. The caret moves with it.
			 */
			moveRowTo: (index: number) => ReturnType;
			/**
			 * Moves the column the caret is in to `index`, counted from 0 on
			 * the table's start side. The caret moves with it.
			 */
			moveColumnTo: (index: number) => ReturnType;
			/**
			 * Adds a row at the bottom of the table at `pos`, or of the
			 * table the caret is in.
			 */
			addRowAtEnd: (pos?: number) => ReturnType;
			/**
			 * Adds a column at the end of the table at `pos`, or of the table
			 * the caret is in. When every column has a width, it takes the
			 * width of the column beside it.
			 */
			addColumnAtEnd: (pos?: number) => ReturnType;
			/**
			 * Takes every stored column width away from the table at `pos`,
			 * or the one the caret is in, so its columns share its width
			 * equally again.
			 */
			equalColumnWidths: (pos?: number) => ReturnType;
			/**
			 * Makes the table at `pos`, or the one the caret is in, fill its
			 * container with `'full'`, or with `null` be as wide as its
			 * columns again.
			 */
			setTableWidth: (width: 'full' | null, pos?: number) => ReturnType;
		};
	}
}

/** Where the caret is in its table, and how big the table is. */
export type TableCaret = {
	row: number;
	column: number;
	rows: number;
	columns: number;
};

/** The caret's row and column, or null when it is not in a table. */
export const tableCaret = (state: EditorState): TableCaret | null => {
	if (!isInTable(state)) return null;
	const rect = selectedRect(state);
	return {
		row: rect.top,
		column: rect.left,
		rows: rect.map.height,
		columns: rect.map.width
	};
};

/**
 * Puts the caret in the cell at `row`, `column` of the table at `tablePos`,
 * `offset` into it, as far as the cell reaches.
 */
const placeCaret = (
	tr: Transaction,
	tablePos: number,
	row: number,
	column: number,
	offset: number
) => {
	const table = tr.doc.nodeAt(tablePos);
	if (!table) return;
	const map = TableMap.get(table);
	if (row >= map.height || column >= map.width) return;
	const cellPos = tablePos + 1 + map.positionAt(row, column, table);
	const cell = tr.doc.nodeAt(cellPos);
	if (!cell) return;
	const pos = Math.min(
		cellPos + Math.max(offset, 1),
		cellPos + cell.nodeSize - 1
	);
	tr.setSelection(TextSelection.near(tr.doc.resolve(pos)));
};

/** How far into its cell the caret is, so a move can put it back there. */
const caretOffset = (state: EditorState, rect: TableRect): number =>
	state.selection.from -
	(rect.tableStart + rect.map.positionAt(rect.top, rect.left, rect.table));

/** The table at `pos`, or the one the caret is in. */
const findTable = (
	state: EditorState,
	pos?: number
): { node: ProseMirrorNode; pos: number } | null => {
	if (pos === undefined) {
		if (!isInTable(state)) return null;
		const rect = selectedRect(state);
		return { node: rect.table, pos: rect.tableStart - 1 };
	}
	const node = state.doc.nodeAt(pos);
	return node?.type.spec.tableRole === 'table' ? { node, pos } : null;
};

/** The whole table, as the rect prosemirror-tables' helpers take. */
const wholeTable = (node: ProseMirrorNode, pos: number): TableRect => {
	const map = TableMap.get(node);
	return {
		left: 0,
		top: 0,
		right: map.width,
		bottom: map.height,
		map,
		tableStart: pos + 1,
		table: node
	};
};

/**
 * Commands that change a table's structure, beyond the ones Tiptap's table
 * already has.
 */
export const TableCommands = /* @__PURE__ */ Extension.create({
	name: TABLE_COMMANDS_EXTENSION_NAME,

	addGlobalAttributes() {
		return [
			{
				types: ['table'],
				attributes: {
					// `'full'` fills the container; absent, the table is as
					// wide as its columns. A name, not pixels, as an image's
					// full width is.
					width: {
						default: undefined,
						parseHTML: (element) =>
							element.dataset.width === TABLE_FULL_WIDTH
								? TABLE_FULL_WIDTH
								: undefined,
						renderHTML: (attributes) =>
							attributes.width === TABLE_FULL_WIDTH
								? { 'data-width': TABLE_FULL_WIDTH }
								: {}
					}
				}
			}
		];
	},

	addCommands() {
		return {
			setTableWidth:
				(width, pos) =>
				({ state, dispatch, tr }) => {
					if (width !== null && width !== TABLE_FULL_WIDTH) {
						return false;
					}
					const table = findTable(state, pos);
					if (!table) return false;
					const value = width ?? undefined;
					if (table.node.attrs.width === value) return false;
					if (dispatch)
						tr.setNodeAttribute(table.pos, 'width', value);
					return true;
				},
			moveRowTo:
				(index) =>
				({ state, dispatch, tr }) => {
					if (!isInTable(state)) return false;
					const rect = selectedRect(state);
					const from = rect.top;
					if (index === from || index < 0) return false;
					if (index >= rect.map.height) return false;
					const offset = caretOffset(state, rect);
					const move = moveTableRow({
						from,
						to: index,
						select: false
					});
					if (!move(state, dispatch)) return false;
					if (dispatch) {
						placeCaret(
							tr,
							rect.tableStart - 1,
							index,
							rect.left,
							offset
						);
					}
					return true;
				},
			moveColumnTo:
				(index) =>
				({ state, dispatch, tr }) => {
					if (!isInTable(state)) return false;
					const rect = selectedRect(state);
					const from = rect.left;
					if (index === from || index < 0) return false;
					if (index >= rect.map.width) return false;
					const offset = caretOffset(state, rect);
					const move = moveTableColumn({
						from,
						to: index,
						select: false
					});
					if (!move(state, dispatch)) return false;
					if (dispatch) {
						placeCaret(
							tr,
							rect.tableStart - 1,
							rect.top,
							index,
							offset
						);
					}
					return true;
				},
			addRowAtEnd:
				(pos) =>
				({ state, dispatch, tr }) => {
					const table = findTable(state, pos);
					if (!table) return false;
					if (dispatch) {
						const rect = wholeTable(table.node, table.pos);
						addRow(tr, rect, rect.map.height);
					}
					return true;
				},
			addColumnAtEnd:
				(pos) =>
				({ state, dispatch, tr }) => {
					const table = findTable(state, pos);
					if (!table) return false;
					if (dispatch) {
						const rect = wholeTable(table.node, table.pos);
						const widths = storedWidths(table.node);
						addColumn(tr, rect, rect.map.width);
						const last = widths[widths.length - 1];
						// As in a spreadsheet: with every width set, the table
						// grows by one more column like its neighbour.
						if (last && widths.every((width) => width !== null)) {
							writeColumnWidths(tr, table.pos, [...widths, last]);
						}
					}
					return true;
				},
			equalColumnWidths:
				(pos) =>
				({ state, dispatch, tr }) => {
					const table = findTable(state, pos);
					if (!table) return false;
					const widths = storedWidths(table.node);
					if (widths.every((width) => width === null)) return false;
					if (dispatch) {
						writeColumnWidths(
							tr,
							table.pos,
							widths.map(() => null)
						);
					}
					return true;
				}
		};
	}
});
