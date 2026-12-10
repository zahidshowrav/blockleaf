import { Extension } from '@tiptap/core';
import { type Node as ProseMirrorNode } from '@tiptap/pm/model';
import { type EditorState } from '@tiptap/pm/state';
import { CellSelection } from '@tiptap/pm/tables';

import { readBlockBackground } from './block-background.js';
import {
	TABLE_CELL_FORMAT_EXTENSION_NAME,
	TABLE_CELL_TYPES
} from './constants.js';

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		tableCellFormat: {
			/**
			 * Gives the selected cells a background colour, a token such as
			 * `'yellow'`, or takes it off with `null`. Without a cell
			 * selection, the cell the caret is in.
			 */
			setCellBackground: (color: string | null) => ReturnType;
			/** Selects the cell the caret is in, as a cell selection. */
			selectCell: () => ReturnType;
		};
	}
}

const isCell = (node: ProseMirrorNode): boolean => {
	const role: unknown = node.type.spec.tableRole;
	return role === 'cell' || role === 'header_cell';
};

/** A cell and the position before it. */
export type SelectedCell = { node: ProseMirrorNode; pos: number };

/**
 * The cells a cell command acts on: every cell of a cell selection, or else
 * the one cell around the caret. Empty outside a table.
 */
export const selectedCells = (state: EditorState): SelectedCell[] => {
	const { selection } = state;
	if (selection instanceof CellSelection) {
		const cells: SelectedCell[] = [];
		selection.forEachCell((node, pos) => cells.push({ node, pos }));
		return cells;
	}
	const { $from } = selection;
	for (let depth = $from.depth; depth > 0; depth -= 1) {
		const node = $from.node(depth);
		if (isCell(node)) return [{ node, pos: $from.before(depth) }];
	}
	return [];
};

/**
 * A value every selected cell shares for `name`, or `null` when they differ
 * or none has one. What a menu marks as current.
 */
export const sharedCellAttribute = (
	state: EditorState,
	name: string
): string | null => {
	const values = new Set(
		selectedCells(state).map(({ node }) => {
			const value: unknown = node.attrs[name];
			return typeof value === 'string' ? value : null;
		})
	);
	const [only] = values;
	return values.size === 1 && only !== undefined ? only : null;
};

/**
 * A table cell's own format: its background colour. Stored on `tableCell`
 * and `tableHeader` as a token and drawn through `--bl-highlight-<token>`,
 * the palette a block background uses, so a colour reads the same in a
 * cell as on a paragraph. Unset, nothing is stored. In every preset, so no
 * editor drops a stored colour.
 */
export const TableCellFormat = /* @__PURE__ */ Extension.create({
	name: TABLE_CELL_FORMAT_EXTENSION_NAME,

	addGlobalAttributes() {
		return [
			{
				types: [...TABLE_CELL_TYPES],
				attributes: {
					backgroundColor: {
						default: undefined,
						parseHTML: (element) =>
							readBlockBackground(element.dataset.background),
						renderHTML: (attributes) => {
							const color = readBlockBackground(
								attributes.backgroundColor
							);
							return color
								? {
										'data-background': color,
										style: `background-color: var(--bl-highlight-${color})`
									}
								: {};
						}
					}
				}
			}
		];
	},

	addCommands() {
		return {
			setCellBackground:
				(color) =>
				({ state, tr, dispatch }) => {
					const value =
						color === null ? undefined : readBlockBackground(color);
					if (color !== null && value === undefined) return false;
					const cells = selectedCells(state);
					if (cells.length === 0) return false;
					if (dispatch) {
						for (const { pos } of cells) {
							tr.setNodeAttribute(pos, 'backgroundColor', value);
						}
					}
					return true;
				},

			selectCell:
				() =>
				({ state, tr, dispatch }) => {
					const [cell] = selectedCells(state);
					if (!cell || state.selection instanceof CellSelection) {
						return false;
					}
					if (dispatch) {
						tr.setSelection(CellSelection.create(tr.doc, cell.pos));
					}
					return true;
				}
		};
	}
});
