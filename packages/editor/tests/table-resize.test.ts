import { Editor, type JSONContent } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { CellSelection } from '@tiptap/pm/tables';
import { afterEach, describe, expect, it } from 'vitest';

import { createExtensions } from '../src/core/extensions.js';
import {
	MIN_COLUMN_WIDTH,
	TABLE_RESIZE_EXTENSION_NAME,
	TableResize,
	withTableResize
} from '../src/table.js';
import { tableCellNodeSchema } from '../src/validate.js';

const editors: Editor[] = [];

afterEach(() => {
	while (editors.length) editors.pop()?.destroy();
});

const cell = (
	text: string,
	attrs: Record<string, unknown> = {}
): JSONContent => ({
	type: 'tableCell',
	attrs,
	content: [{ type: 'paragraph', content: [{ type: 'text', text }] }]
});

/** Two rows of three; the second row's first cell spans two columns. */
const table: JSONContent = {
	type: 'table',
	content: [
		{ type: 'tableRow', content: [cell('a'), cell('b'), cell('c')] },
		{
			type: 'tableRow',
			content: [cell('de', { colspan: 2 }), cell('f')]
		}
	]
};

const open = (content: JSONContent[] = [table]) => {
	const editor = new Editor({
		extensions: withTableResize(createExtensions('standard')),
		content: { type: 'doc', content }
	});
	editors.push(editor);
	return editor;
};

/** Puts the caret in the cell holding `text`. */
const caretIn = (editor: Editor, text: string) => {
	let target = -1;
	editor.state.doc.descendants((node, pos) => {
		if (node.isText && node.text === text) target = pos;
		return target < 0;
	});
	editor.commands.setTextSelection(target);
};

/** Every cell's `colwidth`, row by row. */
const widths = (editor: Editor): unknown[][] => {
	const json: JSONContent = editor.getJSON();
	return (json.content?.[0]?.content ?? []).map((row) =>
		(row.content ?? []).map((entry) => entry.attrs?.colwidth ?? null)
	);
};

describe('table column resize', () => {
	it('stores a column width on every cell that covers it', () => {
		const editor = open();
		caretIn(editor, 'a');
		expect(editor.commands.setColumnWidth(180)).toBe(true);
		// The spanning cell keeps a slot for the column it does not change.
		expect(widths(editor)).toEqual([
			[[180], null, null],
			[[180, 0], null]
		]);
		// A spanning cell's slot it never had is 0, which still validates.
		const spanning = {
			type: 'tableCell',
			attrs: { colspan: 2, colwidth: [180, 0] }
		};
		expect(tableCellNodeSchema.safeParse(spanning).success).toBe(true);
	});

	it('writes the second slot of a spanning cell for its second column', () => {
		const editor = open();
		caretIn(editor, 'b');
		editor.commands.setColumnWidth(150);
		expect(widths(editor)).toEqual([
			[null, [150], null],
			[[0, 150], null]
		]);
	});

	it('resizes the last column a spanning cell covers, from inside it', () => {
		const editor = open();
		caretIn(editor, 'de');
		editor.commands.setColumnWidth(150);
		expect(widths(editor)[1]?.[0]).toEqual([0, 150]);
	});

	it('keeps a column at least the minimum wide', () => {
		const editor = open();
		caretIn(editor, 'c');
		editor.commands.setColumnWidth(5);
		expect(widths(editor)[0]?.[2]).toEqual([MIN_COLUMN_WIDTH]);
	});

	it('null takes the stored width away again', () => {
		const editor = open();
		caretIn(editor, 'a');
		editor.commands.setColumnWidth(180);
		editor.commands.setColumnWidth(null);
		expect(widths(editor)).toEqual([
			[null, null, null],
			[null, null]
		]);
	});

	it('does nothing outside a table', () => {
		const editor = open([
			{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] },
			table
		]);
		editor.commands.setTextSelection(1);
		const before = editor.getJSON();
		expect(editor.commands.setColumnWidth(180)).toBe(false);
		expect(editor.getJSON()).toEqual(before);
	});

	it('takes the column from the head of a cell selection', () => {
		const editor = open();
		const cells: number[] = [];
		editor.state.doc.descendants((node, pos) => {
			if (node.type.name === 'tableCell') cells.push(pos);
		});
		const [first, , third] = cells;
		if (first === undefined || third === undefined)
			throw new Error('no cells');
		editor.view.dispatch(
			editor.state.tr.setSelection(
				CellSelection.create(editor.state.doc, first, third)
			)
		);
		editor.commands.setColumnWidth(200);
		expect(widths(editor)[0]?.[2]).toEqual([200]);
	});

	it('Alt-Shift-ArrowRight widens the caret column, and one press is one undo', () => {
		const editor = open();
		caretIn(editor, 'c');
		editor.commands.setColumnWidth(200);
		const event = new KeyboardEvent('keydown', {
			key: 'ArrowRight',
			altKey: true,
			shiftKey: true,
			bubbles: true
		});
		editor.view.dom.dispatchEvent(event);
		const [stored] = widths(editor)[0]?.[2] as number[];
		expect(stored).toBeGreaterThan(200);
		editor.commands.undo();
		expect(widths(editor)[0]?.[2]).toEqual([200]);
	});

	it('does not move the caret when it resizes', () => {
		const editor = open();
		caretIn(editor, 'b');
		const before = editor.state.selection.from;
		editor.commands.setColumnWidth(150);
		expect(editor.state.selection).toBeInstanceOf(TextSelection);
		expect(editor.state.selection.from).toBe(before);
	});

	it('keeps every other column at the width it is drawn at', () => {
		const measure = HTMLElement.prototype.getBoundingClientRect;
		// jsdom has no layout, so each cell measures 120px here.
		HTMLElement.prototype.getBoundingClientRect = function () {
			return { width: 120 } as DOMRect;
		};
		try {
			const element = document.createElement('div');
			document.body.append(element);
			const editor = new Editor({
				element,
				extensions: withTableResize(createExtensions('standard')),
				content: { type: 'doc', content: [table] }
			});
			editors.push(editor);
			caretIn(editor, 'b');
			editor.commands.setColumnWidth(200);
			// Only the caret column changes; the table grows by the difference.
			expect(widths(editor)).toEqual([
				[[120], [200], [120]],
				[[120, 200], [120]]
			]);
		} finally {
			HTMLElement.prototype.getBoundingClientRect = measure;
		}
	});

	it('withTableResize adds the extension once', () => {
		const extensions = withTableResize(
			withTableResize(createExtensions('standard'))
		);
		expect(
			extensions.filter(
				(extension) => extension.name === TABLE_RESIZE_EXTENSION_NAME
			)
		).toHaveLength(1);
		expect(extensions).toContain(TableResize);
	});

	it('the main entry does not resize columns', () => {
		const editor = new Editor({
			extensions: createExtensions('standard'),
			content: { type: 'doc', content: [table] }
		});
		editors.push(editor);
		expect(
			editor.extensionManager.extensions.some(
				(extension) => extension.name === TABLE_RESIZE_EXTENSION_NAME
			)
		).toBe(false);
	});
});
