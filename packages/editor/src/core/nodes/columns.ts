import { type Extensions, mergeAttributes, Node } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import {
	type Node as ProseMirrorNode,
	type NodeType,
	type ResolvedPos,
	type Schema
} from '@tiptap/pm/model';
import {
	type EditorState,
	NodeSelection,
	Plugin,
	PluginKey,
	TextSelection,
	type Transaction
} from '@tiptap/pm/state';
import { type EditorView } from '@tiptap/pm/view';

import { COLUMN_NODE, COLUMNS_NODE } from '../constants.js';
import { elementDirection } from '../direction.js';
import { defaultLabels, type ResolvedLabels } from '../labels.js';

export interface ColumnsOptions {
	HTMLAttributes: Record<string, unknown>;
	labels: ResolvedLabels;
}

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		columns: {
			/** Inserts a row of empty columns, two to six, and puts the caret in the first. */
			insertColumns: (count?: number) => ReturnType;
			/** Sets every column in the row around the caret back to an equal width. */
			resetColumnWidths: () => ReturnType;
			/**
			 * Removes the column holding the caret. A row left with one column
			 * turns back into that column's blocks.
			 */
			removeColumn: () => ReturnType;
			/** Adds an empty column before the one holding the caret, up to six. */
			insertColumnBefore: () => ReturnType;
			/** Adds an empty column after the one holding the caret, up to six. */
			insertColumnAfter: () => ReturnType;
			/**
			 * Swaps the column holding the caret with the one before it. Both
			 * keep their widths, and the caret moves with its column.
			 */
			moveColumnBefore: () => ReturnType;
			/**
			 * Swaps the column holding the caret with the one after it. Both
			 * keep their widths, and the caret moves with its column.
			 */
			moveColumnAfter: () => ReturnType;
		};
	}
}

/** The most columns one row holds. */
export const MAX_COLUMNS = 6;

/** The narrowest a column can be dragged, in per cent of the row. */
const MIN_WIDTH = 10;

const COLUMNS_CLASS = 'blockleaf-columns';
const COLUMN_CLASS = 'blockleaf-column';

const isColumns = (node: ProseMirrorNode | null | undefined) =>
	node?.type.name === COLUMNS_NODE;

/** A stored width: a share between 0 and 100, or `null`. */
const widthOf = (node: ProseMirrorNode): number | null => {
	const width: unknown = node.attrs.width;
	return typeof width === 'number' && width > 0 && width <= 100
		? width
		: null;
};

const round = (value: number) => Math.round(value * 10) / 10;

/* -------------------------------------------------------------------------- */
/* Keeping rows valid                                                         */
/* -------------------------------------------------------------------------- */

/**
 * After any change: a row with one column becomes that column's blocks, a
 * row inside a column is lifted out into its blocks, and a row where only
 * some columns have a width goes back to equal widths, since a width only
 * means something next to the others.
 *
 * A drag, a cut or a paste can each leave one of these behind, and fixing
 * the result is simpler than guarding every way in.
 */
const normalise = (state: EditorState): Transaction | null => {
	const fixes: Array<(tr: Transaction) => void> = [];

	state.doc.descendants((node, pos, parent) => {
		if (!isColumns(node)) return true;

		if (parent?.type.name === COLUMN_NODE || node.childCount < 2) {
			// Every block of every column, in order, where the row was.
			const blocks: ProseMirrorNode[] = [];
			node.forEach((column) =>
				column.forEach((block) => blocks.push(block))
			);
			fixes.push((tr) =>
				tr.replaceWith(
					tr.mapping.map(pos),
					tr.mapping.map(pos + node.nodeSize),
					blocks
				)
			);
			return false;
		}

		const widths: Array<number | null> = [];
		node.forEach((column) => widths.push(widthOf(column)));
		if (widths.some((width) => width === null) && widths.some(Boolean)) {
			fixes.push((tr) => {
				let at = tr.mapping.map(pos) + 1;
				node.forEach((column) => {
					tr.setNodeAttribute(at, 'width', null);
					at += column.nodeSize;
				});
			});
		}
		return true;
	});

	if (!fixes.length) return null;
	const tr = state.tr;
	for (const fix of fixes) fix(tr);
	return tr;
};

