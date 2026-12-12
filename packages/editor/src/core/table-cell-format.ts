import { Extension } from '@tiptap/core';
import { type Node as ProseMirrorNode } from '@tiptap/pm/model';
import { type EditorState, type Transaction } from '@tiptap/pm/state';
import { CellSelection } from '@tiptap/pm/tables';

import { readBlockBackground } from './block-background.js';
import {
	CELL_TEXT_ALIGN_TYPES,
	CELL_VERTICAL_ALIGNMENTS,
	TABLE_CELL_FORMAT_EXTENSION_NAME,
	TABLE_CELL_TYPES
} from './constants.js';
import { readTextAlign, type TextAlignment } from './text-align.js';

/** Where a cell's content sits, top to bottom. */
export type CellVerticalAlignment = (typeof CELL_VERTICAL_ALIGNMENTS)[number];

const VERTICAL: ReadonlySet<string> = new Set(CELL_VERTICAL_ALIGNMENTS);
const TEXT_ALIGNABLE: ReadonlySet<string> = new Set(CELL_TEXT_ALIGN_TYPES);

/** A stored or pasted value, kept only if it is a vertical alignment. */
export const readVerticalAlign = (
	value: unknown
): CellVerticalAlignment | undefined =>
	typeof value === 'string' && VERTICAL.has(value)
		? (value as CellVerticalAlignment)
		: undefined;

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		tableCellFormat: {
			/**
			 * Gives the selected cells a background colour, a token such as
			 * `'yellow'`, or takes it off with `null`. Without a cell
			 * selection, the cell the caret is in. With `tablePos`, every
			 * cell of the table that starts there.
			 */
			setCellBackground: (
				color: string | null,
				tablePos?: number
			) => ReturnType;
			/**
			 * Gives the selected cells a text colour, a token such as
			 * `'red'`, or takes it off with `null`. Text with its own colour
			 * keeps it. With `tablePos`, every cell of that table.
			 */
			setCellTextColor: (
				color: string | null,
				tablePos?: number
			) => ReturnType;
			/**
			 * Sets where the selected cells' content sits, top to bottom.
			 * `'top'` or `null` stores nothing, since the top is the default.
			 * With `tablePos`, every cell of that table.
			 */
			setCellVerticalAlign: (
				alignment: CellVerticalAlignment | null,
				tablePos?: number
			) => ReturnType;
			/**
			 * Aligns every paragraph and heading in the selected cells, or
			 * with `null` takes their alignment off. The alignment is the
			 * paragraph's own, so it stays with the text. With `tablePos`,
			 * every cell of that table.
			 */
			setCellTextAlign: (
				alignment: TextAlignment | null,
				tablePos?: number
			) => ReturnType;
			/** Selects the cell the caret is in, as a cell selection. */
			selectCell: () => ReturnType;
			/**
			 * Selects the whole row or column of the cell around `pos`, or
			 * around the caret, as a cell selection.
			 */
			selectTableAxis: (
				axis: 'row' | 'column',
				pos?: number
			) => ReturnType;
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

/** Every cell of the table that starts at `tablePos`; empty for no table. */
export const tableCells = (
	state: EditorState,
	tablePos: number
): SelectedCell[] => {
	const table = state.doc.nodeAt(tablePos);
	if (table?.type.spec.tableRole !== 'table') return [];
	const cells: SelectedCell[] = [];
	table.descendants((node, offset) => {
		if (!isCell(node)) return true;
		cells.push({ node, pos: tablePos + 1 + offset });
		return false;
	});
	return cells;
};

/**
 * The cells a cell command acts on: the whole table at `tablePos` when one
 * is given, else the selected cells.
 */
export const targetCells = (
	state: EditorState,
	tablePos?: number
): SelectedCell[] =>
	tablePos === undefined ? selectedCells(state) : tableCells(state, tablePos);

/**
 * A value every selected cell shares for `name`, or `null` when they differ
 * or none has one. What a menu marks as current. With `tablePos`, every cell
 * of that table instead.
 */
export const sharedCellAttribute = (
	state: EditorState,
	name: string,
	tablePos?: number
): string | null => {
	const values = new Set(
		targetCells(state, tablePos).map(({ node }) => {
			const value: unknown = node.attrs[name];
			return typeof value === 'string' ? value : null;
		})
	);
	const [only] = values;
	return values.size === 1 && only !== undefined ? only : null;
};

/**
 * The horizontal alignment every paragraph and heading in the selected cells
 * shares, or `null` when they differ or none has one.
 */
export const sharedCellTextAlign = (
	state: EditorState,
	tablePos?: number
): string | null => {
	const values = new Set<string | null>();
	for (const { node } of targetCells(state, tablePos)) {
		node.descendants((child) => {
			if (TEXT_ALIGNABLE.has(child.type.name)) {
				values.add(readTextAlign(child.attrs.textAlign) ?? null);
			}
			return !child.isTextblock;
		});
	}
	const [only] = values;
	return values.size === 1 && only !== undefined ? only : null;
};

/** Sets or clears a colour token on the target cells. */
const setCellColor = (
	state: EditorState,
	tr: Transaction,
	dispatch: unknown,
	name: 'backgroundColor' | 'textColor',
	color: string | null,
	tablePos: number | undefined
): boolean => {
	const value = color === null ? undefined : readBlockBackground(color);
	if (color !== null && value === undefined) return false;
	const cells = targetCells(state, tablePos);
	if (cells.length === 0) return false;
	if (dispatch) {
		for (const { pos } of cells) tr.setNodeAttribute(pos, name, value);
	}
	return true;
};

/**
 * A table cell's own format: its background colour, its text colour and
 * where its content sits, top to bottom. Stored on `tableCell` and `tableHeader`. The colour is
 * a token drawn through `--bl-highlight-<token>`, the palette a block
 * background uses, so it reads the same in a cell as on a paragraph. Unset,
 * neither is stored. In every preset, so no editor drops a stored value.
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
					},
					textColor: {
						default: undefined,
						parseHTML: (element) =>
							readBlockBackground(element.dataset.textColor),
						renderHTML: (attributes) => {
							const color = readBlockBackground(
								attributes.textColor
							);
							return color
								? {
										'data-text-color': color,
										style: `color: var(--bl-text-${color})`
									}
								: {};
						}
					},
					verticalAlign: {
						default: undefined,
						parseHTML: (element) =>
							readVerticalAlign(element.style.verticalAlign),
						renderHTML: (attributes) => {
							const align = readVerticalAlign(
								attributes.verticalAlign
							);
							return align
								? {
										'data-vertical-align': align,
										style: `vertical-align: ${align}`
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
				(color, tablePos) =>
				({ state, tr, dispatch }) =>
					setCellColor(
						state,
						tr,
						dispatch,
						'backgroundColor',
						color,
						tablePos
					),

			setCellTextColor:
				(color, tablePos) =>
				({ state, tr, dispatch }) =>
					setCellColor(
						state,
						tr,
						dispatch,
						'textColor',
						color,
						tablePos
					),

			setCellVerticalAlign:
				(alignment, tablePos) =>
				({ state, tr, dispatch }) => {
					const value =
						alignment === null || alignment === 'top'
							? undefined
							: readVerticalAlign(alignment);
					if (
						alignment !== null &&
						readVerticalAlign(alignment) === undefined
					) {
						return false;
					}
					const cells = targetCells(state, tablePos);
					if (cells.length === 0) return false;
					if (dispatch) {
						for (const { pos } of cells) {
							tr.setNodeAttribute(pos, 'verticalAlign', value);
						}
					}
					return true;
				},

			setCellTextAlign:
				(alignment, tablePos) =>
				({ state, tr, dispatch }) => {
					const value =
						alignment === null
							? undefined
							: readTextAlign(alignment);
					if (alignment !== null && value === undefined) return false;
					const cells = targetCells(state, tablePos);
					if (cells.length === 0) return false;
					if (dispatch) {
						for (const { node, pos } of cells) {
							node.descendants((child, offset) => {
								if (TEXT_ALIGNABLE.has(child.type.name)) {
									tr.setNodeAttribute(
										pos + 1 + offset,
										'textAlign',
										value
									);
								}
								return !child.isTextblock;
							});
						}
					}
					return true;
				},

			selectTableAxis:
				(axis, pos) =>
				({ state, tr, dispatch }) => {
					const $pos = state.doc.resolve(pos ?? state.selection.head);
					let $cell = null;
					for (let depth = $pos.depth; depth > 0; depth -= 1) {
						if (isCell($pos.node(depth))) {
							$cell = state.doc.resolve($pos.before(depth));
							break;
						}
					}
					if (!$cell) return false;
					if (dispatch) {
						tr.setSelection(
							axis === 'row'
								? CellSelection.rowSelection($cell)
								: CellSelection.colSelection($cell)
						);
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
