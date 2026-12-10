import { Extension } from '@tiptap/core';
import { type Node as ProseMirrorNode } from '@tiptap/pm/model';
import {
	Plugin,
	PluginKey,
	type EditorState,
	type Transaction
} from '@tiptap/pm/state';
import { TableMap, cellAround, selectionCell } from '@tiptap/pm/tables';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';

import { TABLE_RESIZE_EXTENSION_NAME } from './constants.js';

/** Narrower than this and a column cannot hold a word. */
export const MIN_COLUMN_WIDTH = 48;

/**
 * What a column counts as when it has no width and nothing to measure it
 * by, as Tiptap's table counts it.
 */
const CELL_MIN_WIDTH = 25;

/** How close to a cell's edge a mouse has to be to grab it, in pixels. */
const EDGE_DISTANCE = 5;

/** How far one press of the resize shortcut moves, as a share of the page. */
const KEY_STEP = 0.1;

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		tableResize: {
			/**
			 * Sets the width of the column the caret is in, in pixels,
			 * kept to at least 48; `null` takes its stored width away.
			 * Every other column keeps the width it is drawn at.
			 */
			setColumnWidth: (width: number | null) => ReturnType;
		};
	}
}

/** A column edge: the table, and the column whose end edge it is. */
interface ColumnEdge {
	/** Where the table node starts. */
	table: number;
	/** The column's index, counted from the table's start side. */
	column: number;
}

interface ResizeState {
	/** The edge under the mouse, if any. */
	hover: ColumnEdge | null;
	/** True while a handle is being dragged: the hover edge stays put. */
	dragging: boolean;
}

interface ResizeMeta {
	hover?: ColumnEdge | null;
	dragging?: boolean;
}

const resizeKey = new PluginKey<ResizeState>('blockleafTableResize');

const sameEdge = (a: ColumnEdge | null, b: ColumnEdge | null): boolean =>
	a === b ||
	(a !== null && b !== null && a.table === b.table && a.column === b.column);

/** The table at `pos`, or null if it is not a table any more. */
const tableAt = (doc: ProseMirrorNode, pos: number): ProseMirrorNode | null => {
	const node = doc.nodeAt(pos);
	return node?.type.spec.tableRole === 'table' ? node : null;
};

/**
 * The edge on the end side of the cell that starts at `cellPos`: the last
 * column it covers.
 */
const endEdgeOf = (
	doc: ProseMirrorNode,
	cellPos: number
): ColumnEdge | null => {
	const $cell = doc.resolve(cellPos);
	const table = $cell.node(-1);
	if (table.type.spec.tableRole !== 'table') return null;
	const tableStart = $cell.start(-1);
	const map = TableMap.get(table);
	const rect = map.findCell(cellPos - tableStart);
	return { table: tableStart - 1, column: rect.right - 1 };
};

/** The column edge the caret is beside: its cell's end side. */
const caretEdge = (state: EditorState): ColumnEdge | null => {
	try {
		return endEdgeOf(state.doc, selectionCell(state).pos);
	} catch {
		// `selectionCell` throws when the selection is not in a table.
		return null;
	}
};

/** Widths per column; null for a column with no width. */
export type ColumnWidths = (number | null)[];

/** The `colwidth` a cell stores, one slot per column it spans. */
const cellWidths = (cell: ProseMirrorNode): ColumnWidths => {
	const span =
		typeof cell.attrs.colspan === 'number' ? cell.attrs.colspan : 1;
	const stored: unknown = cell.attrs.colwidth;
	return Array.from({ length: span }, (_, index) => {
		const width = Array.isArray(stored) ? stored[index] : undefined;
		return typeof width === 'number' && width > 0 ? width : null;
	});
};

/** Every column's stored width; null for a column with none. */
export const storedWidths = (table: ProseMirrorNode): ColumnWidths => {
	const map = TableMap.get(table);
	const widths: ColumnWidths = Array.from({ length: map.width }, () => null);
	const seen = new Set<number>();
	for (const offset of map.map) {
		if (seen.has(offset)) continue;
		seen.add(offset);
		const cell = table.nodeAt(offset);
		if (!cell) continue;
		const { left } = map.findCell(offset);
		cellWidths(cell).forEach((width, index) => {
			if (width !== null && widths[left + index] === null) {
				widths[left + index] = width;
			}
		});
	}
	return widths;
};