/* -------------------------------------------------------------------------- */
/* Commands                                                                   */
/* -------------------------------------------------------------------------- */

/** The column around a position, and the row around that. */
const columnAround = ($pos: ResolvedPos) => {
	for (let depth = $pos.depth; depth > 1; depth -= 1) {
		if ($pos.node(depth).type.name === COLUMN_NODE) {
			return {
				column: $pos.node(depth),
				columnPos: $pos.before(depth),
				row: $pos.node(depth - 1),
				rowPos: $pos.before(depth - 1)
			};
		}
	}
	return null;
};

/** Sets every column of the row at `rowPos` to `widths`, or all to `null`. */
const setWidths = (
	tr: Transaction,
	rowPos: number,
	widths: ReadonlyArray<number | null> | null
) => {
	const row = tr.doc.nodeAt(rowPos);
	if (!isColumns(row)) return;
	let at = rowPos + 1;
	row?.forEach((column, _offset, index) => {
		tr.setNodeAttribute(at, 'width', widths?.[index] ?? null);
		at += column.nodeSize;
	});
};

const emptyColumn = (schema: Schema, content?: ProseMirrorNode) => {
	const column = schema.nodes[COLUMN_NODE];
	const paragraph = schema.nodes.paragraph;
	if (!column || !paragraph) return null;
	return column.create(null, content ?? paragraph.create());
};

/** The position before the column at `index` in the row at `rowPos`. */
const columnStart = (row: ProseMirrorNode, rowPos: number, index: number) => {
	let at = rowPos + 1;
	for (let each = 0; each < index; each += 1) at += row.child(each).nodeSize;
	return at;
};

/**
 * Puts an empty column at `index` in the row at `rowPos`, sets the row back
 * to equal widths and the caret in the new column. False on a full row.
 */
const addColumnAt = (
	tr: Transaction,
	rowPos: number,
	index: number
): boolean => {
	const row = tr.doc.nodeAt(rowPos);
	const added = emptyColumn(tr.doc.type.schema);
	if (!row || !isColumns(row) || !added) return false;
	if (row.childCount >= MAX_COLUMNS) return false;
	const at = columnStart(row, rowPos, Math.min(index, row.childCount));
	tr.insert(at, added);
	setWidths(tr, rowPos, null);
	tr.setSelection(TextSelection.create(tr.doc, at + 2));
	return true;
};

/**
 * Removes the column at `index` in the row at `rowPos`, with what it holds,
 * and puts the caret at the end of the column before it.
 */
const removeColumnAt = (tr: Transaction, rowPos: number, index: number) => {
	const row = tr.doc.nodeAt(rowPos);
	if (!row || !isColumns(row) || index >= row.childCount) return;
	const at = columnStart(row, rowPos, index);
	tr.delete(at, at + row.child(index).nodeSize);
	// A row left with one column is unwrapped by `normalise`.
	if (row.childCount > 2) setWidths(tr, rowPos, null);
	const $at = tr.doc.resolve(Math.min(at, tr.doc.content.size));
	tr.setSelection(TextSelection.near($at, -1));
};

/** `insertColumnBefore` and `insertColumnAfter`: `offset` is 0 or 1. */
const addColumnBeside = (
	state: EditorState,
	tr: Transaction,
	dispatch: unknown,
	offset: 0 | 1
): boolean => {
	const found = columnAround(state.selection.$from);
	if (!found || found.row.childCount >= MAX_COLUMNS) return false;
	if (!dispatch) return true;
	const index = state.doc.resolve(found.columnPos).index() + offset;
	return addColumnAt(tr, found.rowPos, index);
};

/**
 * Swaps the column at `index` in the row at `rowPos` with its neighbour,
 * the one before for `offset` -1 and after for 1. Each keeps its width.
 * False at the end of the row.
 */
