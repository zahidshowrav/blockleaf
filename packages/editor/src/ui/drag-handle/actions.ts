import type { Editor } from '@tiptap/core';
import { Selection } from '@tiptap/pm/state';
import { createElement } from 'react';

import {
	AlignCenterIcon,
	AlignJustifyIcon,
	AlignLeftIcon,
	AlignRightIcon,
	ArrowDownIcon,
	ArrowUpIcon,
	DuplicateIcon,
	TrashIcon
} from './icons.js';
import type { BlockAction, BlockActionPanelProps } from './types.js';
import {
	BLOCK_BACKGROUND_TYPES,
	FIGURE_NODE,
	TABLE_FULL_WIDTH,
	TEXT_ALIGN_TYPES,
	TEXT_COLORS,
	TURN_INTO_TYPES
} from '../../core/constants.js';
import {
	defaultLabels,
	type BlockMenuLabels,
	type BlockTypeLabels,
	type TextColorLabels
} from '../../core/labels.js';
import { FullWidthIcon } from '../image/icons.js';
import {
	BulletListIcon,
	CodeIcon,
	Heading1Icon,
	Heading2Icon,
	Heading3Icon,
	OrderedListIcon,
	QuoteIcon,
	TaskListIcon,
	TextIcon
} from '../slash-menu/icons.js';
import { CellAlignPanel } from '../table-controls/cell-align-panel.js';
import { CellColorPanel } from '../table-controls/cell-color-panel.js';
import {
	CaptionIcon,
	CellAlignIcon,
	CellColorIcon,
	EqualWidthsIcon,
	FitWidthIcon
} from '../table-controls/icons.js';

/** Puts the cursor inside the block so the node commands act on the right one. */
const focusBlock = (editor: Editor, pos: number) =>
	editor
		.chain()
		.focus()
		.setTextSelection(pos + 1);

const blockAt = (editor: Editor, pos: number) => editor.state.doc.nodeAt(pos);

const isBlockType = (
	editor: Editor,
	pos: number,
	name: string,
	attrs?: Record<string, unknown>
) => {
	const node = blockAt(editor, pos);
	if (!node || node.type.name !== name) return false;
	if (!attrs) return true;
	return Object.entries(attrs).every(
		([key, value]) => node.attrs[key] === value
	);
};

/** Whether the block is a table, on its own or in a figure with a caption. */
const tableBlock = (
	editor: Editor,
	pos: number
): 'plain' | 'captioned' | null => {
	const node = blockAt(editor, pos);
	if (node?.type.name === 'table') return 'plain';
	if (
		node?.type.name === FIGURE_NODE &&
		node.firstChild?.type.name === 'table'
	) {
		return 'captioned';
	}
	return null;
};

/**
 * Whether the table caption command is loaded. A host's own extension
 * list may have tables and no figure at all.
 */
const canCaptionTables = (editor: Editor) =>
	FIGURE_NODE in editor.schema.nodes &&
	'toggleTableCaption' in editor.commands;

/** Where the table of a table block starts: the block, or inside its figure. */
const tablePos = (editor: Editor, pos: number): number | null => {
	const kind = tableBlock(editor, pos);
	if (kind === 'plain') return pos;
	if (kind === 'captioned') return pos + 1;
	return null;
};

/**
 * Whether the table at `tablePos` is drawn narrower than the box it sits
 * in. Full width is offered only then: a table that already scrolls is as
 * wide as it can be.
 */
const tableHasRoom = (editor: Editor, tablePos: number): boolean => {
	const dom = editor.view.nodeDOM(tablePos);
	if (!(dom instanceof HTMLElement)) return false;
	const table = dom.querySelector('table');
	if (!table) return false;
	return table.getBoundingClientRect().width < dom.clientWidth - 1;
};

/** The cell colours, for every cell of the table block at `pos`. */
const TableColorPanel = ({ pos, ...props }: BlockActionPanelProps) =>
	createElement(CellColorPanel, {
		...props,
		tablePos: tablePos(props.editor, pos) ?? undefined
	});

/** The cell alignment, for every cell of the table block at `pos`. */
const TableAlignPanel = ({ pos, ...props }: BlockActionPanelProps) =>
	createElement(CellAlignPanel, {
		...props,
		tablePos: tablePos(props.editor, pos) ?? undefined
	});

