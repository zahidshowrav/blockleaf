import type { Editor } from '@tiptap/core';
import type { PluginKey } from '@tiptap/pm/state';
import type { ComponentType, ReactNode } from 'react';

import { type ResolvedLabels } from '../../core/labels.js';
import type { BubbleMenuPanelProps } from '../bubble-menu/types.js';
import type { IconProps } from '../slash-menu/icons.js';

export type BlockActionGroup = 'Turn into' | 'Actions' | (string & {});

/**
 * An entry in the block menu. `pos` is the document position *before* the
 * top-level block the handle is pointing at, which is what every command in
 * `src/core` that acts on a whole block already takes.
 */
export type BlockAction = {
	id: string;
	title: string;
	group: BlockActionGroup;
	shortcut?: string;
	icon?: ReactNode | ComponentType<IconProps> | (() => ReactNode);
	/** Marks the current block type in a "Turn into" list. */
	isActive?: (editor: Editor, pos: number) => boolean;
	/** Hides the entry when it cannot apply — first block cannot move up. */
	isAvailable?: (editor: Editor, pos: number) => boolean;
	/** Rendered in the destructive style. */
	danger?: boolean;
	/**
	 * Makes the entry open a submenu beside the menu instead of acting at
	 * once; the menu stays open behind it. `run` is called as it opens.
	 */
	panel?: ComponentType<BlockActionPanelProps>;
	run: (editor: Editor, pos: number) => void;
};

/** What a block menu submenu is given. */
export type BlockActionPanelProps = BubbleMenuPanelProps & {
	/** The position before the block the menu is for. */
	pos: number;
};

export type DragHandleOptions = {
	/** The resolved label set. Defaults to English. */
	labels?: ResolvedLabels;
	/** Custom block actions, or a function receiving the defaults. */
	actions?: BlockAction[] | ((defaults: BlockAction[]) => BlockAction[]);
	/** Whether the `+` button that inserts a block below is shown. Defaults to `true`. */
	insertButton?: boolean;
	pluginKey?: PluginKey;
};

export type BlockHandleProps = {
	editor: Editor;
	labels?: ResolvedLabels;
	actions: BlockAction[];
	insertButton: boolean;
	/** `null` when no block is hovered — the handle renders nothing. */
	pos: number | null;
};

export type BlockMenuProps = {
	editor: Editor;
	labels?: ResolvedLabels;
	actions: BlockAction[];
	pos: number;
	onClose: () => void;
	/**
	 * The handle the menu hangs from. The menu renders in a portal on
	 * `document.body`, so it needs the element's viewport rect rather than
	 * being able to position itself against a parent.
	 */
	anchor?: HTMLElement | null;
};
