import { Editor, getSchema, type JSONContent } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';

import { FEATURE, standardWithout } from './preset.js';
import { createExtensions } from '../src/core/extensions.js';
import {
	createEmptyDocument,
	withBlockIds,
	type BlockNode
} from '../src/core/schema.js';
import {
	unwrapUnknownContent,
	wrapUnknownContent
} from '../src/core/unknown-content.js';
import { withLayout } from '../src/layout.js';
import { defaultSlashCommands } from '../src/ui/slash-menu/registry.js';
import { safeValidateDocument, validateDocument } from '../src/validate.js';

/**
 * Columns from `@blockleaf/editor/layout`: what a row stores, the commands,
 * and how a row that stopped making sense is put right. Dragging and the
 * divider are pointer behaviour, tested in the browser.
 */

const paragraph = (text?: string): JSONContent => ({
	type: 'paragraph',
	...(text ? { content: [{ type: 'text', text }] } : {})
});

const column = (
	blocks: JSONContent[],
	width: number | null = null
): JSONContent => ({ type: 'column', attrs: { width }, content: blocks });

const row = (...columns: JSONContent[]): JSONContent => ({
	type: 'columns',
	content: columns
});

let editor: Editor | null = null;

const openEditor = (content: JSONContent[], layout = true) => {
	editor = new Editor({
		extensions: layout
			? withLayout(createExtensions('standard'))
			: standardWithout(...FEATURE.layout),
		content: withBlockIds({
			...createEmptyDocument(),
			content: content as BlockNode[]
		})
	});
	return editor;
};

afterEach(() => {
	editor?.destroy();
	editor = null;
});

const press = (instance: Editor, key: string) =>
	instance.view.someProp('handleKeyDown', (handle) =>
		handle(instance.view, new KeyboardEvent('keydown', { key }))
	);

/** Puts the caret at the start of the textblock whose text is `text`. */
const caretIn = (instance: Editor, text: string) => {
	let target = -1;
	instance.state.doc.descendants((node, pos) => {
		if (target === -1 && node.isTextblock && node.textContent === text) {
			target = pos + 1;
		}
		return target === -1;
	});
	instance.view.dispatch(
		instance.state.tr.setSelection(
			TextSelection.create(instance.state.doc, target)
		)
	);
};

/** The top-level block types, without the empty paragraph the editor keeps last. */
const top = (instance: Editor) => {
	const blocks = instance.getJSON().content ?? [];
	const last = blocks.at(-1);
	const trailing = last?.type === 'paragraph' && !last.content;
	return (trailing ? blocks.slice(0, -1) : blocks).map((node) => node.type);
};

describe('what a row stores', () => {
	it('keeps its columns, their widths and ids, and validates', () => {
		const instance = openEditor([
			row(column([paragraph('a')], 30), column([paragraph('b')], 70))
		]);
		const doc = { ...instance.getJSON(), attrs: { schemaVersion: 2 } };
		const stored = doc.content?.[0];
		expect(stored?.type).toBe('columns');
		expect(typeof stored?.attrs?.id).toBe('string');
		expect(
			stored?.content?.map((each: JSONContent) => each.attrs?.width)
		).toEqual([30, 70]);
		const first: JSONContent | undefined = stored?.content?.[0];
		expect(typeof first?.attrs?.id).toBe('string');
		expect(() => validateDocument(doc)).not.toThrow();
	});

	it('writes a width as the column’s flex-grow in its HTML', () => {
		const instance = openEditor([
			row(column([paragraph('a')], 25), column([paragraph('b')]))
		]);
		const html = instance.getHTML();
		expect(html).toContain('data-type="columns" class="blockleaf-columns"');
		expect(html).toMatch(/data-width="25" style="flex-grow: 25;?"/);
	});

	it('reads its own HTML back', () => {
		const instance = openEditor([
			row(column([paragraph('a')], 40), column([paragraph('b')], 60))
		]);
		const html = instance.getHTML();
		instance.commands.setContent(html);
		const stored = instance.getJSON().content?.[0];
		expect(stored?.type).toBe('columns');
		expect(
			stored?.content?.map((each: JSONContent) => each.attrs?.width)
		).toEqual([40, 60]);
	});

	it('is kept unchanged by an editor without the layout subpath', () => {
		const base = createExtensions('standard');
		const doc = withBlockIds({
			...createEmptyDocument(),
			content: [
				row(column([paragraph('a')]), column([paragraph('b')]))
			] as BlockNode[]
		});
		editor = new Editor({
			extensions: base,
			content: wrapUnknownContent(doc, getSchema(base))
		});
		const saved = unwrapUnknownContent(editor.getJSON()).content?.[0];
		expect(saved?.type).toBe('columns');
		expect(saved?.content?.length).toBe(2);
	});
});