const isFullWidth = (editor: Editor, tablePos: number): boolean =>
	editor.state.doc.nodeAt(tablePos)?.attrs.width === TABLE_FULL_WIDTH;

/**
 * Adds or removes the caption of the table block at `pos`. The caret goes
 * into the table first, because the caption command acts on the table
 * around the selection. A new caption then gets the caret.
 */
const toggleTableCaption = (editor: Editor, pos: number) => {
	editor
		.chain()
		.focus()
		.command(({ tr }) => {
			tr.setSelection(Selection.near(tr.doc.resolve(pos + 1)));
			return true;
		})
		.toggleTableCaption()
		.run();
};

/**
 * Moves a top-level block one slot up or down.
 *
 * Positions are computed against the original document and mapped through the
 * delete, rather than recomputed afterwards — recomputing is where the
 * off-by-one lives.
 */
const moveBlock = (editor: Editor, pos: number, direction: -1 | 1) => {
	const { state, view } = editor;
	const node = state.doc.nodeAt(pos);
	if (!node) return;

	const from = pos;
	const to = pos + node.nodeSize;

	let target: number;
	if (direction === -1) {
		const before = state.doc.childBefore(pos);
		if (!before.node) return;
		target = before.offset;
	} else {
		const after = state.doc.childAfter(to);
		if (!after.node) return;
		target = to + after.node.nodeSize;
	}

	const tr = state.tr.delete(from, to);
	tr.insert(tr.mapping.map(target), node);
	view.dispatch(tr.scrollIntoView());
};

const canMove = (editor: Editor, pos: number, direction: -1 | 1) => {
	const node = editor.state.doc.nodeAt(pos);
	if (!node) return false;
	return direction === -1
		? Boolean(editor.state.doc.childBefore(pos).node)
		: Boolean(editor.state.doc.childAfter(pos + node.nodeSize).node);
};

const CONVERTIBLE: ReadonlySet<string> = new Set(TURN_INTO_TYPES);

const turnInto = (
	group: string,
	id: string,
	title: string,
	icon: BlockAction['icon'],
	typeName: string,
	apply: (editor: Editor, pos: number) => void,
	attrs?: Record<string, unknown>
): BlockAction => ({
	id,
	title,
	group,
	icon,
	isActive: (editor, pos) => isBlockType(editor, pos, typeName, attrs),
	// Only text converts: a table or an image has no meaning as a heading.
	isAvailable: (editor, pos) =>
		typeName in editor.schema.nodes &&
		CONVERTIBLE.has(blockAt(editor, pos)?.type.name ?? ''),
	run: apply
});

const ALIGNABLE: ReadonlySet<string> = new Set(TEXT_ALIGN_TYPES);

/**
 * An "Align" entry. Offered only where the commands are — the
 * attribute is in every preset, the commands come with
 * `@blockleaf/editor/text-style` — and only on a paragraph or heading.
 */
const align = (
	labels: BlockMenuLabels,
	value: 'left' | 'center' | 'right' | 'justify',
	icon: BlockAction['icon'],
	shortcut: string
): BlockAction => ({
	id: `align-${value}`,
	title: labels.actions[`align-${value}`],
	group: labels.groups.align,
	icon,
	shortcut,
	isActive: (editor, pos) => blockAt(editor, pos)?.attrs.textAlign === value,
	isAvailable: (editor, pos) =>
		'setTextAlign' in editor.commands &&
		ALIGNABLE.has(blockAt(editor, pos)?.type.name ?? ''),
	run: (editor, pos) => focusBlock(editor, pos).setTextAlign(value).run()
});

const COLOURABLE: ReadonlySet<string> = new Set(BLOCK_BACKGROUND_TYPES);

/** A square of the colour, or an empty one for none. */
const swatch = (color: string | null) => () =>
	createElement('span', {
		className: 'blockleaf-block-menu__swatch',
		style: color
			? { background: `var(--bl-highlight-${color})` }
			: undefined
	});

/**
 * A "Background" entry: one colour, or `null` for none. On the
 * text blocks only — a callout, a code block, a table and media have their
 * own look.
 */
const background = (
	labels: BlockMenuLabels,
	colors: TextColorLabels,
	color: (typeof TEXT_COLORS)[number] | null
): BlockAction => ({
	id: `background-${color ?? 'none'}`,
	title: color ? colors.colors[color] : colors.none,
	group: labels.groups.background,
	icon: swatch(color),
	isActive: (editor, pos) =>
		(blockAt(editor, pos)?.attrs.backgroundColor ?? null) === color,
	isAvailable: (editor, pos) =>
		'setBlockBackground' in editor.commands &&
		COLOURABLE.has(blockAt(editor, pos)?.type.name ?? ''),
	run: (editor, pos) => {
		editor.chain().focus().setBlockBackground(color, pos).run();
	}
});