/**
 * Every column's width as it is drawn now: its stored width, or what it
 * measures on the page. Null for a column that has neither, as in a page
 * with no layout.
 */
const drawnWidths = (
	view: EditorView,
	tablePos: number,
	table: ProseMirrorNode
): ColumnWidths => {
	const map = TableMap.get(table);
	const measured: ColumnWidths = Array.from(
		{ length: map.width },
		() => null
	);
	const seen = new Set<number>();
	for (const offset of map.map) {
		if (seen.has(offset)) continue;
		seen.add(offset);
		const cell = table.nodeAt(offset);
		// A cell covering one column is the only exact measure of it.
		if (!cell || cellWidths(cell).length !== 1) continue;
		const { left } = map.findCell(offset);
		if (measured[left] !== null) continue;
		const dom = view.nodeDOM(tablePos + 1 + offset);
		const width =
			dom instanceof HTMLElement ? dom.getBoundingClientRect().width : 0;
		if (width > 0) measured[left] = Math.round(width);
	}
	return storedWidths(table).map(
		(width, column) => width ?? measured[column] ?? null
	);
};

/**
 * Stores every column's width, on every cell. A cell spanning a column with
 * no width writes 0 in that slot, which means "none", as Tiptap's table
 * reads it.
 */
export const writeColumnWidths = (
	tr: Transaction,
	tablePos: number,
	widths: ColumnWidths
): Transaction => {
	const table = tableAt(tr.doc, tablePos);
	if (!table) return tr;
	const map = TableMap.get(table);
	const seen = new Set<number>();
	for (const offset of map.map) {
		if (seen.has(offset)) continue;
		seen.add(offset);
		const cell = table.nodeAt(offset);
		if (!cell) continue;
		const { left, right } = map.findCell(offset);
		const slots = widths.slice(left, right).map((width) => width ?? 0);
		const next = slots.some((width) => width > 0) ? slots : null;
		const current: unknown = cell.attrs.colwidth ?? null;
		if (JSON.stringify(next) === JSON.stringify(current)) continue;
		tr.setNodeAttribute(tablePos + 1 + offset, 'colwidth', next);
	}
	return tr;
};

/**
 * The widths after one column is set to `width`. Every other column keeps
 * the width it is drawn at, so it does not move: the table grows or shrinks
 * by the difference, as a spreadsheet's does. `null` takes only this
 * column's width away.
 */
const resized = (
	widths: ColumnWidths,
	column: number,
	width: number | null
): ColumnWidths =>
	widths.map((current, index) => (index === column ? width : current));

/**
 * Takes a drawn width off every `<col>` whose column no longer stores one.
 * Tiptap's table view writes a `<col>`'s width when a column gains one but
 * not when it loses it, so equal widths, or an undone resize, would stay
 * drawn at the old width until the page reloads.
 */
export const clearStaleColumns = (view: EditorView, tablePos: number) => {
	const table = tableAt(view.state.doc, tablePos);
	const dom = view.nodeDOM(tablePos);
	if (!table || !(dom instanceof HTMLElement)) return;
	const cols = dom.querySelectorAll<HTMLElement>(':scope colgroup > col');
	storedWidths(table).forEach((width, column) => {
		const col = cols[column];
		if (width === null && col && col.style.width) col.style.width = '';
	});
};

/** The widget drawn on the end edge of one cell. */
const handleWidget = (
	pos: number,
	first: boolean,
	hover: boolean,
	caret: boolean
): Decoration =>
	Decoration.widget(
		pos,
		(view) => {
			const element = view.dom.ownerDocument.createElement('div');
			element.className = 'blockleaf-column-resize';
			// Pointer only: the keyboard has the shortcut, so the handle is
			// neither announced nor focusable.
			element.setAttribute('aria-hidden', 'true');
			element.contentEditable = 'false';
			if (first) element.dataset.first = 'true';
			if (hover) element.dataset.hover = 'true';
			if (caret) element.dataset.caret = 'true';
			return element;
		},
		{
			key: `column-resize-${first}-${hover}-${caret}`,
			side: 1,
			ignoreSelection: true
		}
	);