const moveColumnAt = (
	tr: Transaction,
	rowPos: number,
	index: number,
	offset: -1 | 1
): boolean => {
	const row = tr.doc.nodeAt(rowPos);
	const other = index + offset;
	if (!row || !isColumns(row) || index >= row.childCount) return false;
	if (other < 0 || other >= row.childCount) return false;

	const first = Math.min(index, other);
	const left = row.child(first);
	const right = row.child(first + 1);
	const from = columnStart(row, rowPos, first);
	const middle = from + left.nodeSize;
	// Lift the column the selection is not in and put it down on the other
	// side, so the selection is mapped along with its own column rather
	// than lost in a replaced range.
	const { head } = tr.selection;
	if (head > from && head < middle) {
		tr.delete(middle, middle + right.nodeSize);
		tr.insert(from, right);
	} else {
		tr.delete(from, middle);
		tr.insert(from + right.nodeSize, left);
	}
	closeHistory(tr);
	return true;
};

/** `moveColumnBefore` and `moveColumnAfter`. */
const moveColumnBeside = (
	state: EditorState,
	tr: Transaction,
	dispatch: unknown,
	offset: -1 | 1
): boolean => {
	const found = columnAround(state.selection.$from);
	if (!found) return false;
	const index = state.doc.resolve(found.columnPos).index();
	const other = index + offset;
	if (other < 0 || other >= found.row.childCount) return false;
	if (!dispatch) return true;
	return moveColumnAt(tr, found.rowPos, index, offset);
};

const PINNED_CLASS = 'blockleaf-column--pinned';

/** Margin above a row that still covers its floating action bar, in px. */
const BAR_REACH = 48;

/**
 * Keeps the hover bar on a column that has just moved, until the pointer
 * reaches it, moves away from the row, or presses elsewhere. The pointer
 * sits above the neighbour that took its place, where that column's bar
 * has the same button in the same spot: a second click would swap the two
 * straight back, and removing the old bar fires a synthetic `pointerleave`
 * before the pointer has moved.
 */
const pinActions = (column: HTMLElement) => {
	const rowElement = column.parentElement;
	if (!rowElement) return;
	for (const each of rowElement.querySelectorAll(`.${PINNED_CLASS}`)) {
		each.classList.remove(PINNED_CLASS);
	}
	column.classList.add(PINNED_CLASS);

	const unpin = () => {
		column.classList.remove(PINNED_CLASS);
		column.removeEventListener('pointerenter', unpin);
		document.removeEventListener('pointermove', onMove);
		document.removeEventListener('pointerdown', onDown, true);
	};

	const onMove = (event: PointerEvent) => {
		if (!column.isConnected || !rowElement.isConnected) {
			unpin();
			return;
		}
		const rect = rowElement.getBoundingClientRect();
		if (
			event.clientX < rect.left - 8 ||
			event.clientX > rect.right + 8 ||
			event.clientY < rect.top - BAR_REACH ||
			event.clientY > rect.bottom + 8
		) {
			unpin();
		}
	};

	const onDown = (event: PointerEvent) => {
		if (
			!column.isConnected ||
			!(event.target instanceof globalThis.Node) ||
			!column.contains(event.target)
		) {
			unpin();
		}
	};

	column.addEventListener('pointerenter', unpin);
	document.addEventListener('pointermove', onMove, { passive: true });
	document.addEventListener('pointerdown', onDown, true);
};

/* -------------------------------------------------------------------------- */
/* Dropping a block beside another                                            */
/* -------------------------------------------------------------------------- */

/** How close to a block's side edge a drop makes columns, in px. */
const EDGE = 64;

interface DropTarget {
	/** The top-level block dropped beside. */
	pos: number;
	/** Where the new column goes: before is on the right in RTL. */
	side: 'before' | 'after';
	/** The edge of the block the pointer is near, for the drop line. */
	edge: 'left' | 'right';
}

