import type { Editor } from '@tiptap/core';

import { tableCaret } from '../../core/table-commands.js';

/** True when the table holding the caret reads right to left. */
export const tableIsRightToLeft = (editor: Editor): boolean => {
	if (typeof getComputedStyle !== 'function') return false;
	const { node } = editor.view.domAtPos(editor.state.selection.from);
	const element = node instanceof Element ? node : node.parentElement;
	const table = element?.closest('table');
	return table ? getComputedStyle(table).direction === 'rtl' : false;
};

/** Whether the editor has the move commands at all. */
const hasMoveCommands = (editor: Editor): boolean =>
	'moveRowTo' in editor.commands && 'moveColumnTo' in editor.commands;

/** The row index one step up (-1) or down (1) from the caret's row. */
const rowTarget = (editor: Editor, step: -1 | 1): number | null => {
	const caret = tableCaret(editor.state);
	return caret ? caret.row + step : null;
};

/**
 * The column index one step to the left (-1) or right (1) of the caret's
 * column, as the reader sees it: in a right-to-left table, left is the
 * next column, not the previous one.
 */
const columnTarget = (editor: Editor, step: -1 | 1): number | null => {
	const caret = tableCaret(editor.state);
	if (!caret) return null;
	return caret.column + (tableIsRightToLeft(editor) ? -step : step);
};

export const canMoveRow = (editor: Editor, step: -1 | 1): boolean => {
	if (!hasMoveCommands(editor)) return false;
	const target = rowTarget(editor, step);
	return target !== null && editor.can().moveRowTo(target);
};

export const moveRow = (editor: Editor, step: -1 | 1): boolean => {
	const target = rowTarget(editor, step);
	return target !== null && editor.chain().focus().moveRowTo(target).run();
};

export const canMoveColumn = (editor: Editor, step: -1 | 1): boolean => {
	if (!hasMoveCommands(editor)) return false;
	const target = columnTarget(editor, step);
	return target !== null && editor.can().moveColumnTo(target);
};

export const moveColumn = (editor: Editor, step: -1 | 1): boolean => {
	const target = columnTarget(editor, step);
	return target !== null && editor.chain().focus().moveColumnTo(target).run();
};