/** A widget at the end of every cell whose end edge is `edge`. */
const edgeWidgets = (
	doc: ProseMirrorNode,
	edge: ColumnEdge,
	hover: boolean,
	caret: boolean
): Decoration[] => {
	const table = tableAt(doc, edge.table);
	if (!table) return [];
	const map = TableMap.get(table);
	const start = edge.table + 1;
	const widgets: Decoration[] = [];
	for (let row = 0; row < map.height; row += 1) {
		const index = row * map.width + edge.column;
		const offset = map.map[index];
		if (offset === undefined) continue;
		const endsHere =
			edge.column === map.width - 1 || map.map[index + 1] !== offset;
		const startsHere = row === 0 || map.map[index - map.width] !== offset;
		if (!endsHere || !startsHere) continue;
		const cell = table.nodeAt(offset);
		if (!cell) continue;
		widgets.push(
			handleWidget(
				start + offset + cell.nodeSize - 1,
				widgets.length === 0,
				hover,
				caret
			)
		);
	}
	return widgets;
};

/** The cell under a pointer, and whether it is near an edge. */
const edgeAtPointer = (
	view: EditorView,
	event: PointerEvent
): ColumnEdge | null => {
	const target = event.target;
	if (!(target instanceof Element)) return null;
	const dom = target.closest('td, th');
	if (!(dom instanceof HTMLElement) || !view.dom.contains(dom)) return null;
	const rect = dom.getBoundingClientRect();
	const rtl =
		view.dom.ownerDocument.defaultView?.getComputedStyle(dom).direction ===
		'rtl';
	const end = rtl ? rect.left : rect.right;
	const start = rtl ? rect.right : rect.left;
	const nearEnd = Math.abs(event.clientX - end) <= EDGE_DISTANCE;
	const nearStart = Math.abs(event.clientX - start) <= EDGE_DISTANCE;
	if (!nearEnd && !nearStart) return null;

	let $cell;
	try {
		$cell = cellAround(view.state.doc.resolve(view.posAtDOM(dom, 0)));
	} catch {
		return null;
	}
	if (!$cell) return null;
	const edge = endEdgeOf(view.state.doc, $cell.pos);
	if (!edge) return null;
	if (nearEnd) return edge;
	// The start edge of a cell is the end edge of the column before it.
	const table = tableAt(view.state.doc, edge.table);
	if (!table) return null;
	const map = TableMap.get(table);
	const left = map.findCell($cell.pos - edge.table - 1).left;
	return left > 0 ? { table: edge.table, column: left - 1 } : null;
};

/** The page width a column may grow to, as the media resize measures it. */
const pageWidth = (view: EditorView): number => {
	const style = getComputedStyle(view.dom);
	const padding =
		(Number.parseFloat(style.paddingLeft) || 0) +
		(Number.parseFloat(style.paddingRight) || 0);
	return Math.max(view.dom.clientWidth - padding, MIN_COLUMN_WIDTH);
};

/** The `<table>` and its `<col>`s, as Tiptap's table view draws them. */
const tableElements = (
	view: EditorView,
	pos: number
): { table: HTMLTableElement; cols: HTMLTableColElement[] } | null => {
	const dom = view.nodeDOM(pos);
	if (!(dom instanceof HTMLElement)) return null;
	const table =
		dom instanceof HTMLTableElement ? dom : dom.querySelector('table');
	if (!table) return null;
	const cols = Array.from(
		table.querySelectorAll(':scope > colgroup > col')
	).filter((col) => col instanceof HTMLTableColElement);
	return { table, cols };
};

/** One drag of a handle, from press to release. */
class ColumnDrag {
	private readonly startX: number;
	private readonly startWidth: number;
	private readonly startWidths: ColumnWidths;
	private readonly direction: number;
	private readonly view: EditorView;
	private readonly edge: ColumnEdge;
	/** The table's inline style before the drag, put back after it. */
	private readonly startStyle: string;
	private readonly startColStyles: string[];
	private width: number;

	constructor(
		view: EditorView,
		edge: ColumnEdge,
		event: PointerEvent,
		handle: HTMLElement
	) {
		this.view = view;
		this.edge = edge;
		const table = tableAt(view.state.doc, edge.table);
		this.startWidths = table ? drawnWidths(view, edge.table, table) : [];
		this.startX = event.clientX;
		this.startWidth = this.startWidths[edge.column] ?? CELL_MIN_WIDTH;
		this.width = this.startWidth;
		this.direction =
			view.dom.ownerDocument.defaultView?.getComputedStyle(handle)
				.direction === 'rtl'
				? -1
				: 1;
		const elements = tableElements(view, edge.table);
		this.startStyle = elements?.table.style.cssText ?? '';
		this.startColStyles =
			elements?.cols.map((col) => col.style.cssText) ?? [];

		const window_ = view.dom.ownerDocument.defaultView;
		window_?.addEventListener('pointermove', this.move);
		window_?.addEventListener('pointerup', this.end);
		window_?.addEventListener('pointercancel', this.end);
		window_?.addEventListener('keydown', this.cancel, true);
		view.dispatch(
			view.state.tr.setMeta(resizeKey, { hover: edge, dragging: true })
		);
	}

