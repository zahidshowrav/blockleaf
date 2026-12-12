import { Plugin, PluginKey, type PluginView } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

import { measureEdges, type TableEdges } from './edges.js';

export const TABLE_CONTROLS_PLUGIN_KEY = /* @__PURE__ */ new PluginKey(
	'blockleafTableControls'
);

export type TablePlacement = {
	/** Offsets within the editor container, in px. */
	columnLeft: number;
	columnWidth: number;
	rowTop: number;
	rowHeight: number;
	tableTop: number;
	tableLeft: number;
};

const CELL_TYPES = ['tableCell', 'tableHeader'];

/** The `<table>` element holding the selection. */
export const findTableDOM = (view: EditorView): HTMLElement | null => {
	const { $anchor } = view.state.selection;

	for (let depth = $anchor.depth; depth > 0; depth -= 1) {
		if ($anchor.node(depth).type.name === 'table') {
			const dom = view.nodeDOM($anchor.before(depth));
			if (!(dom instanceof HTMLElement)) return null;
			return dom.matches('table')
				? dom
				: (dom.querySelector('table') ?? dom);
		}
	}
	return null;
};

const findCellDOM = (view: EditorView): HTMLElement | null => {
	const { $anchor } = view.state.selection;

	// A cell selection's anchor sits just before its cell, in the row.
	const after = $anchor.nodeAfter;
	if (after && CELL_TYPES.includes(after.type.name)) {
		const dom = view.nodeDOM($anchor.pos);
		return dom instanceof HTMLElement ? dom : null;
	}

	for (let depth = $anchor.depth; depth > 0; depth -= 1) {
		if (CELL_TYPES.includes($anchor.node(depth).type.name)) {
			const dom = view.nodeDOM($anchor.before(depth));
			return dom instanceof HTMLElement ? dom : null;
		}
	}
	return null;
};

/**
 * Measures where the handles go, from the cell the cursor is in.
 *
 * Only the current row and column get a handle, rather than a strip of one
 * per row and per column. A strip means measuring every cell on every
 * selection change and re-measuring on every resize, and it covers the
 * table's own edges in a way that fights text selection. The cursor already
 * says which row and column the user means.
 */
/** The element the controls are positioned in. */
export const controlsContainer = (view: EditorView): HTMLElement =>
	(view.dom.closest('.blockleaf-editor') as HTMLElement | null) ??
	(view.dom.parentElement as HTMLElement);

export const measurePlacement = (
	view: EditorView,
	container: HTMLElement
): TablePlacement | null => {
	const table = findTableDOM(view);
	const cell = findCellDOM(view);
	if (!table || !cell) return null;
	if (typeof table.getBoundingClientRect !== 'function') return null;

	const tableRect = table.getBoundingClientRect();
	const cellRect = cell.getBoundingClientRect();
	const containerRect = container.getBoundingClientRect();

	return {
		columnLeft: cellRect.left - containerRect.left,
		columnWidth: cellRect.width,
		rowTop: cellRect.top - containerRect.top,
		rowHeight: cellRect.height,
		tableTop: tableRect.top - containerRect.top,
		tableLeft: tableRect.left - containerRect.left
	};
};

class TableControlsView implements PluginView {
	private view: EditorView;
	private element: HTMLElement;
	private onChange: (placement: TablePlacement | null) => void;
	private container: HTMLElement;
	private onEdges: (edges: TableEdges | null) => void;
	private locked = false;
	private visible = false;
	/** The table under the mouse, if any. */
	private hoverTable: HTMLElement | null = null;
	private edgesShown = false;
	/**
	 * Watches the tables the controls are drawn for. A column resize
	 * redraws the table wider or narrower without a transaction until the
	 * drag ends, and so does anything else that reflows it; the handles and
	 * strips follow it here.
	 */
	private resizeObserver: ResizeObserver | null =
		typeof ResizeObserver === 'undefined'
			? null
			: new ResizeObserver(() => this.scheduleSync());
	private observed = new Set<Element>();
	private frame = 0;

