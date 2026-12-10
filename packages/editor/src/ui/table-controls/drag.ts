import type { TableAxis } from './types.js';

/** Where a dragged row or column would land, and the line that shows it. */
export type DropLine = {
	/** The gap it lands in: 0 is before the first row or column. */
	boundary: number;
	/** The line, in px within the controls' container. */
	left: number;
	top: number;
	length: number;
};

const rowsOf = (table: HTMLElement): HTMLTableRowElement[] =>
	table instanceof HTMLTableElement ? Array.from(table.rows) : [];

/**
 * The gap between rows or columns nearest the pointer, measured from the
 * table as it is drawn. Columns are read from the first row, and in a
 * right-to-left table the first column is on the right.
 */
export const dropLine = (
	table: HTMLElement,
	container: HTMLElement,
	axis: TableAxis,
	x: number,
	y: number
): DropLine | null => {
	const rows = rowsOf(table);
	const cells = axis === 'row' ? rows : Array.from(rows[0]?.cells ?? []);
	if (cells.length === 0) return null;
	const rects = cells.map((cell) => cell.getBoundingClientRect());
	const tableRect = table.getBoundingClientRect();
	const origin = container.getBoundingClientRect();
	const last = rects.length - 1;

	if (axis === 'row') {
		const boundary = rects.filter((r) => r.top + r.height / 2 < y).length;
		const lineY =
			boundary <= last ? rects[boundary]!.top : rects[last]!.bottom;
		return {
			boundary,
			left: tableRect.left - origin.left,
			top: lineY - origin.top,
			length: tableRect.width
		};
	}

	const rtl = getComputedStyle(table).direction === 'rtl';
	const boundary = rects.filter((r) =>
		rtl ? r.left + r.width / 2 > x : r.left + r.width / 2 < x
	).length;
	let lineX: number;
	if (boundary <= last) {
		lineX = rtl ? rects[boundary]!.right : rects[boundary]!.left;
	} else {
		lineX = rtl ? rects[last]!.left : rects[last]!.right;
	}
	return {
		boundary,
		left: lineX - origin.left,
		top: tableRect.top - origin.top,
		length: tableRect.height
	};
};

/** The index a row or column dropped in gap `boundary` ends up at. */
export const dropIndex = (from: number, boundary: number): number =>
	boundary > from ? boundary - 1 : boundary;