/** The top-level block under the pointer, and which edge it is near. */
const dropTargetAt = (
	view: EditorView,
	event: DragEvent
): { target: DropTarget; rect: DOMRect } | null => {
	const dragging = view.dragging;
	if (!dragging?.move || typeof document.elementsFromPoint !== 'function') {
		return null;
	}
	// One block from the drag handle, and never a row of columns: a row
	// beside a row would be columns inside a column.
	const dragged = dragging.slice.content;
	if (dragged.childCount !== 1 || isColumns(dragged.firstChild)) return null;

	const block = document
		.elementsFromPoint(event.clientX, event.clientY)
		.find((element) => element.parentElement === view.dom);
	if (!(block instanceof HTMLElement)) return null;

	const rect = block.getBoundingClientRect();
	const edge = Math.min(EDGE, rect.width / 5);
	const near =
		event.clientX < rect.left + edge
			? 'left'
			: event.clientX > rect.right - edge
				? 'right'
				: null;
	if (!near) return null;
	const rtl = elementDirection(view.dom) === 'rtl';
	const side = (near === 'left') !== rtl ? 'before' : 'after';

	const inside = view.posAtDOM(block, 0);
	if (inside < 0) return null;
	const $inside = view.state.doc.resolve(inside);
	if ($inside.depth === 0) return null;
	const pos = $inside.before(1);

	const node = view.state.doc.nodeAt(pos);
	const { selection } = view.state;
	// Not beside itself, and not onto a full row.
	if (selection instanceof NodeSelection && selection.from === pos) {
		return null;
	}
	if (isColumns(node) && (node?.childCount ?? 0) >= MAX_COLUMNS) return null;

	return { target: { pos, side, edge: near }, rect };
};

/**
 * Moves the dragged block beside the target: a new row of two, or a new
 * column in the target's row.
 */
const dropBeside = (view: EditorView, target: DropTarget): boolean => {
	const { state } = view;
	const columnsType: NodeType | undefined = state.schema.nodes[COLUMNS_NODE];
	const dragged = view.dragging?.slice.content.firstChild;
	if (!columnsType || !dragged) return false;

	const tr = state.tr;
	if (state.selection instanceof NodeSelection) tr.deleteSelection();

	const pos = tr.mapping.map(target.pos);
	const node = tr.doc.nodeAt(pos);
	const added = emptyColumn(state.schema, dragged);
	if (!node || !added) return false;

	if (isColumns(node)) {
		tr.insert(
			target.side === 'before' ? pos + 1 : pos + node.nodeSize - 1,
			added
		);
		setWidths(tr, pos, null);
	} else {
		const other = emptyColumn(state.schema, node);
		if (!other) return false;
		tr.replaceWith(
			pos,
			pos + node.nodeSize,
			columnsType.create(
				null,
				target.side === 'before' ? [added, other] : [other, added]
			)
		);
	}

	view.dispatch(tr.scrollIntoView());
	return true;
};

/**
 * Shows where a drop on a block's edge will put the block, as a line down
 * that edge, and makes the drop. Anywhere else, the editor's own drop
 * applies.
 */
const createDropPlugin = () => {
	let target: DropTarget | null = null;
	let line: HTMLElement | null = null;

	const hide = () => {
		target = null;
		line?.remove();
	};

	return new Plugin({
		key: new PluginKey('blockleafColumnsDrop'),
		props: {
			handleDOMEvents: {
				dragover: (view, event) => {
					const found = dropTargetAt(view, event);
					if (!found) {
						hide();
						return false;
					}
					event.preventDefault();
					target = found.target;

					const container =
						view.dom.closest<HTMLElement>('.blockleaf-editor') ??
						view.dom.parentElement;
					if (!container) return true;
					line ??= document.createElement('div');
					line.className = 'blockleaf-columns-drop';
					const box = container.getBoundingClientRect();
					const x =
						found.target.edge === 'left'
							? found.rect.left - 6
							: found.rect.right + 4;
					line.style.left = `${x - box.left}px`;
					line.style.top = `${found.rect.top - box.top}px`;
					line.style.height = `${found.rect.height}px`;
					if (!line.isConnected) container.append(line);
					// The editor's own drop line would show a second place.
					return true;
				},
				dragleave: (view, event) => {
					const to = event.relatedTarget;
					if (
						!(to instanceof globalThis.Node) ||
						!view.dom.contains(to)
					) {
						hide();
					}
					return false;
				},
				dragend: () => {
					hide();
					return false;
				}
			},
			handleDrop: (view) => {
				const current = target;
				hide();
				return current ? dropBeside(view, current) : false;
			}
		}
	});
};

