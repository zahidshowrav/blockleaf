import type { Editor } from '@tiptap/core';
import { useCallback, useEffect, useRef, useState } from 'react';

import { dropIndex, dropLine, type DropLine } from './drag.js';
import type { TableEdges } from './edges.js';
import {
	controlsContainer,
	findTableDOM,
	type TablePlacement
} from './plugin.js';
import { announceTableMenu, restoreCaret, selectAxis } from './select.js';
import { TableEdgeStrips } from './table-edges.js';
import { TableMenu } from './table-menu.js';
import type { TableAction, TableAxis } from './types.js';
import { defaultLabels, type ResolvedLabels } from '../../core/labels.js';
import { tableCaret } from '../../core/table-commands.js';
import { GripIcon } from '../drag-handle/icons.js';

export type TableControlsComponentProps = {
	editor: Editor;
	actions: TableAction[];
	labels?: ResolvedLabels;
	/** `null` when the selection is not inside a table. */
	placement: TablePlacement | null;
	/** The add-row and add-column strips' table, or `null` for none. */
	edges?: TableEdges | null;
	/** Told when a menu opens, so the handles stop tracking the selection. */
	onLockChange?: (locked: boolean) => void;
	/** Called as a row or column menu opens and closes. */
	onMenuChange?: (open: boolean) => void;
	/**
	 * Incremented by the extension's `Mod+Alt+R` / `Mod+Alt+C` shortcuts.
	 * A counter rather than a boolean so a second press reopens a dismissed
	 * menu.
	 */
	openRequest?: number;
	/** Which menu that request opens. */
	openAxis?: TableAxis;
};

const HANDLE_THICKNESS = 14;

/** How far a handle has to travel before a press becomes a drag, in px. */
const DRAG_THRESHOLD = 4;

/** A press on a row or column handle that may turn into a drag. */
type HandleDrag = {
	axis: TableAxis;
	pointerId: number;
	startX: number;
	startY: number;
	/** The row or column index being moved. */
	from: number;
	moved: boolean;
	line: DropLine | null;
};