	private stop() {
		const window_ = this.view.dom.ownerDocument.defaultView;
		window_?.removeEventListener('pointermove', this.move);
		window_?.removeEventListener('pointerup', this.end);
		window_?.removeEventListener('pointercancel', this.end);
		window_?.removeEventListener('keydown', this.cancel, true);
	}

	/**
	 * Draws the widths without storing them: every column at its own width,
	 * and the table as wide as they add up to, as Tiptap's table view will
	 * draw them once they are stored.
	 */
	private preview(widths: ColumnWidths) {
		const elements = tableElements(this.view, this.edge.table);
		if (!elements) return;
		elements.cols.forEach((col, index) => {
			const width = widths[index];
			if (width !== null && width !== undefined) {
				col.style.width = `${width}px`;
				col.style.removeProperty('min-width');
			}
		});
		if (widths.every((width) => width !== null)) {
			const total = widths.reduce<number>(
				(sum, width) => sum + (width ?? 0),
				0
			);
			elements.table.style.width = `${total}px`;
			elements.table.style.removeProperty('min-width');
		}
	}

	/** Puts the table back as it was drawn before the drag. */
	private restore() {
		const elements = tableElements(this.view, this.edge.table);
		if (!elements) return;
		elements.table.style.cssText = this.startStyle;
		elements.cols.forEach((col, index) => {
			col.style.cssText = this.startColStyles[index] ?? '';
		});
	}

	private move = (event: PointerEvent) => {
		const moved = (event.clientX - this.startX) * this.direction;
		this.width = Math.round(
			Math.max(this.startWidth + moved, MIN_COLUMN_WIDTH)
		);
		// Shown straight away, stored once on release: one undo step and one
		// `onChange` per drag, not one per pixel.
		this.preview(resized(this.startWidths, this.edge.column, this.width));
	};

	private end = (event: PointerEvent) => {
		this.stop();
		const { state } = this.view;
		const tr = state.tr.setMeta(resizeKey, { dragging: false });
		if (event.type === 'pointerup' && this.width !== this.startWidth) {
			writeColumnWidths(
				tr,
				this.edge.table,
				resized(this.startWidths, this.edge.column, this.width)
			);
		} else {
			this.restore();
		}
		this.view.dispatch(tr);
	};

	/** Escape puts the column back as it was. */
	private cancel = (event: KeyboardEvent) => {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		event.stopPropagation();
		this.stop();
		this.restore();
		this.view.dispatch(
			this.view.state.tr.setMeta(resizeKey, { dragging: false })
		);
	};
}

/**
 * Column resizing for tables, in every preset that has them. The width is
 * stored in each cell's `colwidth`, in pixels, the field the schema has
 * always had for it.
 *
 * Only the resized column changes: the others keep the width they are drawn
 * at, and the table grows or shrinks by the difference, as a spreadsheet's
 * does.
 *
 * With a mouse, a handle shows on the column edge under the pointer. On a
 * touch screen nothing hovers, so the handle sits on the edge of the column
 * the caret is in. `Alt-Shift-ArrowLeft` and `Alt-Shift-ArrowRight` narrow
 * and widen that column by a tenth of the page, for a keyboard. Escape
 * during a drag puts the column back.
 */