/* -------------------------------------------------------------------------- */
/* Nodes                                                                      */
/* -------------------------------------------------------------------------- */

const SVG = 'http://www.w3.org/2000/svg';

/** A 16px stroke icon from path data, for the column's buttons. */
const icon = (document_: Document, paths: readonly string[]) => {
	const svg = document_.createElementNS(SVG, 'svg');
	for (const [name, value] of [
		['viewBox', '0 0 24 24'],
		['width', '16'],
		['height', '16'],
		['fill', 'none'],
		['stroke', 'currentColor'],
		['stroke-width', '2'],
		['stroke-linecap', 'round'],
		['stroke-linejoin', 'round'],
		['aria-hidden', 'true']
	] as const) {
		svg.setAttribute(name, value);
	}
	for (const d of paths) {
		const path = document_.createElementNS(SVG, 'path');
		path.setAttribute('d', d);
		svg.append(path);
	}
	return svg;
};

/** A bar for the column, and a plus on the side the new one goes. */
const ADD_BEFORE_ICON = ['M15 4v16', 'M4 12h6', 'M7 9v6'];
const ADD_AFTER_ICON = ['M9 4v16', 'M14 12h6', 'M17 9v6'];
const MOVE_BEFORE_ICON = ['M19 12H5', 'M11 6l-6 6 6 6'];
const MOVE_AFTER_ICON = ['M5 12h14', 'M13 6l6 6-6 6'];
const REMOVE_ICON = [
	'M4 7h16',
	'M10 11v6',
	'M14 11v6',
	'M6 7l1 13h10l1-13',
	'M9 7V4h6v3'
];

/**
 * One column. Its divider, on the right edge of every column but the last,
 * drags to share the width with the next column, and a double click on it
 * sets the whole row back to equal widths.
 */