describe('the validator', () => {
	const doc = (content: JSONContent[]) =>
		withBlockIds({
			...createEmptyDocument(),
			content: content as BlockNode[]
		});

	it('holds a row to two to six columns', () => {
		const one = row(column([paragraph('a')]));
		const seven = row(
			...Array.from({ length: 7 }, () => column([paragraph('a')]))
		);
		expect(safeValidateDocument(doc([one])).success).toBe(false);
		expect(safeValidateDocument(doc([seven])).success).toBe(false);
		const six = row(
			...Array.from({ length: 6 }, () => column([paragraph('a')]))
		);
		expect(safeValidateDocument(doc([six])).success).toBe(true);
	});

	it('refuses a row inside a column, and a width over 100', () => {
		const nested = row(
			column([row(column([paragraph('a')]), column([paragraph('b')]))]),
			column([paragraph('c')])
		);
		expect(safeValidateDocument(doc([nested])).success).toBe(false);
		const wide = row(
			column([paragraph('a')], 120),
			column([paragraph('b')])
		);
		expect(safeValidateDocument(doc([wide])).success).toBe(false);
	});
});

describe('insertColumns', () => {
	it('replaces an empty paragraph with a row, caret in the first column', () => {
		const instance = openEditor([paragraph('above'), paragraph()]);
		caretIn(instance, '');
		expect(instance.commands.insertColumns(3)).toBe(true);
		expect(top(instance)).toEqual(['paragraph', 'columns']);
		const stored = instance.getJSON().content?.[1];
		expect(stored?.content).toHaveLength(3);
		const { $from } = instance.state.selection;
		expect($from.node(-1).type.name).toBe('column');
		expect($from.index(-2)).toBe(0);
	});

	it('goes after a paragraph with text, and keeps between two and six', () => {
		const instance = openEditor([paragraph('text')]);
		caretIn(instance, 'text');
		instance.commands.insertColumns(9);
		expect(top(instance)).toEqual(['paragraph', 'columns']);
		expect(instance.getJSON().content?.[1]?.content).toHaveLength(6);
	});

	it('does nothing inside a column', () => {
		const instance = openEditor([
			row(column([paragraph('a')]), column([paragraph('b')]))
		]);
		caretIn(instance, 'a');
		expect(instance.commands.insertColumns()).toBe(false);
	});
});

describe('keeping a row valid', () => {
	it('turns a row left with one column back into its blocks', () => {
		const instance = openEditor([
			row(
				column([paragraph('a'), paragraph('a2')]),
				column([paragraph('b')])
			)
		]);
		caretIn(instance, 'b');
		instance.commands.removeColumn();
		expect(top(instance)).toEqual(['paragraph', 'paragraph']);
		expect(instance.getText()).toContain('a2');
	});

	it('lifts a row pasted inside a column out into its blocks', () => {
		const instance = openEditor([
			row(column([paragraph('a')]), column([paragraph('b')]))
		]);
		caretIn(instance, 'a');
		const { $from } = instance.state.selection;
		instance.commands.insertContentAt($from.after(), {
			type: 'columns',
			content: [column([paragraph('x')]), column([paragraph('y')])]
		});
		const json = JSON.stringify(instance.getJSON());
		expect(json.match(/"type":"columns"/g)).toHaveLength(1);
		expect(json).toContain('"x"');
		expect(json).toContain('"y"');
	});

	it('sets a row back to equal widths when only some columns have one', () => {
		const instance = openEditor([
			row(column([paragraph('a')], 30), column([paragraph('b')], 70))
		]);
		caretIn(instance, 'b');
		const { $from } = instance.state.selection;
		instance.commands.insertContentAt(
			$from.after(-1),
			column([paragraph('c')])
		);
		const widths = instance
			.getJSON()
			.content?.[0]?.content?.map(
				(each: JSONContent) => each.attrs?.width
			);
		expect(widths).toEqual([null, null, null]);
	});
});

