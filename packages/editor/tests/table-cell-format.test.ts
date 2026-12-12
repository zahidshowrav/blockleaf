import { Editor, type JSONContent } from '@tiptap/core';
import { CellSelection } from '@tiptap/pm/tables';
import { afterEach, describe, expect, it } from 'vitest';

import { createExtensions } from '../src/core/extensions.js';
import {
	selectedCells,
	sharedCellAttribute,
	sharedCellTextAlign,
	tableCells
} from '../src/index.js';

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

/** Two rows of two, a1 to b2. */
const grid = (attrs: Record<string, unknown> = {}): JSONContent => ({
	type: 'table',
	content: ['a', 'b'].map((letter) => ({
		type: 'tableRow',
		content: [cell(`${letter}1`, attrs), cell(`${letter}2`, attrs)]
	}))
});

const open = (content: JSONContent[] = [grid()]) => {
	const editor = new Editor({
		extensions: createExtensions('standard'),
		content: { type: 'doc', content }
	});
	editors.push(editor);
	return editor;
};

/** The position before the cell holding `text`. */
const cellPos = (editor: Editor, text: string) => {
	let found = -1;
	editor.state.doc.descendants((node, pos) => {
		if (found < 0 && node.type.name === 'tableCell') {
			if (node.textContent === text) found = pos;
		}
		return found < 0;
	});
	return found;
};

const caretIn = (editor: Editor, text: string) =>
	editor.commands.setTextSelection(cellPos(editor, text) + 2);

const select = (editor: Editor, from: string, to: string) =>
	editor.view.dispatch(
		editor.state.tr.setSelection(
			CellSelection.create(
				editor.state.doc,
				cellPos(editor, from),
				cellPos(editor, to)
			)
		)
	);

/** Each cell's stored colour, row by row. */
const json = (editor: Editor): JSONContent => editor.getJSON() as JSONContent;

const colours = (editor: Editor) =>
	(json(editor).content?.[0]?.content ?? []).map((row) =>
		(row.content ?? []).map((c) => c.attrs?.backgroundColor ?? null)
	);

describe('cell background colour', () => {
	it('colours the cell the caret is in, and only that one', () => {
		const editor = open();
		caretIn(editor, 'a2');
		expect(editor.commands.setCellBackground('yellow')).toBe(true);
		expect(colours(editor)).toEqual([
			[null, 'yellow'],
			[null, null]
		]);
	});

	it('colours every cell of a cell selection in one step', () => {
		const editor = open();
		select(editor, 'a1', 'b1');
		editor.commands.setCellBackground('blue');
		expect(colours(editor)).toEqual([
			['blue', null],
			['blue', null]
		]);
		editor.commands.undo();
		expect(colours(editor)).toEqual([
			[null, null],
			[null, null]
		]);
	});

	it('takes the colour off with null, storing nothing', () => {
		const editor = open([grid({ backgroundColor: 'red' })]);
		caretIn(editor, 'b2');
		editor.commands.setCellBackground(null);
		const stored = json(editor).content?.[0]?.content?.[1]?.content?.[1];
		// Undefined, so a saved document carries no key at all.
		expect(JSON.stringify(stored)).not.toContain('backgroundColor');
	});

	it('refuses a value that is not a token, and works only in a table', () => {
		const editor = open([
			grid(),
			{ type: 'paragraph', content: [{ type: 'text', text: 'out' }] }
		]);
		caretIn(editor, 'a1');
		expect(editor.commands.setCellBackground('#ff0000')).toBe(false);
		editor.commands.setTextSelection(editor.state.doc.content.size - 2);
		expect(editor.commands.setCellBackground('red')).toBe(false);
	});

	it('draws the colour and reads it back from HTML', () => {
		const editor = open([grid({ backgroundColor: 'green' })]);
		const html = editor.getHTML();
		expect(html).toContain('data-background="green"');
		expect(html).toContain('var(--bl-highlight-green)');

		const copy = new Editor({
			extensions: createExtensions('standard'),
			content: html
		});
		editors.push(copy);
		expect(colours(copy)[0]).toEqual(['green', 'green']);
	});

	it('reports a colour the selected cells share, and none when they differ', () => {
		const editor = open();
		select(editor, 'a1', 'a2');
		editor.commands.setCellBackground('pink');
		expect(sharedCellAttribute(editor.state, 'backgroundColor')).toBe(
			'pink'
		);
		select(editor, 'a1', 'b2');
		expect(sharedCellAttribute(editor.state, 'backgroundColor')).toBe(null);
		expect(selectedCells(editor.state)).toHaveLength(4);
	});

	it('selects the caret cell as a cell selection', () => {
		const editor = open();
		caretIn(editor, 'b1');
		expect(editor.commands.selectCell()).toBe(true);
		expect(editor.state.selection).toBeInstanceOf(CellSelection);
		expect(
			selectedCells(editor.state).map((c) => c.node.textContent)
		).toEqual(['b1']);
	});
});