export const Column = /* @__PURE__ */ Node.create<ColumnsOptions>({
	name: COLUMN_NODE,
	content: 'block+',
	// Backspace at the start of a column does not join it to the one before.
	isolating: true,
	defining: true,
	draggable: false,

	addOptions() {
		return { HTMLAttributes: {}, labels: defaultLabels };
	},

	addAttributes() {
		return {
			width: {
				default: null,
				parseHTML: (element) => {
					const width = Number.parseFloat(
						element.getAttribute('data-width') ?? ''
					);
					return width > 0 && width <= 100 ? width : null;
				},
				renderHTML: (attributes) => {
					const width: unknown = attributes.width;
					return typeof width === 'number'
						? { 'data-width': width, style: `flex-grow: ${width}` }
						: {};
				}
			}
		};
	},

	parseHTML() {
		return [{ tag: `div[data-type="${COLUMN_NODE}"]` }];
	},

	renderHTML({ HTMLAttributes }) {
		return [
			'div',
			mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
				'data-type': COLUMN_NODE,
				class: COLUMN_CLASS
			}),
			0
		];
	},

	addNodeView() {
		const { labels } = this.options;
		return ({ node: initial, getPos, editor }) => {
			let node = initial;
			const document_ = globalThis.document;

			const dom = document_.createElement('div');
			dom.className = COLUMN_CLASS;
			dom.dataset.type = COLUMN_NODE;
			const content = document_.createElement('div');
			content.className = `${COLUMN_CLASS}__content`;

			// Pointer only, so out of the accessibility tree. The keyboard and
			// a screen reader edit the blocks, which is what matters; the
			// widths are presentation.
			const divider = document_.createElement('div');
			divider.className = `${COLUMN_CLASS}__resize`;
			divider.contentEditable = 'false';
			divider.title = labels.columns.resize;
			divider.setAttribute('aria-hidden', 'true');

			// Add a column on either side, move this one, or delete it. Shown
			// while the column is hovered; the keyboard has the same commands.
			const actions = document_.createElement('div');
			actions.className = `${COLUMN_CLASS}__actions`;
			actions.contentEditable = 'false';
			actions.setAttribute('role', 'toolbar');
			actions.setAttribute('aria-label', labels.columns.actions);

			const button = (
				label: string,
				paths: readonly string[],
				modifier: string,
				run: (tr: Transaction, rowPos: number, index: number) => void,
				// Where the column this button acts on ends up, if it moves.
				movesBy?: -1 | 1
			) => {
				const element = document_.createElement('button');
				element.type = 'button';
				element.className = `${COLUMN_CLASS}__action ${COLUMN_CLASS}__action--${modifier}`;
				element.title = label;
				element.setAttribute('aria-label', label);
				element.append(icon(document_, paths));
				// Keeps the editor's focus and selection where they are.
				element.addEventListener('mousedown', (event) =>
					event.preventDefault()
				);
				element.addEventListener('click', (event) => {
					event.preventDefault();
					const at = rowPos();
					if (!at || !editor.isEditable) return;
					const tr = editor.state.tr;
					run(tr, at.rowPos, at.index);
					if (!tr.docChanged) return;
					editor.view.dispatch(tr.scrollIntoView());
					editor.view.focus();
					if (movesBy) {
						const row = editor.state.doc.nodeAt(at.rowPos);
						const moved =
							row &&
							editor.view.nodeDOM(
								columnStart(row, at.rowPos, at.index + movesBy)
							);
						if (moved instanceof HTMLElement) pinActions(moved);
					}
				});
				actions.append(element);
			};
			button(
				labels.columns.addBefore,
				ADD_BEFORE_ICON,
				'before',
				(tr, at, index) => addColumnAt(tr, at, index)
			);
			button(
				labels.columns.addAfter,
				ADD_AFTER_ICON,
				'after',
				(tr, at, index) => addColumnAt(tr, at, index + 1)
			);
			button(
				labels.columns.moveBefore,
				MOVE_BEFORE_ICON,
				'move-before',
				(tr, at, index) => moveColumnAt(tr, at, index, -1),
				-1
			);
			button(
				labels.columns.moveAfter,
				MOVE_AFTER_ICON,
				'move-after',
				(tr, at, index) => moveColumnAt(tr, at, index, 1),
				1
			);
			button(
				labels.columns.remove,
				REMOVE_ICON,
				'remove',
				removeColumnAt
			);

			dom.append(content, divider, actions);

			const sync = () => {
				const width = widthOf(node);
				dom.style.flexGrow = width === null ? '' : String(width);
				const id: unknown = node.attrs.id;
				if (typeof id === 'string') dom.dataset.id = id;
				else delete dom.dataset.id;
			};
			sync();

			const rowPos = () => {
				const pos = getPos();
				if (typeof pos !== 'number') return null;
				const $pos = editor.state.doc.resolve(pos);
				return { rowPos: $pos.before(), index: $pos.index() };
			};

			divider.addEventListener('dblclick', (event) => {
				event.preventDefault();
				const at = rowPos();
				if (!at || !editor.isEditable) return;
				const tr = editor.state.tr;
				setWidths(tr, at.rowPos, null);
				editor.view.dispatch(tr);
			});

			divider.addEventListener('pointerdown', (event) => {
				const at = rowPos();
				const row = dom.parentElement;
				if (!at || !row || !editor.isEditable || event.button !== 0)
					return;
				event.preventDefault();

				const columns = Array.from(row.children).filter(
					(child): child is HTMLElement =>
						child instanceof HTMLElement &&
						child.classList.contains(COLUMN_CLASS)
				);
				const sizes = columns.map(
					(column) => column.getBoundingClientRect().width
				);
				const total = sizes.reduce((sum, size) => sum + size, 0);
				if (!total || at.index >= columns.length - 1) return;

				const start = sizes.map((size) => (size / total) * 100);
				const shares = [...start];
				const pair = start[at.index]! + start[at.index + 1]!;
				const startX = event.clientX;
				// The divider is on the column's end side, the left in RTL,
				// so dragging left widens it there.
				const sign = elementDirection(row) === 'rtl' ? -1 : 1;

				const move = (moveEvent: PointerEvent) => {
					const delta =
						((moveEvent.clientX - startX) / total) * 100 * sign;
					const left = Math.min(
						Math.max(start[at.index]! + delta, MIN_WIDTH),
						pair - MIN_WIDTH
					);
					shares[at.index] = left;
					shares[at.index + 1] = pair - left;
					columns.forEach((column, index) => {
						column.style.flexGrow = String(shares[index]);
					});
				};

				const finish = () => {
					divider.removeEventListener('pointermove', move);
					divider.removeEventListener('pointerup', finish);
					divider.removeEventListener('pointercancel', finish);
					dom.classList.remove(`${COLUMN_CLASS}--resizing`);
					const tr = editor.state.tr;
					setWidths(tr, at.rowPos, shares.map(round));
					editor.view.dispatch(tr);
				};

				divider.setPointerCapture?.(event.pointerId);
				dom.classList.add(`${COLUMN_CLASS}--resizing`);
				divider.addEventListener('pointermove', move);
				divider.addEventListener('pointerup', finish);
				divider.addEventListener('pointercancel', finish);
			});

			return {
				dom,
				contentDOM: content,
				update: (next) => {
					if (next.type !== node.type) return false;
					node = next;
					sync();
					return true;
				},
				stopEvent: (event) =>
					event.target instanceof globalThis.Node &&
					(divider.contains(event.target) ||
						actions.contains(event.target)),
				ignoreMutation: (mutation) =>
					mutation.type !== 'selection' &&
					!content.contains(mutation.target)
			};
		};
	}
});

