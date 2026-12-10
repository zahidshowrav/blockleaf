import { findParentNode, type Editor } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

import {
	ArrowLeftIcon,
	ArrowRightIcon,
	EqualWidthsIcon,
	HeaderIcon,
	InsertAboveIcon,
	InsertBelowIcon,
	InsertLeftIcon,
	InsertRightIcon,
	MergeIcon,
	SplitIcon
} from './icons.js';
import { canMoveColumn, canMoveRow, moveColumn, moveRow } from './move.js';
import type { TableAction } from './types.js';
import { defaultLabels, type TableLabels } from '../../core/labels.js';
import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from '../drag-handle/icons.js';
import { whenNodeExists } from '../schema-guard.js';

/** The table around the selection, if there is one. */
const tableAround = (editor: Editor): ProseMirrorNode | null =>
	findParentNode((node) => node.type.spec.tableRole === 'table')(
		editor.state.selection
	)?.node ?? null;

const isHeader = (cell: ProseMirrorNode | null | undefined) =>
	cell?.type.spec.tableRole === 'header_cell';

/** Whether every cell of the first row is a header cell. */
const hasHeaderRow = (editor: Editor): boolean => {
	const row = tableAround(editor)?.firstChild;
	if (!row || row.childCount === 0) return false;
	let all = true;
	row.forEach((cell) => {
		if (!isHeader(cell)) all = false;
	});
	return all;
};

/** Whether every row starts with a header cell. */
const hasHeaderColumn = (editor: Editor): boolean => {
	const table = tableAround(editor);
	if (!table || table.childCount === 0) return false;
	let all = true;
	table.forEach((row) => {
		if (!isHeader(row.firstChild)) all = false;
	});
	return all;
};

/**
 * Row and column operations, in the order the handle menus show them.
 *
 * Each `run` is one table command the editor already ships. `isAvailable` asks the same
 * command whether it can run, rather than re-deriving the answer — the
 * command already knows, and two implementations of "can you delete this
 * column" would eventually disagree.
 *
 * Whole-table operations — a caption, deleting the table — live in the
 * block menu instead: they act on the block, not on a row or column.
 */
export const createTableActions = (
	labels: TableLabels = defaultLabels.table
): TableAction[] => [
	{
		id: 'add-row-before',
		title: labels.actions['add-row-before'],
		axis: 'row',
		group: 'insert',
		icon: InsertAboveIcon,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().addRowBefore()
		),
		run: (editor) => editor.chain().focus().addRowBefore().run()
	},
	{
		id: 'add-row-after',
		title: labels.actions['add-row-after'],
		axis: 'row',
		group: 'insert',
		icon: InsertBelowIcon,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().addRowAfter()
		),
		run: (editor) => editor.chain().focus().addRowAfter().run()
	},
	{
		id: 'add-column-before',
		title: labels.actions['add-column-before'],
		axis: 'column',
		group: 'insert',
		icon: InsertLeftIcon,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().addColumnBefore()
		),
		run: (editor) => editor.chain().focus().addColumnBefore().run()
	},
	{
		id: 'add-column-after',
		title: labels.actions['add-column-after'],
		axis: 'column',
		group: 'insert',
		icon: InsertRightIcon,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().addColumnAfter()
		),
		run: (editor) => editor.chain().focus().addColumnAfter().run()
	},
	{
		id: 'move-row-up',
		title: labels.actions['move-row-up'],
		axis: 'row',
		group: 'move',
		icon: ArrowUpIcon,
		isAvailable: (editor) => canMoveRow(editor, -1),
		run: (editor) => moveRow(editor, -1)
	},
	{
		id: 'move-row-down',
		title: labels.actions['move-row-down'],
		axis: 'row',
		group: 'move',
		icon: ArrowDownIcon,
		isAvailable: (editor) => canMoveRow(editor, 1),
		run: (editor) => moveRow(editor, 1)
	},
	{
		id: 'move-column-left',
		title: labels.actions['move-column-left'],
		axis: 'column',
		group: 'move',
		icon: ArrowLeftIcon,
		isAvailable: (editor) => canMoveColumn(editor, -1),
		run: (editor) => moveColumn(editor, -1)
	},
	{
		id: 'move-column-right',
		title: labels.actions['move-column-right'],
		axis: 'column',
		group: 'move',
		icon: ArrowRightIcon,
		isAvailable: (editor) => canMoveColumn(editor, 1),
		run: (editor) => moveColumn(editor, 1)
	},
	{
		id: 'equal-column-widths',
		title: labels.actions['equal-column-widths'],
		axis: 'column',
		group: 'layout',
		icon: EqualWidthsIcon,
		isAvailable: (editor) =>
			'equalColumnWidths' in editor.commands &&
			editor.can().equalColumnWidths(),
		run: (editor) => editor.chain().focus().equalColumnWidths().run()
	},
	{
		id: 'toggle-header-row',
		title: labels.actions['toggle-header-row'],
		axis: 'row',
		group: 'layout',
		icon: HeaderIcon,
		isActive: hasHeaderRow,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().toggleHeaderRow()
		),
		run: (editor) => editor.chain().focus().toggleHeaderRow().run()
	},
	{
		id: 'toggle-header-column',
		title: labels.actions['toggle-header-column'],
		axis: 'column',
		group: 'layout',
		icon: HeaderIcon,
		isActive: hasHeaderColumn,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().toggleHeaderColumn()
		),
		run: (editor) => editor.chain().focus().toggleHeaderColumn().run()
	},
	{
		id: 'merge-cells',
		title: labels.actions['merge-cells'],
		axis: 'both',
		group: 'cells',
		icon: MergeIcon,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().mergeCells()
		),
		run: (editor) => editor.chain().focus().mergeCells().run()
	},
	{
		id: 'split-cell',
		title: labels.actions['split-cell'],
		axis: 'both',
		group: 'cells',
		icon: SplitIcon,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().splitCell()
		),
		run: (editor) => editor.chain().focus().splitCell().run()
	},
	{
		id: 'delete-row',
		title: labels.actions['delete-row'],
		axis: 'row',
		group: 'delete',
		icon: TrashIcon,
		danger: true,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().deleteRow()
		),
		run: (editor) => editor.chain().focus().deleteRow().run()
	},
	{
		id: 'delete-column',
		title: labels.actions['delete-column'],
		axis: 'column',
		group: 'delete',
		icon: TrashIcon,
		danger: true,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().deleteColumn()
		),
		run: (editor) => editor.chain().focus().deleteColumn().run()
	}
];

export const defaultTableActions: TableAction[] =
	/* @__PURE__ */ createTableActions();

export const resolveTableActions = (
	actions?: TableAction[] | ((defaults: TableAction[]) => TableAction[]),
	defaults: TableAction[] = defaultTableActions
): TableAction[] => {
	if (typeof actions === 'function') {
		return actions(defaults);
	}
	if (Array.isArray(actions)) {
		return actions;
	}
	return defaults;
};

export const actionsForAxis = (
	actions: TableAction[],
	axis: 'row' | 'column'
): TableAction[] =>
	actions.filter((action) => action.axis === axis || action.axis === 'both');