describe('cell text colour', () => {
	const textColours = (editor: Editor) =>
		(json(editor).content?.[0]?.content ?? []).map((row) =>
			(row.content ?? []).map((c) => c.attrs?.textColor ?? null)
		);

	it('colours the text of every selected cell, and takes it off with null', () => {
		const editor = open();
		select(editor, 'a1', 'b1');
		expect(editor.commands.setCellTextColor('red')).toBe(true);
		expect(textColours(editor)).toEqual([
			['red', null],
			['red', null]
		]);
		expect(editor.commands.setCellTextColor('#f00')).toBe(false);
		editor.commands.setCellTextColor(null);
		expect(textColours(editor)).toEqual([
			[null, null],
			[null, null]
		]);
	});

	it('draws the colour through the text palette and reads it back from HTML', () => {
		const editor = open([grid({ textColor: 'blue' })]);
		const html = editor.getHTML();
		expect(html).toContain('data-text-color="blue"');
		expect(html).toContain('color: var(--bl-text-blue)');

		const copy = new Editor({
			extensions: createExtensions('standard'),
			content: html
		});
		editors.push(copy);
		expect(textColours(copy)[1]).toEqual(['blue', 'blue']);
	});
});

describe('formatting a whole table', () => {
	it('reaches every cell of the table at a position, wherever the caret is', () => {
		const editor = open([
			grid(),
			{ type: 'paragraph', content: [{ type: 'text', text: 'after' }] }
		]);
		editor.commands.setTextSelection(editor.state.doc.content.size - 2);

		expect(tableCells(editor.state, 0)).toHaveLength(4);
		expect(editor.commands.setCellBackground('yellow', 0)).toBe(true);
		expect(editor.commands.setCellTextColor('green', 0)).toBe(true);
		expect(editor.commands.setCellVerticalAlign('bottom', 0)).toBe(true);
		expect(editor.commands.setCellTextAlign('right', 0)).toBe(true);

		expect(colours(editor)).toEqual([
			['yellow', 'yellow'],
			['yellow', 'yellow']
		]);
		expect(sharedCellAttribute(editor.state, 'textColor', 0)).toBe('green');
		expect(sharedCellAttribute(editor.state, 'verticalAlign', 0)).toBe(
			'bottom'
		);
		expect(sharedCellTextAlign(editor.state, 0)).toBe('right');
		// Not a table there: nothing to do.
		expect(
			editor.commands.setCellBackground(
				'red',
				editor.state.doc.content.size - 7
			)
		).toBe(false);
	});
});

describe('cell alignment', () => {
	const verticals = (editor: Editor) =>
		(json(editor).content?.[0]?.content ?? []).map((row) =>
			(row.content ?? []).map((c) => c.attrs?.verticalAlign ?? null)
		);
	const aligns = (editor: Editor) =>
		(json(editor).content?.[0]?.content ?? []).map((row) =>
			(row.content ?? []).map(
				(c) => c.content?.[0]?.attrs?.textAlign ?? null
			)
		);

	it('sets a vertical alignment on every selected cell in one step', () => {
		const editor = open();
		select(editor, 'a2', 'b2');
		expect(editor.commands.setCellVerticalAlign('middle')).toBe(true);
		expect(verticals(editor)).toEqual([
			[null, 'middle'],
			[null, 'middle']
		]);
		editor.commands.undo();
		expect(verticals(editor)).toEqual([
			[null, null],
			[null, null]
		]);
	});

	it('stores nothing for the top, which is the default', () => {
		const editor = open([grid({ verticalAlign: 'bottom' })]);
		caretIn(editor, 'a1');
		editor.commands.setCellVerticalAlign('top');
		const stored = json(editor).content?.[0]?.content?.[0]?.content?.[0];
		expect(JSON.stringify(stored)).not.toContain('verticalAlign');
		expect(editor.commands.setCellVerticalAlign('sideways' as 'top')).toBe(
			false
		);
	});

	it('draws and reads back a vertical alignment from HTML', () => {
		const editor = open([grid({ verticalAlign: 'middle' })]);
		const html = editor.getHTML();
		expect(html).toContain('data-vertical-align="middle"');
		expect(html).toContain('vertical-align: middle');
		const copy = new Editor({
			extensions: createExtensions('standard'),
			content: html
		});
		editors.push(copy);
		expect(verticals(copy)[1]).toEqual(['middle', 'middle']);
	});

	it('aligns the text of every selected cell, and only those', () => {
		const editor = open();
		select(editor, 'a1', 'b1');
		expect(editor.commands.setCellTextAlign('center')).toBe(true);
		expect(aligns(editor)).toEqual([
			['center', null],
			['center', null]
		]);
		expect(sharedCellTextAlign(editor.state)).toBe('center');
		select(editor, 'a1', 'a2');
		expect(sharedCellTextAlign(editor.state)).toBe(null);
		select(editor, 'a1', 'b1');
		editor.commands.setCellTextAlign(null);
		expect(aligns(editor)).toEqual([
			[null, null],
			[null, null]
		]);
	});
});

describe('formatting a whole row or column', () => {
	it('bolds every cell of a column selection in one step', () => {
		const editor = open();
		select(editor, 'a2', 'b2');
		editor.commands.toggleBold();
		const bold = (json(editor).content?.[0]?.content ?? []).map((row) =>
			(row.content ?? []).map((c) =>
				Boolean(
					c.content?.[0]?.content?.[0]?.marks?.some(
						(mark) => mark.type === 'bold'
					)
				)
			)
		);
		expect(bold).toEqual([
			[false, true],
			[false, true]
		]);
		expect(editor.isActive('bold')).toBe(true);
	});
});
