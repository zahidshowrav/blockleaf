import type { EditorView } from '@tiptap/pm/view';

/**
 * Where the add-row and add-column strips go, for one table: along its
 * bottom and down its end side.
 */
export type TableEdges = {
	/** Where the table node starts. */
	pos: number;
	/** The visible part of the table, in px within the controls' container. */
	top: number;
	left: number;
	width: number;
	height: number;
	/** The end side is on the left. */
	rtl: boolean;
	/** True when the mouse is over the table, so the strips show. */
	hovered: boolean;
};

/** The start of the table node drawn as `table`, or null. */
export const tablePosOf = (
	view: EditorView,
	table: HTMLElement
): number | null => {
	let inside: number;
	try {
		inside = view.posAtDOM(table, 0);
	} catch {
		return null;
	}
	const $pos = view.state.doc.resolve(inside);
	for (let depth = $pos.depth; depth > 0; depth -= 1) {
		if ($pos.node(depth).type.spec.tableRole === 'table') {
			return $pos.before(depth);
		}
	}
	const after = $pos.nodeAfter;
	return after?.type.spec.tableRole === 'table' ? inside : null;
};

/**
 * Measures the strips for `table`. A table wider than the page scrolls in
 * its wrapper, so the strips follow the part of it that can be seen.
 */
export const measureEdges = (
	view: EditorView,
	container: HTMLElement,
	table: HTMLElement,
	hovered: boolean
): TableEdges | null => {
	if (!table.isConnected) return null;
	const pos = tablePosOf(view, table);
	if (pos === null) return null;
	const rect = table.getBoundingClientRect();
	const frame = (table.parentElement ?? table).getBoundingClientRect();
	const origin = container.getBoundingClientRect();
	const left = Math.max(rect.left, frame.left);
	const right = Math.min(rect.right, frame.right);
	return {
		pos,
		top: rect.top - origin.top,
		left: left - origin.left,
		width: Math.max(0, right - left),
		height: rect.height,
		rtl: getComputedStyle(table).direction === 'rtl',
		hovered
	};
};