	constructor(
		view: EditorView,
		element: HTMLElement,
		onChange: (placement: TablePlacement | null) => void,
		onEdges: (edges: TableEdges | null) => void
	) {
		this.view = view;
		this.element = element;
		this.onChange = onChange;
		this.onEdges = onEdges;
		this.container = controlsContainer(view);

		this.container.appendChild(this.element);
		this.container.addEventListener('pointermove', this.onPointerMove);
		this.container.addEventListener('pointerleave', this.onPointerLeave);
		this.sync();
	}

	/**
	 * Follows the mouse from table to table. A touch screen has no hover,
	 * so there the strips follow the caret instead.
	 */
	private onPointerMove = (event: PointerEvent) => {
		if (event.pointerType !== 'mouse') return;
		const target = event.target;
		if (!(target instanceof Element)) return;
		// Over the strips themselves: the table they belong to stays.
		if (this.element.contains(target)) return;
		const table = this.view.dom.contains(target)
			? target.closest('table')
			: null;
		if (table === this.hoverTable) return;
		this.hoverTable = table;
		this.syncEdges();
	};

	private onPointerLeave = () => {
		if (!this.hoverTable) return;
		this.hoverTable = null;
		this.syncEdges();
	};

	private syncEdges() {
		if (this.locked) return;
		let edges: TableEdges | null = null;
		if (this.view.editable) {
			if (this.hoverTable) {
				edges = measureEdges(
					this.view,
					this.container,
					this.hoverTable,
					true
				);
			}
			const caretTable = edges ? null : findTableDOM(this.view);
			if (caretTable) {
				edges = measureEdges(
					this.view,
					this.container,
					caretTable,
					false
				);
			}
		}
		this.observeTables();
		if (!edges && !this.edgesShown) return;
		this.edgesShown = edges !== null;
		this.onEdges(edges);
	}

	/** Watches the hovered table and the caret's, and nothing else. */
	private observeTables() {
		const observer = this.resizeObserver;
		if (!observer) return;
		const next = new Set<Element>();
		if (this.hoverTable) next.add(this.hoverTable);
		const caretTable = findTableDOM(this.view);
		if (caretTable) next.add(caretTable);
		for (const table of this.observed) {
			if (!next.has(table)) observer.unobserve(table);
		}
		for (const table of next) {
			if (!this.observed.has(table)) observer.observe(table);
		}
		this.observed = next;
	}

	/** One re-measure per frame, however many resizes it saw. */
	private scheduleSync() {
		if (this.frame) return;
		this.frame = requestAnimationFrame(() => {
			this.frame = 0;
			this.sync();
		});
	}

	setLocked = (locked: boolean) => {
		this.locked = locked;
		if (!locked) this.sync();
	};

	private sync() {
		if (this.locked) return;
		this.syncEdges();

		const placement = this.view.editable
			? measurePlacement(this.view, this.container)
			: null;

		if (!placement) {
			if (this.visible) {
				this.visible = false;
				this.onChange(null);
			}
			return;
		}

		this.visible = true;
		this.onChange(placement);
	}

	update(view: EditorView) {
		this.view = view;
		this.sync();
	}

	destroy() {
		this.resizeObserver?.disconnect();
		cancelAnimationFrame(this.frame);
		this.container.removeEventListener('pointermove', this.onPointerMove);
		this.container.removeEventListener('pointerleave', this.onPointerLeave);
		this.element.remove();
	}
}

export const createTableControlsPlugin = ({
	element,
	onChange,
	onEdges,
	onReady
}: {
	element: HTMLElement;
	onChange: (placement: TablePlacement | null) => void;
	onEdges: (edges: TableEdges | null) => void;
	onReady: (setLocked: (locked: boolean) => void) => void;
}) =>
	new Plugin({
		key: TABLE_CONTROLS_PLUGIN_KEY,
		view(view) {
			const controls = new TableControlsView(
				view,
				element,
				onChange,
				onEdges
			);
			onReady(controls.setLocked);
			return controls;
		}
	});