/**
 * Syncs ProseMirror's selection from a collapsed DOM caret inside a column
 * when a key arrives before the browser's async `selectionchange` event.
 * Without this, `Backspace` in a freshly clicked empty column reads the old
 * selection, lets the browser run native Backspace, and pulls the column's
 * paragraph out into its neighbour.
 */
const syncColumnCaret = (view: EditorView) => {
	if (!(view.state.selection instanceof TextSelection)) return;
	const domSel = view.dom.ownerDocument.getSelection();
	if (!domSel?.isCollapsed || !domSel.focusNode) return;
	if (!view.dom.contains(domSel.focusNode)) return;
	const el =
		domSel.focusNode.nodeType === globalThis.Node.TEXT_NODE
			? domSel.focusNode.parentElement
			: domSel.focusNode;
	if (!(el instanceof HTMLElement) || !el.isContentEditable) return;

	let pos: number;
	try {
		pos = view.posAtDOM(domSel.focusNode, domSel.focusOffset, 1);
	} catch {
		return;
	}
	const $pos = view.state.doc.resolve(pos);
	if (!columnAround($pos)) return;
	const next = TextSelection.near($pos);
	if (!view.state.selection.eq(next)) {
		view.dispatch(
			view.state.tr.setSelection(next).setMeta('pointer', true)
		);
	}
};

/**
 * A row of two to six columns, side by side. Below 640px wide they stack,
 * in order.
 */