/**
 * The default block actions, built against a label set.
 *
 * The "Turn into" titles come from `blockTypes`, the same map the slash
 * menu names its blocks with — one translation, two surfaces.
 */
export const createBlockActions = (
	labels: BlockMenuLabels = defaultLabels.blockMenu,
	blockTypes: BlockTypeLabels = defaultLabels.blockTypes,
	colors: TextColorLabels = defaultLabels.textColor
): BlockAction[] => [
	/* @__PURE__ */ turnInto(
		labels.groups.turnInto,
		'turn-paragraph',
		blockTypes['paragraph'],
		TextIcon,
		'paragraph',
		(editor, pos) => focusBlock(editor, pos).setParagraph().run()
	),
	/* @__PURE__ */ turnInto(
		labels.groups.turnInto,
		'turn-heading-1',
		blockTypes['heading-1'],
		Heading1Icon,
		'heading',
		(editor, pos) => focusBlock(editor, pos).setHeading({ level: 1 }).run(),
		{ level: 1 }
	),
	/* @__PURE__ */ turnInto(
		labels.groups.turnInto,
		'turn-heading-2',
		blockTypes['heading-2'],
		Heading2Icon,
		'heading',
		(editor, pos) => focusBlock(editor, pos).setHeading({ level: 2 }).run(),
		{ level: 2 }
	),
	/* @__PURE__ */ turnInto(
		labels.groups.turnInto,
		'turn-heading-3',
		blockTypes['heading-3'],
		Heading3Icon,
		'heading',
		(editor, pos) => focusBlock(editor, pos).setHeading({ level: 3 }).run(),
		{ level: 3 }
	),
	/* @__PURE__ */ turnInto(
		labels.groups.turnInto,
		'turn-bullet-list',
		blockTypes['bullet-list'],
		BulletListIcon,
		'bulletList',
		(editor, pos) => focusBlock(editor, pos).toggleBulletList().run()
	),
	/* @__PURE__ */ turnInto(
		labels.groups.turnInto,
		'turn-ordered-list',
		blockTypes['ordered-list'],
		OrderedListIcon,
		'orderedList',
		(editor, pos) => focusBlock(editor, pos).toggleOrderedList().run()
	),
	/* @__PURE__ */ turnInto(
		labels.groups.turnInto,
		'turn-task-list',
		blockTypes['task-list'],
		TaskListIcon,
		'taskList',
		(editor, pos) => focusBlock(editor, pos).toggleTaskList().run()
	),
	/* @__PURE__ */ turnInto(
		labels.groups.turnInto,
		'turn-blockquote',
		blockTypes['blockquote'],
		QuoteIcon,
		'blockquote',
		(editor, pos) => focusBlock(editor, pos).toggleBlockquote().run()
	),
	/* @__PURE__ */ turnInto(
		labels.groups.turnInto,
		'turn-code-block',
		blockTypes['code-block'],
		CodeIcon,
		'codeBlock',
		(editor, pos) => focusBlock(editor, pos).toggleCodeBlock().run()
	),
	/* @__PURE__ */ align(labels, 'left', AlignLeftIcon, 'Mod+Shift+L'),
	/* @__PURE__ */ align(labels, 'center', AlignCenterIcon, 'Mod+Shift+E'),
	/* @__PURE__ */ align(labels, 'right', AlignRightIcon, 'Mod+Shift+R'),
	/* @__PURE__ */ align(labels, 'justify', AlignJustifyIcon, 'Mod+Shift+J'),
	/* @__PURE__ */ background(labels, colors, null),
	...TEXT_COLORS.map((color) => background(labels, colors, color)),
	{
		id: 'move-up',
		title: labels.actions['move-up'],
		group: labels.groups.actions,
		icon: ArrowUpIcon,
		isAvailable: (editor, pos) => canMove(editor, pos, -1),
		run: (editor, pos) => moveBlock(editor, pos, -1)
	},
	{
		id: 'move-down',
		title: labels.actions['move-down'],
		group: labels.groups.actions,
		icon: ArrowDownIcon,
		isAvailable: (editor, pos) => canMove(editor, pos, 1),
		run: (editor, pos) => moveBlock(editor, pos, 1)
	},
	{
		id: 'duplicate',
		title: labels.actions['duplicate'],
		group: labels.groups.actions,
		icon: DuplicateIcon,
		run: (editor, pos) => {
			const node = editor.state.doc.nodeAt(pos);
			if (!node) return;
			const to = pos + node.nodeSize;
			editor.view.dispatch(editor.state.tr.insert(to, node));
		}
	},
	{
		id: 'add-caption',
		title: labels.actions['add-caption'],
		group: labels.groups.actions,
		icon: CaptionIcon,
		isAvailable: (editor, pos) =>
			canCaptionTables(editor) && tableBlock(editor, pos) === 'plain',
		run: toggleTableCaption
	},
	{
		id: 'remove-caption',
		title: labels.actions['remove-caption'],
		group: labels.groups.actions,
		icon: CaptionIcon,
		isAvailable: (editor, pos) =>
			canCaptionTables(editor) && tableBlock(editor, pos) === 'captioned',
		run: toggleTableCaption
	},
	{
		id: 'cell-color',
		title: labels.actions['cell-color'],
		group: labels.groups.actions,
		icon: CellColorIcon,
		isAvailable: (editor, pos) =>
			tablePos(editor, pos) !== null &&
			'setCellTextColor' in editor.commands,
		panel: TableColorPanel,
		// The submenu does the work; nothing happens as it opens.
		run: () => undefined
	},
	{
		id: 'cell-align',
		title: labels.actions['cell-align'],
		group: labels.groups.actions,
		icon: CellAlignIcon,
		isAvailable: (editor, pos) =>
			tablePos(editor, pos) !== null &&
			'setCellVerticalAlign' in editor.commands,
		panel: TableAlignPanel,
		run: () => undefined
	},
	{
		id: 'equal-column-widths',
		title: labels.actions['equal-column-widths'],
		group: labels.groups.actions,
		icon: EqualWidthsIcon,
		isAvailable: (editor, pos) => {
			const table = tablePos(editor, pos);
			return (
				table !== null &&
				'equalColumnWidths' in editor.commands &&
				editor.can().equalColumnWidths(table)
			);
		},
		run: (editor, pos) => {
			const table = tablePos(editor, pos);
			if (table === null) return;
			editor.chain().focus().equalColumnWidths(table).run();
		}
	},
	{
		id: 'full-width',
		title: labels.actions['full-width'],
		group: labels.groups.actions,
		icon: FullWidthIcon,
		isAvailable: (editor, pos) => {
			const table = tablePos(editor, pos);
			return (
				table !== null &&
				'setTableWidth' in editor.commands &&
				!isFullWidth(editor, table) &&
				tableHasRoom(editor, table)
			);
		},
		run: (editor, pos) => {
			const table = tablePos(editor, pos);
			if (table !== null) {
				editor.chain().focus().setTableWidth('full', table).run();
			}
		}
	},
	{
		id: 'fit-width',
		title: labels.actions['fit-width'],
		group: labels.groups.actions,
		icon: FitWidthIcon,
		isAvailable: (editor, pos) => {
			const table = tablePos(editor, pos);
			return (
				table !== null &&
				'setTableWidth' in editor.commands &&
				isFullWidth(editor, table)
			);
		},
		run: (editor, pos) => {
			const table = tablePos(editor, pos);
			if (table !== null) {
				editor.chain().focus().setTableWidth(null, table).run();
			}
		}
	},
	{
		id: 'delete',
		title: labels.actions['delete'],
		group: labels.groups.actions,
		icon: TrashIcon,
		danger: true,
		run: (editor, pos) => {
			const node = editor.state.doc.nodeAt(pos);
			if (!node) return;
			editor.view.dispatch(
				editor.state.tr.delete(pos, pos + node.nodeSize)
			);
		}
	}
];

export const defaultBlockActions: BlockAction[] =
	/* @__PURE__ */ createBlockActions();

export const resolveBlockActions = (
	actions?: BlockAction[] | ((defaults: BlockAction[]) => BlockAction[]),
	defaults: BlockAction[] = defaultBlockActions
): BlockAction[] => {
	if (typeof actions === 'function') {
		return actions(defaults);
	}
	if (Array.isArray(actions)) {
		return actions;
	}
	return defaults;
};