export const TableControls = ({
	editor,
	actions,
	labels = defaultLabels,
	placement,
	edges = null,
	onLockChange,
	onMenuChange,
	openRequest = 0,
	openAxis: requestedAxis = 'row'
}: TableControlsComponentProps) => {
	const [openAxis, setOpenAxis] = useState<TableAxis | null>(null);
	const [seenRequest, setSeenRequest] = useState(openRequest);

	// Adjusting state from a changed prop during render, so the menu is in
	// the first paint after the shortcut rather than the second — the second
	// loses the focus the shortcut asked for.
	if (openRequest !== seenRequest) {
		setSeenRequest(openRequest);
		setOpenAxis(requestedAxis);
	}

	const rootRef = useRef<HTMLDivElement>(null);
	const dragRef = useRef<HandleDrag | null>(null);
	// A drag ends with a click on the handle; that click must not open the
	// menu.
	const suppressClickRef = useRef(false);
	const [dropTarget, setDropTarget] = useState<{
		axis: TableAxis;
		line: DropLine;
	} | null>(null);

	const close = useCallback(
		(refocus = true) => {
			setOpenAxis(null);
			// The row or column was selected only for the menu. Its colour
			// and alignment are in the menu itself, so the caret goes back
			// rather than leaving a selection the cell toolbar would pop up
			// over.
			restoreCaret(editor);
			onLockChange?.(false);
			onMenuChange?.(false);
			// Opened from the document, so focus returns there rather than to
			// a handle that may be about to move.
			if (refocus) editor.commands.focus();
			// Tells the cell toolbar to look again, for when the selection
			// was changed while the menu was open.
			announceTableMenu(editor, false);
		},
		[onLockChange, onMenuChange, editor]
	);

	const open = useCallback(
		(axis: TableAxis) => {
			// Locked before the selection changes, so the handles stay put.
			onMenuChange?.(true);
			onLockChange?.(true);
			selectAxis(editor, axis);
			setOpenAxis(axis);
		},
		[onLockChange, onMenuChange, editor]
	);

	const endDrag = useCallback(() => {
		const drag = dragRef.current;
		dragRef.current = null;
		setDropTarget(null);
		if (drag?.moved) onLockChange?.(false);
	}, [onLockChange]);

	const onHandlePointerDown = (
		event: React.PointerEvent<HTMLButtonElement>
	) => {
		const axis: TableAxis =
			event.currentTarget.dataset.axis === 'column' ? 'column' : 'row';
		if (event.button !== 0 || openAxis) return;
		const caret = tableCaret(editor.state);
		if (!caret) return;
		dragRef.current = {
			axis,
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			from: axis === 'row' ? caret.row : caret.column,
			moved: false,
			line: null
		};
		event.currentTarget.setPointerCapture?.(event.pointerId);
	};

	const onHandlePointerMove = (
		event: React.PointerEvent<HTMLButtonElement>
	) => {
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		if (!drag.moved) {
			const distance = Math.hypot(
				event.clientX - drag.startX,
				event.clientY - drag.startY
			);
			if (distance < DRAG_THRESHOLD) return;
			drag.moved = true;
			onLockChange?.(true);
		}
		const table = findTableDOM(editor.view);
		if (!table) return;
		const line = dropLine(
			table,
			controlsContainer(editor.view),
			drag.axis,
			event.clientX,
			event.clientY
		);
		drag.line = line;
		setDropTarget(line ? { axis: drag.axis, line } : null);
	};

	const onHandlePointerUp = (
		event: React.PointerEvent<HTMLButtonElement>
	) => {
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		if (drag.moved) {
			suppressClickRef.current = true;
			const line = drag.line;
			endDrag();
			if (!line) return;
			const to = dropIndex(drag.from, line.boundary);
			if (to === drag.from) return;
			const chain = editor.chain().focus();
			if (drag.axis === 'row') chain.moveRowTo(to).run();
			else chain.moveColumnTo(to).run();
			return;
		}
		endDrag();
	};

	const onHandleClick = (axis: TableAxis) => {
		if (suppressClickRef.current) {
			suppressClickRef.current = false;
			return;
		}
		if (openAxis === axis) close();
		else open(axis);
	};

	// Escape during a drag puts everything back where it was.
	useEffect(() => {
		if (!dropTarget) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== 'Escape') return;
			event.preventDefault();
			suppressClickRef.current = true;
			endDrag();
		};
		document.addEventListener('keydown', onKeyDown, true);
		return () => document.removeEventListener('keydown', onKeyDown, true);
	}, [dropTarget, endDrag]);

	// A press anywhere outside the menu and its handles closes it. Focus is
	// left where the press put it, which may be outside the editor.
	// Capturing, so it runs before the press moves the selection.
	useEffect(() => {
		if (!openAxis) return;
		const onPointerDown = (event: PointerEvent) => {
			const target = event.target as Node | null;
			if (target && rootRef.current?.contains(target)) return;
			close(false);
		};
		document.addEventListener('pointerdown', onPointerDown, true);
		return () =>
			document.removeEventListener('pointerdown', onPointerDown, true);
	}, [openAxis, close]);

	if (!placement && !edges) {
		return null;
	}

	return (
		<div
			ref={rootRef}
			className="blockleaf-table-controls"
		>
			{placement && (
				<>
					<button
						type="button"
						className="blockleaf-table-controls__handle"
						data-axis="column"
						aria-label={labels.table.columnActions}
						aria-haspopup="menu"
						aria-expanded={openAxis === 'column'}
						title={labels.table.columnActions}
						style={{
							left: `${placement.columnLeft}px`,
							top: `${placement.tableTop - HANDLE_THICKNESS - 2}px`,
							width: `${placement.columnWidth}px`,
							height: `${HANDLE_THICKNESS}px`
						}}
						onClick={() => onHandleClick('column')}
						onPointerDown={onHandlePointerDown}
						onPointerMove={onHandlePointerMove}
						onPointerUp={onHandlePointerUp}
						onPointerCancel={endDrag}
					>
						<GripIcon
							aria-hidden="true"
							width="10"
							height="10"
						/>
					</button>

					<button
						type="button"
						className="blockleaf-table-controls__handle"
						data-axis="row"
						aria-label={labels.table.rowActions}
						aria-haspopup="menu"
						aria-expanded={openAxis === 'row'}
						title={labels.table.rowActions}
						style={{
							top: `${placement.rowTop}px`,
							left: `${placement.tableLeft - HANDLE_THICKNESS - 2}px`,
							height: `${placement.rowHeight}px`,
							width: `${HANDLE_THICKNESS}px`
						}}
						onClick={() => onHandleClick('row')}
						onPointerDown={onHandlePointerDown}
						onPointerMove={onHandlePointerMove}
						onPointerUp={onHandlePointerUp}
						onPointerCancel={endDrag}
					>
						<GripIcon
							aria-hidden="true"
							width="10"
							height="10"
						/>
					</button>
				</>
			)}

			{edges && (
				<TableEdgeStrips
					editor={editor}
					edges={edges}
					labels={labels}
				/>
			)}

			{dropTarget && (
				<div
					className="blockleaf-table-controls__drop"
					data-axis={dropTarget.axis}
					aria-hidden="true"
					style={
						dropTarget.axis === 'row'
							? {
									left: `${dropTarget.line.left}px`,
									top: `${dropTarget.line.top}px`,
									width: `${dropTarget.line.length}px`
								}
							: {
									left: `${dropTarget.line.left}px`,
									top: `${dropTarget.line.top}px`,
									height: `${dropTarget.line.length}px`
								}
					}
				/>
			)}

			{openAxis && placement && (
				<div
					className="blockleaf-table-controls__menu-anchor"
					style={
						openAxis === 'column'
							? {
									left: `${placement.columnLeft}px`,
									top: `${placement.tableTop}px`
								}
							: {
									left: `${placement.tableLeft}px`,
									top: `${placement.rowTop}px`
								}
					}
				>
					<TableMenu
						editor={editor}
						actions={actions}
						labels={labels}
						axis={openAxis}
						onClose={() => close()}
						// A row or column action acts from the caret the
						// selection was made from; merge and split act on
						// the selection itself.
						onBeforeRun={(action) => {
							if (action.axis !== 'both') restoreCaret(editor);
						}}
					/>
				</div>
			)}
		</div>
	);
};
