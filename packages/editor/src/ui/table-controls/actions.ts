import type { Editor } from '@tiptap/core';

import {
	ArrowLeftIcon,
	ArrowRightIcon,
	CaptionIcon,
	EqualWidthsIcon,
	DeleteTableIcon,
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
import { FIGURE_NODE } from '../../core/constants.js';
import { defaultLabels, type TableLabels } from '../../core/labels.js';
import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from '../drag-handle/icons.js';
import { whenNodeExists } from '../schema-guard.js';

/**
 * Row and column operations, in the order the handle menus show them.
 *
 * Each `run` is one table command the editor already ships. `isAvailable` asks the same
 * command whether it can run, rather than re-deriving the answer — the
 * command already knows, and two implementations of "can you delete this
 * column" would eventually disagree.
 */
/** The default row and column actions, built against a label set. */
/** Whether the table holding the selection sits in a figure, with a caption. */
const tableHasCaption = (editor: Editor): boolean => {
	const { $from } = editor.state.selection;
	for (let depth = $from.depth; depth > 0; depth--) {
		const node = $from.node(depth);
		if (node.type.name === 'table') {
			return depth > 1 && $from.node(depth - 1).type.name === FIGURE_NODE;
		}
	}
	return false;
};

export const createTableActions = (
	labels: TableLabels = defaultLabels.table
): TableAction[] => [
	{
		id: 'add-row-before',
		title: labels.actions['add-row-before'],
		axis: 'row',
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
		icon: ArrowUpIcon,
		isAvailable: (editor) => canMoveRow(editor, -1),
		run: (editor) => moveRow(editor, -1)
	},
	{
		id: 'move-row-down',
		title: labels.actions['move-row-down'],
		axis: 'row',
		icon: ArrowDownIcon,
		isAvailable: (editor) => canMoveRow(editor, 1),
		run: (editor) => moveRow(editor, 1)
	},
	{
		id: 'move-column-left',
		title: labels.actions['move-column-left'],
		axis: 'column',
		icon: ArrowLeftIcon,
		isAvailable: (editor) => canMoveColumn(editor, -1),
		run: (editor) => moveColumn(editor, -1)
	},
	{
		id: 'move-column-right',
		title: labels.actions['move-column-right'],
		axis: 'column',
		icon: ArrowRightIcon,
		isAvailable: (editor) => canMoveColumn(editor, 1),
		run: (editor) => moveColumn(editor, 1)
	},
	{
		id: 'equal-column-widths',
		title: labels.actions['equal-column-widths'],
		axis: 'column',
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
		icon: HeaderIcon,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().toggleHeaderRow()
		),
		run: (editor) => editor.chain().focus().toggleHeaderRow().run()
	},
	{
		id: 'toggle-header-column',
		title: labels.actions['toggle-header-column'],
		axis: 'column',
		icon: HeaderIcon,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().toggleHeaderColumn()
		),
		run: (editor) => editor.chain().focus().toggleHeaderColumn().run()
	},
	{
		id: 'merge-cells',
		title: labels.actions['merge-cells'],
		axis: 'both',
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
		icon: TrashIcon,
		danger: true,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().deleteColumn()
		),
		run: (editor) => editor.chain().focus().deleteColumn().run()
	},
	{
		id: 'add-caption',
		title: labels.actions['add-caption'],
		axis: 'both',
		icon: CaptionIcon,
		isAvailable: whenNodeExists(
			'figure',
			(editor) =>
				!tableHasCaption(editor) && editor.can().toggleTableCaption()
		),
		run: (editor) => editor.chain().focus().toggleTableCaption().run()
	},
	{
		id: 'remove-caption',
		title: labels.actions['remove-caption'],
		axis: 'both',
		icon: CaptionIcon,
		isAvailable: whenNodeExists(
			'figure',
			(editor) =>
				tableHasCaption(editor) && editor.can().toggleTableCaption()
		),
		run: (editor) => editor.chain().focus().toggleTableCaption().run()
	},
	{
		id: 'delete-table',
		title: labels.actions['delete-table'],
		axis: 'both',
		icon: DeleteTableIcon,
		danger: true,
		isAvailable: whenNodeExists('table', (editor) =>
			editor.can().deleteTable()
		),
		run: (editor) => editor.chain().focus().deleteTable().run()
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