describe('removing a column', () => {
	it('Backspace at the start of an empty column removes it', () => {
		const instance = openEditor([
			row(
				column([paragraph('a')]),
				column([paragraph()]),
				column([paragraph('c')])
			)
		]);
		caretIn(instance, '');
		expect(press(instance, 'Backspace')).toBe(true);
		const stored = instance.getJSON().content?.[0];
		expect(stored?.content).toHaveLength(2);
		expect(instance.state.selection.$from.parent.textContent).toBe('a');
	});

	it('Backspace at the start of a column with text does not join columns', () => {
		const instance = openEditor([
			row(column([paragraph('a')]), column([paragraph('b')]))
		]);
		caretIn(instance, 'b');
		press(instance, 'Backspace');
		expect(instance.getJSON().content?.[0]?.content).toHaveLength(2);
		expect(instance.getText()).toContain('a');
		expect(instance.getText()).toContain('b');
	});
});

describe('adding a column', () => {
	const texts = (instance: Editor) =>
		(instance.getJSON().content?.[0]?.content ?? []).map(
			(each: JSONContent) =>
				each.content
					?.map(
						(block: JSONContent) => block.content?.[0]?.text ?? ''
					)
					.join()
		);

	it('adds an empty column before or after the caret, with the caret in it', () => {
		const instance = openEditor([
			row(column([paragraph('a')], 30), column([paragraph('b')], 70))
		]);
		caretIn(instance, 'a');
		expect(instance.commands.insertColumnAfter()).toBe(true);
		expect(texts(instance)).toEqual(['a', '', 'b']);
		instance.commands.insertContent('new');
		expect(texts(instance)).toEqual(['a', 'new', 'b']);

		caretIn(instance, 'a');
		instance.commands.insertColumnBefore();
		expect(texts(instance)).toEqual(['', 'a', 'new', 'b']);
		// Widths go back to equal shares.
		expect(
			instance
				.getJSON()
				.content?.[0]?.content?.map(
					(each: JSONContent) => each.attrs?.width
				)
		).toEqual([null, null, null, null]);
	});

	it('stops at six columns', () => {
		const instance = openEditor([
			row(
				...['a', 'b', 'c', 'd', 'e', 'f'].map((text) =>
					column([paragraph(text)])
				)
			)
		]);
		caretIn(instance, 'c');
		expect(instance.can().insertColumnAfter()).toBe(false);
		expect(instance.commands.insertColumnBefore()).toBe(false);
		expect(instance.getJSON().content?.[0]?.content).toHaveLength(6);
	});

	it('does nothing outside a row', () => {
		const instance = openEditor([paragraph('a')]);
		caretIn(instance, 'a');
		expect(instance.commands.insertColumnAfter()).toBe(false);
	});

	it('removeColumn deletes the column with what it holds', () => {
		const instance = openEditor([
			row(
				column([paragraph('a')]),
				column([paragraph('b')]),
				column([paragraph('c')])
			)
		]);
		caretIn(instance, 'b');
		instance.commands.removeColumn();
		expect(texts(instance)).toEqual(['a', 'c']);
	});
});