export const Columns = /* @__PURE__ */ Node.create<ColumnsOptions>({
	name: COLUMNS_NODE,
	// Above the editor's own drop handling, so a drop on a block's edge is
	// seen here first.
	priority: 1000,
	group: 'block',
	content: `${COLUMN_NODE}+`,
	isolating: true,
	defining: true,

	addOptions() {
		return { HTMLAttributes: {}, labels: defaultLabels };
	},

	parseHTML() {
		return [{ tag: `div[data-type="${COLUMNS_NODE}"]` }];
	},

	renderHTML({ HTMLAttributes }) {
		return [
			'div',
			mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
				'data-type': COLUMNS_NODE,
				class: COLUMNS_CLASS
			}),
			0
		];
	},

	addCommands() {
		return {
			insertColumns:
				(count = 2) =>
				({ state, tr, dispatch }) => {
					const type = state.schema.nodes[COLUMNS_NODE];
					const columns = Array.from(
						{ length: Math.min(Math.max(count, 2), MAX_COLUMNS) },
						() => emptyColumn(state.schema)
					);
					if (!type || columns.some((column) => !column))
						return false;
					// Not inside a column: a row there would be lifted straight out.
					if (columnAround(state.selection.$from)) return false;
					if (!dispatch) return true;

					const row = type.create(null, columns as ProseMirrorNode[]);
					const { $from } = state.selection;
					const parent = $from.parent;
					// An empty paragraph, such as the one a slash command
					// leaves, is replaced rather than kept above the row.
					const replace =
						$from.depth === 1 &&
						parent.type.name === 'paragraph' &&
						parent.content.size === 0;
					const from = replace
						? $from.before(1)
						: $from.depth
							? $from.after(1)
							: $from.pos;
					const to = replace ? $from.after(1) : from;
					tr.replaceWith(from, to, row);
					tr.setSelection(TextSelection.create(tr.doc, from + 3));
					return true;
				},
			resetColumnWidths:
				() =>
				({ state, tr, dispatch }) => {
					const found = columnAround(state.selection.$from);
					if (!found) return false;
					if (dispatch) setWidths(tr, found.rowPos, null);
					return true;
				},
			removeColumn:
				() =>
				({ state, tr, dispatch }) => {
					const found = columnAround(state.selection.$from);
					if (!found) return false;
					if (dispatch) {
						removeColumnAt(
							tr,
							found.rowPos,
							state.doc.resolve(found.columnPos).index()
						);
					}
					return true;
				},
			insertColumnBefore:
				() =>
				({ state, tr, dispatch }) =>
					addColumnBeside(state, tr, dispatch, 0),
			insertColumnAfter:
				() =>
				({ state, tr, dispatch }) =>
					addColumnBeside(state, tr, dispatch, 1),
			moveColumnBefore:
				() =>
				({ state, tr, dispatch }) =>
					moveColumnBeside(state, tr, dispatch, -1),
			moveColumnAfter:
				() =>
				({ state, tr, dispatch }) =>
					moveColumnBeside(state, tr, dispatch, 1)
		};
	},

	addKeyboardShortcuts() {
		return {
			// At the start of an empty column, Backspace removes the column.
			Backspace: () => {
				syncColumnCaret(this.editor.view);
				const { selection } = this.editor.state;
				const { $from } = selection;
				if (!selection.empty || $from.parentOffset > 0) return false;
				const found = columnAround($from);
				if (
					!found ||
					found.column.childCount !== 1 ||
					found.column.textContent !== '' ||
					!found.column.firstChild?.isTextblock
				) {
					return false;
				}
				return this.editor.commands.removeColumn();
			}
		};
	},

	addProseMirrorPlugins() {
		return [
			new Plugin({
				key: new PluginKey('blockleafColumns'),
				appendTransaction: (transactions, _old, state) =>
					transactions.some((tr) => tr.docChanged)
						? normalise(state)
						: null
			}),
			createDropPlugin()
		];
	}
});

/** The two column nodes, configured. */
export const createLayout = (
	options: Partial<ColumnsOptions> = {}
): Extensions => [Columns.configure(options), Column.configure(options)];

/**
 * Adds columns to an extension list, replacing any already there.
 *
 * ```ts
 * const extensions = withLayout(presets.standard());
 * ```
 */
export const withLayout = (
	extensions: Extensions,
	options: Partial<ColumnsOptions> = {}
): Extensions => [
	...extensions.filter(
		(extension) =>
			extension.name !== COLUMNS_NODE && extension.name !== COLUMN_NODE
	),
	...createLayout(options)
];
