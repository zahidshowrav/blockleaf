import { Editor, type JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';

import { createExtensions } from '../src/core/extensions.js';
import { tableCaret } from '../src/index.js';
import { defaultTableActions } from '../src/ui/index.js';
import { dropIndex } from '../src/ui/table-controls/drag.js';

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

const row = (...cells: JSONContent[]): JSONContent => ({
	type: 'tableRow',
	content: cells
});

/** Three rows of three, a1 to c3, the first column 100px wide. */
const grid: JSONContent = {
	type: 'table',
	content: ['a', 'b', 'c'].map((letter) =>
		row(
			cell(`${letter}1`, { colwidth: [100] }),
			cell(`${letter}2`),
			cell(`${letter}3`)
		)
	)
};

const open = (content: JSONContent[] = [grid]) => {
	const editor = new Editor({
		extensions: createExtensions('standard'),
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

/** The table's text, row by row. */
const texts = (editor: Editor): string[][] => {
	const rows: string[][] = [];
	editor.state.doc.firstChild?.forEach((tableRow) => {
		const cells: string[] = [];
		tableRow.forEach((tableCell) => cells.push(tableCell.textContent));
		rows.push(cells);
	});
	return rows;
};

/** The text of the cell the caret is in. */
const caretText = (editor: Editor): string =>
	editor.state.selection.$from.parent.textContent;

const action = (id: string) => {
	const found = defaultTableActions.find((entry) => entry.id === id);
	if (!found) throw new Error(`no action ${id}`);
	return found;
};

describe('moving a table row', () => {
	it('moves the caret row down, and the caret goes with it', () => {
		const editor = open();
		caretIn(editor, 'a2');
		expect(editor.commands.moveRowTo(2)).toBe(true);
		expect(texts(editor)).toEqual([
			['b1', 'b2', 'b3'],
			['c1', 'c2', 'c3'],
			['a1', 'a2', 'a3']
		]);
		expect(caretText(editor)).toBe('a2');
		expect(tableCaret(editor.state)).toMatchObject({ row: 2, column: 1 });
	});

	it('moves a row up', () => {
		const editor = open();
		caretIn(editor, 'c1');
		editor.commands.moveRowTo(0);
		expect(texts(editor).map((cells) => cells[0])).toEqual([
			'c1',
			'a1',
			'b1'
		]);
	});

	it('refuses its own place, and places outside the table', () => {
		const editor = open();
		caretIn(editor, 'b1');
		expect(editor.can().moveRowTo(1)).toBe(false);
		expect(editor.can().moveRowTo(-1)).toBe(false);
		expect(editor.can().moveRowTo(3)).toBe(false);
	});

	it('moves a header row, keeping the caret where it was in its cell', () => {
		const editor = new Editor({
			extensions: createExtensions('standard'),
			content: '<p></p>'
		});
		editors.push(editor);
		editor.commands.insertTable({ rows: 3, cols: 3, withHeaderRow: true });
		editor.commands.insertContent('head');
		editor.commands.setTextSelection(editor.state.selection.from - 2);
		expect(editor.commands.moveRowTo(2)).toBe(true);
		const rows = editor.state.doc.firstChild;
		expect(rows?.child(2).firstChild?.textContent).toBe('head');
		expect(editor.state.selection.$from.parentOffset).toBe(2);
	});

	it('is one undo step', () => {
		const editor = open();
		caretIn(editor, 'a1');
		editor.commands.moveRowTo(1);
		editor.commands.undo();
		expect(texts(editor)[0]).toEqual(['a1', 'a2', 'a3']);
	});

	it('does nothing outside a table', () => {
		const editor = open([
			{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] }
		]);
		editor.commands.setTextSelection(1);
		expect(editor.can().moveRowTo(0)).toBe(false);
		expect(tableCaret(editor.state)).toBeNull();
	});
});

describe('moving a table column', () => {
	it('moves the caret column, with its stored width', () => {
		const editor = open();
		caretIn(editor, 'b1');
		expect(editor.commands.moveColumnTo(2)).toBe(true);
		expect(texts(editor)[0]).toEqual(['a2', 'a3', 'a1']);
		expect(caretText(editor)).toBe('b1');
		const first = editor.state.doc.firstChild?.firstChild;
		expect(first?.child(2).attrs.colwidth).toEqual([100]);
		expect(first?.child(0).attrs.colwidth).toBeNull();
	});

	it('refuses a column inside a merged cell', () => {
		const editor = open([
			{
				type: 'table',
				content: [
					row(cell('a1', { colspan: 2 }), cell('a3')),
					row(cell('b1'), cell('b2'), cell('b3'))
				]
			}
		]);
		caretIn(editor, 'b1');
		expect(editor.can().moveColumnTo(1)).toBe(false);
	});
});

describe('the move entries in the handle menus', () => {
	it('offers only the moves that can happen', () => {
		const editor = open();
		caretIn(editor, 'a1');
		expect(action('move-row-up').isAvailable?.(editor)).toBe(false);
		expect(action('move-row-down').isAvailable?.(editor)).toBe(true);
		expect(action('move-column-left').isAvailable?.(editor)).toBe(false);
		expect(action('move-column-right').isAvailable?.(editor)).toBe(true);
	});

	it('moves one step at a time', () => {
		const editor = open();
		caretIn(editor, 'b2');
		action('move-row-down').run(editor);
		action('move-column-right').run(editor);
		expect(texts(editor)).toEqual([
			['a1', 'a3', 'a2'],
			['c1', 'c3', 'c2'],
			['b1', 'b3', 'b2']
		]);
		expect(caretText(editor)).toBe('b2');
	});
});

describe('adding a row or column at the table end', () => {
	it('adds a row at the bottom of the caret table', () => {
		const editor = open();
		caretIn(editor, 'a1');
		expect(editor.commands.addRowAtEnd()).toBe(true);
		const rows = texts(editor);
		expect(rows).toHaveLength(4);
		expect(rows[3]).toEqual(['', '', '']);
		expect(caretText(editor)).toBe('a1');
	});

	it('adds a column to a table the caret is not in', () => {
		const editor = open([
			{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] },
			grid
		]);
		editor.commands.setTextSelection(1);
		const tablePos = editor.state.doc.firstChild?.nodeSize ?? 0;
		expect(editor.commands.addColumnAtEnd(tablePos)).toBe(true);
		const table = editor.state.doc.child(1);
		expect(table.firstChild?.childCount).toBe(4);
		expect(editor.state.selection.from).toBe(1);
	});

	it('refuses a position that is not a table', () => {
		const editor = open();
		expect(editor.can().addRowAtEnd(1)).toBe(false);
		expect(editor.can().addColumnAtEnd(1)).toBe(false);
	});

	it("gives a new column its neighbour's width when every column has one", () => {
		const editor = open([
			{
				type: 'table',
				content: [
					row(
						cell('a1', { colwidth: [100] }),
						cell('a2', { colwidth: [150] })
					)
				]
			}
		]);
		caretIn(editor, 'a1');
		editor.commands.addColumnAtEnd();
		const first = editor.state.doc.firstChild?.firstChild;
		expect(first?.child(2).attrs.colwidth).toEqual([150]);
		expect(first?.child(0).attrs.colwidth).toEqual([100]);
	});

	it('leaves a new column without a width when the others have none', () => {
		const editor = open();
		caretIn(editor, 'a1');
		editor.commands.addColumnAtEnd();
		const first = editor.state.doc.firstChild?.firstChild;
		expect(first?.child(3).attrs.colwidth).toBeNull();
	});
});

describe('equal column widths', () => {
	it('takes every stored width away, in one undo step', () => {
		const editor = open([
			{
				type: 'table',
				content: [
					row(
						cell('a1', { colwidth: [100] }),
						cell('a2', { colwidth: [150] })
					),
					row(cell('b1', { colspan: 2, colwidth: [100, 150] }))
				]
			}
		]);
		caretIn(editor, 'a2');
		expect(editor.commands.equalColumnWidths()).toBe(true);
		const widths: unknown[] = [];
		editor.state.doc.descendants((node) => {
			if (node.type.name === 'tableCell')
				widths.push(node.attrs.colwidth);
		});
		expect(widths).toEqual([null, null, null]);
		editor.commands.undo();
		expect(
			editor.state.doc.firstChild?.firstChild?.child(1).attrs.colwidth
		).toEqual([150]);
	});

	it('is offered only once a column has a width', () => {
		const plain = open([
			{ type: 'table', content: [row(cell('a1'), cell('a2'))] }
		]);
		caretIn(plain, 'a2');
		expect(plain.can().equalColumnWidths()).toBe(false);
		expect(action('equal-column-widths').isAvailable?.(plain)).toBe(false);

		const sized = open();
		caretIn(sized, 'b2');
		expect(action('equal-column-widths').isAvailable?.(sized)).toBe(true);
		action('equal-column-widths').run(sized);
		expect(sized.can().equalColumnWidths()).toBe(false);
	});
});

describe('the table width', () => {
	const drawn = (editor: Editor) => {
		const table = editor.view.dom.querySelector('table');
		if (!table) throw new Error('no table');
		return {
			table: table.style.width,
			minWidth: table.style.minWidth,
			full: table.dataset.width,
			cols: Array.from(table.querySelectorAll('col')).map(
				(col) => col.style.width
			)
		};
	};

	it('draws a table as wide as its columns, the default for one without a width', () => {
		const editor = open();
		expect(drawn(editor)).toEqual({
			table: 'calc(100px + 2 * var(--bl-table-column-width, 160px))',
			minWidth: '',
			full: undefined,
			cols: [
				'100px',
				'var(--bl-table-column-width, 160px)',
				'var(--bl-table-column-width, 160px)'
			]
		});
	});

	it('stores full width, fills the container, and undoes in one step', () => {
		const editor = open();
		caretIn(editor, 'b2');
		expect(editor.commands.setTableWidth('full')).toBe(true);
		expect(editor.state.doc.firstChild?.attrs.width).toBe('full');
		expect(editor.getHTML()).toContain('data-width="full"');
		expect(drawn(editor)).toMatchObject({
			table: '100%',
			minWidth: '196px',
			full: 'full',
			cols: ['100px', '', '']
		});
		expect(editor.commands.setTableWidth('full')).toBe(false);

		editor.commands.undo();
		expect(editor.state.doc.firstChild?.attrs.width).toBeUndefined();
		expect(drawn(editor).table).toContain('calc(');
	});

	it('goes back to its columns, and refuses anything but a name', () => {
		const editor = open();
		caretIn(editor, 'a1');
		editor.commands.setTableWidth('full');
		expect(editor.commands.setTableWidth(null)).toBe(true);
		expect(editor.state.doc.firstChild?.attrs.width).toBeUndefined();
		expect(editor.getHTML()).not.toContain('data-width');
		expect(editor.commands.setTableWidth('wide' as unknown as 'full')).toBe(
			false
		);
	});

	it('reads full width back from HTML', () => {
		const editor = new Editor({
			extensions: createExtensions('standard'),
			content:
				'<table data-width="full"><tr><td><p>a</p></td></tr></table>'
		});
		editors.push(editor);
		expect(editor.state.doc.firstChild?.attrs.width).toBe('full');
	});

	it('draws a column a resize took away at the default again', () => {
		const editor = open();
		caretIn(editor, 'b2');
		editor.commands.equalColumnWidths();
		expect(drawn(editor).cols[0]).toBe(
			'var(--bl-table-column-width, 160px)'
		);
	});
});

describe('where a dragged row or column lands', () => {
	it('counts the gap it is dropped in, less its own place', () => {
		expect(dropIndex(0, 0)).toBe(0);
		expect(dropIndex(0, 1)).toBe(0);
		expect(dropIndex(0, 3)).toBe(2);
		expect(dropIndex(2, 0)).toBe(0);
		expect(dropIndex(1, 3)).toBe(2);
	});
});