describe('moving a column', () => {
	const stored = (instance: Editor) =>
		(instance.getJSON().content?.[0]?.content ?? []) as JSONContent[];
	const texts = (instance: Editor) =>
		stored(instance).map(
			(each) => each.content?.[0]?.content?.[0]?.text ?? ''
		);

	it('swaps the column with its neighbour, keeping widths, ids and the caret', () => {
		const instance = openEditor([
			row(
				column([paragraph('a')], 20),
				column([paragraph('b')], 30),
				column([paragraph('c')], 50)
			)
		]);
		const ids = stored(instance).map((each) => each.attrs?.id as string);
		caretIn(instance, 'b');

		expect(instance.commands.moveColumnAfter()).toBe(true);
		expect(texts(instance)).toEqual(['a', 'c', 'b']);
		expect(stored(instance).map((each) => each.attrs?.width)).toEqual([
			20, 50, 30
		]);
		expect(stored(instance).map((each) => each.attrs?.id)).toEqual([
			ids[0],
			ids[2],
			ids[1]
		]);
		expect(instance.state.selection.$from.parent.textContent).toBe('b');

		// The caret went with the column, so a second move keeps going.
		expect(instance.commands.moveColumnBefore()).toBe(true);
		expect(instance.commands.moveColumnBefore()).toBe(true);
		expect(texts(instance)).toEqual(['b', 'a', 'c']);
		expect(instance.state.selection.$from.parent.textContent).toBe('b');

		// Each move is its own undo step, even straight after the last.
		instance.commands.undo();
		expect(texts(instance)).toEqual(['a', 'b', 'c']);
	});

	it('keeps the caret where it was inside a longer column', () => {
		const instance = openEditor([
			row(
				column([paragraph('a'), paragraph('a2')]),
				column([paragraph('b'), paragraph('b2')])
			)
		]);
		caretIn(instance, 'a2');
		instance.commands.moveColumnAfter();
		expect(texts(instance)).toEqual(['b', 'a']);
		expect(instance.state.selection.$from.parent.textContent).toBe('a2');
		instance.commands.undo();
		expect(texts(instance)).toEqual(['a', 'b']);
	});

	it('does nothing past either end of the row, or outside a row', () => {
		const instance = openEditor([
			row(column([paragraph('a')]), column([paragraph('b')])),
			paragraph('outside')
		]);
		caretIn(instance, 'a');
		expect(instance.can().moveColumnBefore()).toBe(false);
		expect(instance.can().moveColumnAfter()).toBe(true);
		caretIn(instance, 'b');
		expect(instance.commands.moveColumnAfter()).toBe(false);
		caretIn(instance, 'outside');
		expect(instance.commands.moveColumnBefore()).toBe(false);
		expect(texts(instance)).toEqual(['a', 'b']);
	});
});

describe('resetColumnWidths', () => {
	it('sets every column back to null', () => {
		const instance = openEditor([
			row(column([paragraph('a')], 30), column([paragraph('b')], 70))
		]);
		caretIn(instance, 'a');
		instance.commands.resetColumnWidths();
		expect(
			instance
				.getJSON()
				.content?.[0]?.content?.map(
					(each: JSONContent) => each.attrs?.width
				)
		).toEqual([null, null]);
	});
});

describe('the slash menu items', () => {
	const item = (id: string) => {
		const found = defaultSlashCommands.find((command) => command.id === id);
		if (!found) throw new Error(`no ${id} item`);
		return found;
	};

	it('is hidden in an editor without the layout subpath', () => {
		const instance = openEditor([paragraph()], false);
		expect(item('columns').isAvailable?.(instance)).toBe(false);
	});

	it('is one item that asks how many, and inserts two without asking', () => {
		const instance = openEditor([paragraph()]);
		caretIn(instance, '');
		expect(item('columns').isAvailable?.(instance)).toBe(true);
		expect(item('columns').picker).toBeDefined();
		item('columns').run(instance);
		expect(instance.getJSON().content?.[0]?.content).toHaveLength(2);
	});
});
