import { Extension } from '@tiptap/core';
import {
	TextSelection,
	type EditorState,
	type Transaction
} from '@tiptap/pm/state';
import {
	TableMap,
	isInTable,
	moveTableColumn,
	moveTableRow,
	selectedRect,
	type TableRect
} from '@tiptap/pm/tables';

import { TABLE_COMMANDS_EXTENSION_NAME } from './constants.js';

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

/**
 * Commands that change a table's structure, beyond the ones Tiptap's table
 * already has.
 */
export const TableCommands = /* @__PURE__ */ Extension.create({
	name: TABLE_COMMANDS_EXTENSION_NAME,

	addCommands() {
		return {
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
				}
		};
	}
});