export const TableResize = /* @__PURE__ */ Extension.create({
	name: TABLE_RESIZE_EXTENSION_NAME,

	addCommands() {
		const editor = this.editor;
		return {
			setColumnWidth:
				(width) =>
				({ state, tr, dispatch }) => {
					const edge = caretEdge(state);
					const table = edge ? tableAt(state.doc, edge.table) : null;
					if (!edge || !table) return false;
					if (width !== null && !Number.isFinite(width)) return false;
					if (dispatch) {
						const widths = drawnWidths(
							editor.view,
							edge.table,
							table
						);
						writeColumnWidths(
							tr,
							edge.table,
							resized(
								widths,
								edge.column,
								width === null
									? null
									: Math.round(
											Math.max(width, MIN_COLUMN_WIDTH)
										)
							)
						);
					}
					return true;
				}
		};
	},

	addKeyboardShortcuts() {
		const step = (direction: number) => () => {
			const { view, state } = this.editor;
			const edge = caretEdge(state);
			const table = edge ? tableAt(state.doc, edge.table) : null;
			if (!edge || !table) return false;
			const current =
				drawnWidths(view, edge.table, table)[edge.column] ??
				CELL_MIN_WIDTH;
			return this.editor.commands.setColumnWidth(
				current + direction * pageWidth(view) * KEY_STEP
			);
		};
		return {
			'Alt-Shift-ArrowLeft': step(-1),
			'Alt-Shift-ArrowRight': step(1)
		};
	},

	addProseMirrorPlugins() {
		const editor = this.editor;
		return [
			new Plugin<ResizeState>({
				key: resizeKey,
				state: {
					init: () => ({ hover: null, dragging: false }),
					apply: (tr, value, _old, state) => {
						const meta = tr.getMeta(resizeKey) as
							ResizeMeta | undefined;
						let { hover } = value;
						const dragging = meta?.dragging ?? value.dragging;
						if (meta && 'hover' in meta) hover = meta.hover ?? null;
						else if (hover && tr.docChanged) {
							const table = tr.mapping.map(hover.table, 1);
							const node = tableAt(state.doc, table);
							hover =
								node && hover.column < TableMap.get(node).width
									? { table, column: hover.column }
									: null;
						}
						return sameEdge(hover, value.hover) &&
							dragging === value.dragging
							? value
							: { hover, dragging };
					}
				},
				view: () => ({
					update: (view, previous) => {
						if (previous.doc.eq(view.state.doc)) return;
						// Every table, not only the caret's: equal widths from
						// the block menu, or an undo, can change a table the
						// caret is not in. Text is not walked into.
						view.state.doc.descendants((node, pos) => {
							if (node.type.spec.tableRole === 'table') {
								clearStaleColumns(view, pos);
								return false;
							}
							return !node.isTextblock;
						});
					}
				}),
				props: {
					decorations: (state) => {
						if (!editor.isEditable) return null;
						const hover = resizeKey.getState(state)?.hover ?? null;
						const caret = caretEdge(state);
						const widgets = sameEdge(hover, caret)
							? hover
								? edgeWidgets(state.doc, hover, true, true)
								: []
							: [
									...(hover
										? edgeWidgets(
												state.doc,
												hover,
												true,
												false
											)
										: []),
									...(caret
										? edgeWidgets(
												state.doc,
												caret,
												false,
												true
											)
										: [])
								];
						return widgets.length
							? DecorationSet.create(state.doc, widgets)
							: null;
					},
					handleDOMEvents: {
						pointermove: (view, event) => {
							if (event.pointerType !== 'mouse') return false;
							const current = resizeKey.getState(view.state);
							if (!current || current.dragging) return false;
							const onHandle =
								event.target instanceof Element &&
								event.target.closest(
									'.blockleaf-column-resize'
								);
							const edge = onHandle
								? current.hover
								: edgeAtPointer(view, event);
							if (!sameEdge(edge, current.hover)) {
								view.dispatch(
									view.state.tr.setMeta(resizeKey, {
										hover: edge
									})
								);
							}
							return false;
						},
						pointerleave: (view) => {
							const current = resizeKey.getState(view.state);
							if (current?.hover && !current.dragging) {
								view.dispatch(
									view.state.tr.setMeta(resizeKey, {
										hover: null
									})
								);
							}
							return false;
						},
						pointerdown: (view, event) => {
							if (!view.editable || event.button !== 0)
								return false;
							const handle =
								event.target instanceof Element
									? event.target.closest(
											'.blockleaf-column-resize'
										)
									: null;
							if (!(handle instanceof HTMLElement)) return false;
							const current = resizeKey.getState(view.state);
							const edge = handle.dataset.hover
								? (current?.hover ?? null)
								: caretEdge(view.state);
							if (!edge) return false;
							// No caret move, no text selection, and on a phone
							// no scroll: the press is the drag's alone.
							event.preventDefault();
							new ColumnDrag(view, edge, event, handle);
							return true;
						}
					}
				}
			})
		];
	}
});
