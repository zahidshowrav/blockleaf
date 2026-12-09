import { Extension, type Extensions } from '@tiptap/core';
import { type Node as ProseMirrorNode } from '@tiptap/pm/model';
import {
	Plugin,
	PluginKey,
	type EditorState,
	type Transaction
} from '@tiptap/pm/state';
import {
	TableMap,
	cellAround,
	selectionCell,
	updateColumnsOnResize
} from '@tiptap/pm/tables';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';

import { TABLE_RESIZE_EXTENSION_NAME } from './constants.js';

/** Narrower than this and a column cannot hold a word. */
export const MIN_COLUMN_WIDTH = 48;

/**
 * What a column with no stored width counts as. Tiptap's table draws its
 * columns with this, so the preview during a drag must use it too.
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
			 * kept to at least 48; `null` takes the stored width away.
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

/** The width stored for a column in its first row, or null for none. */
const storedWidth = (table: ProseMirrorNode, column: number): number | null => {
	const map = TableMap.get(table);
	const offset = map.map[column];
	if (offset === undefined) return null;
	const cell = table.nodeAt(offset);
	if (!cell) return null;
	const index = column - map.colCount(offset);
	const widths: unknown = cell.attrs.colwidth;
	const width = Array.isArray(widths) ? widths[index] : undefined;
	return typeof width === 'number' && width > 0 ? width : null;
};

/** The width the column is drawn at now, stored or not. */
const drawnWidth = (
	view: EditorView,
	edge: ColumnEdge,
	table: ProseMirrorNode
): number => {
	const stored = storedWidth(table, edge.column);
	if (stored !== null) return stored;
	const map = TableMap.get(table);
	const offset = map.map[edge.column];
	const cell = offset === undefined ? null : table.nodeAt(offset);
	const dom =
		offset === undefined ? null : view.nodeDOM(edge.table + 1 + offset);
	const span =
		typeof cell?.attrs.colspan === 'number' ? cell.attrs.colspan : 1;
	return dom instanceof HTMLElement && dom.offsetWidth > 0
		? dom.offsetWidth / span
		: CELL_MIN_WIDTH;
};

/**
 * Stores `width` for one column, on every cell that covers it. A cell that
 * spans columns keeps its other widths; one it never had is written as 0,
 * which means "none", as Tiptap's table reads it.
 */
const writeColumnWidth = (
	tr: Transaction,
	edge: ColumnEdge,
	width: number | null
): Transaction => {
	const table = tableAt(tr.doc, edge.table);
	if (!table) return tr;
	const map = TableMap.get(table);
	const start = edge.table + 1;
	for (let row = 0; row < map.height; row += 1) {
		const index = row * map.width + edge.column;
		const offset = map.map[index];
		if (offset === undefined) continue;
		// A cell spanning rows is met again on the next one.
		if (row > 0 && map.map[index - map.width] === offset) continue;
		const cell = table.nodeAt(offset);
		if (!cell) continue;
		const span =
			typeof cell.attrs.colspan === 'number' ? cell.attrs.colspan : 1;
		const at = edge.column - map.colCount(offset);
		const current: unknown = cell.attrs.colwidth;
		const widths: number[] = Array.isArray(current)
			? current.map((value) => (typeof value === 'number' ? value : 0))
			: Array.from({ length: span }, () => 0);
		widths[at] = width ?? 0;
		const next = widths.some((value) => value > 0) ? widths : null;
		if (JSON.stringify(next) === JSON.stringify(current ?? null)) continue;
		tr.setNodeAttribute(start + offset, 'colwidth', next);
	}
	return tr;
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

/** The `<table>` and `<colgroup>` Tiptap's table view draws. */
const tableElements = (
	view: EditorView,
	pos: number
): { table: HTMLTableElement; colgroup: HTMLTableColElement } | null => {
	const dom = view.nodeDOM(pos);
	if (!(dom instanceof HTMLElement)) return null;
	const table =
		dom instanceof HTMLTableElement ? dom : dom.querySelector('table');
	const colgroup = table?.querySelector(':scope > colgroup');
	return table && colgroup instanceof HTMLTableColElement
		? { table, colgroup }
		: null;
};

/** One drag of a handle, from press to release. */
class ColumnDrag {
	private readonly startX: number;
	private readonly startWidth: number;
	private readonly direction: number;
	private readonly view: EditorView;
	private readonly edge: ColumnEdge;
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
		this.startX = event.clientX;
		this.startWidth = table
			? drawnWidth(view, edge, table)
			: CELL_MIN_WIDTH;
		this.width = this.startWidth;
		this.direction = getComputedStyle(handle).direction === 'rtl' ? -1 : 1;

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

	/** Draws a width without storing it. */
	private preview(width: number | undefined) {
		const table = tableAt(this.view.state.doc, this.edge.table);
		const elements = this.view.dom.isConnected
			? tableElements(this.view, this.edge.table)
			: null;
		if (!table || !elements) return;
		updateColumnsOnResize(
			table,
			elements.colgroup,
			elements.table,
			CELL_MIN_WIDTH,
			this.edge.column,
			width
		);
	}

	private move = (event: PointerEvent) => {
		const moved = (event.clientX - this.startX) * this.direction;
		this.width = Math.round(
			Math.max(this.startWidth + moved, MIN_COLUMN_WIDTH)
		);
		// Shown straight away, stored once on release: one undo step and one
		// `onChange` per drag, not one per pixel.
		this.preview(this.width);
	};

	private end = (event: PointerEvent) => {
		this.stop();
		const { state } = this.view;
		const tr = state.tr.setMeta(resizeKey, { dragging: false });
		if (event.type === 'pointerup' && this.width !== this.startWidth) {
			writeColumnWidth(tr, this.edge, this.width);
		} else {
			this.preview(undefined);
		}
		this.view.dispatch(tr);
	};

	/** Escape puts the column back as it was. */
	private cancel = (event: KeyboardEvent) => {
		if (event.key !== 'Escape') return;
		event.preventDefault();
		event.stopPropagation();
		this.stop();
		this.preview(undefined);
		this.view.dispatch(
			this.view.state.tr.setMeta(resizeKey, { dragging: false })
		);
	};
}

/**
 * Column resizing for tables, from `@blockleaf/editor/table`. The width is
 * stored in each cell's `colwidth`, in pixels, the field the schema has
 * always had for it.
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
		return {
			setColumnWidth:
				(width) =>
				({ state, tr, dispatch }) => {
					const edge = caretEdge(state);
					if (!edge) return false;
					if (width !== null && !Number.isFinite(width)) return false;
					if (dispatch) {
						writeColumnWidth(
							tr,
							edge,
							width === null
								? null
								: Math.round(Math.max(width, MIN_COLUMN_WIDTH))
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
			const current = drawnWidth(view, edge, table);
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

/**
 * Adds column resizing to an extension list, replacing any already there.
 *
 * ```ts
 * const extensions = withTableResize(presets.standard());
 * ```
 */
export const withTableResize = (extensions: Extensions): Extensions => [
	...extensions.filter(
		(extension) => extension.name !== TABLE_RESIZE_EXTENSION_NAME
	),
	TableResize
];
