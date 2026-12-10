import type { Editor } from '@tiptap/core';
import type { Selection } from '@tiptap/pm/state';

import type { TableAxis } from './types.js';

/**
 * The caret a row or column selection was made from, per editor. A row
 * selection forgets which column the caret was in, and the row and column
 * actions, and the next menu, need it back.
 *
 * Nothing here imports `@tiptap/pm/tables`: it declares no
 * `sideEffects: false`, so an import from this layer would land the whole
 * package in the schema-only budget. The selecting is a core command.
 */
const madeFrom = /* @__PURE__ */ new WeakMap<
	Editor,
	{ made: Selection; caret: number }
>();

/** The caret the current axis selection was made from, if it still stands. */
const savedCaret = (editor: Editor): number | null => {
	const saved = madeFrom.get(editor);
	return saved && editor.state.selection.eq(saved.made) ? saved.caret : null;
};

/**
 * Selects the whole row or column around the caret, as a cell selection, so
 * what the cell toolbar does next reaches every cell in it. Does nothing
 * outside a table, or where the command is not loaded.
 */
export const selectAxis = (editor: Editor, axis: TableAxis) => {
	if (!('selectTableAxis' in editor.commands)) return;
	const caret = savedCaret(editor) ?? editor.state.selection.head;
	if (editor.commands.selectTableAxis(axis, caret)) {
		madeFrom.set(editor, { made: editor.state.selection, caret });
	}
};

/**
 * Puts the caret back where the axis selection was made from, so a row or
 * column action acts from the cell it always did. Does nothing once the
 * selection has changed.
 */
export const restoreCaret = (editor: Editor) => {
	const caret = savedCaret(editor);
	if (caret !== null) editor.commands.setTextSelection(caret);
};

/**
 * Tells the cell toolbar a row or column menu closed. It hides while one is
 * open, because both would sit over the same cells; the meta is only there
 * so it looks again.
 */
export const TABLE_MENU_META = 'blockleafTableMenu';

export const announceTableMenu = (editor: Editor, open: boolean) => {
	editor.view.dispatch(editor.state.tr.setMeta(TABLE_MENU_META, open));
};
