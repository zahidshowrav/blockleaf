import { Editor, type JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';

import { syncBlockDirection, textDirection } from '../src/core/direction.js';
import { createExtensions } from '../src/core/extensions.js';
import { createEmptyDocument, type BlockNode } from '../src/core/schema.js';

/**
 * Each block reads in the direction of its own first letter: an Arabic line
 * right to left in an English document, and the other way round. The
 * direction is drawn on the element and never stored.
 */

const ARABIC = 'مرحبا بالعالم';
const HEBREW = 'שלום עולם';

const paragraph = (text?: string): JSONContent => ({
	type: 'paragraph',
	...(text ? { content: [{ type: 'text', text }] } : {})
});

const list = (...items: string[]): JSONContent => ({
	type: 'bulletList',
	content: items.map((text) => ({
		type: 'listItem',
		content: [paragraph(text)]
	}))
});

let editor: Editor | null = null;
let host: HTMLElement | null = null;

/** An editor on the page, inside an element with `dir` when one is given. */
const openEditor = (content: JSONContent[], dir?: 'rtl' | 'ltr') => {
	host = document.createElement('div');
	if (dir) host.dir = dir;
	document.body.append(host);
	editor = new Editor({
		element: host,
		extensions: createExtensions('standard'),
		content: { ...createEmptyDocument(), content: content as BlockNode[] }
	});
	syncBlockDirection(editor.view);
	return editor;
};

/** The `dir` of each top-level block's element, in order. */
const dirs = (instance: Editor) =>
	Array.from(instance.view.dom.children).map((child) =>
		child.getAttribute('dir')
	);

afterEach(() => {
	editor?.destroy();
	editor = null;
	host?.remove();
	host = null;
});

describe('textDirection', () => {
	it('reads the first letter', () => {
		expect(textDirection('Hello')).toBe('ltr');
		expect(textDirection(ARABIC)).toBe('rtl');
		expect(textDirection(HEBREW)).toBe('rtl');
		expect(textDirection('Привет')).toBe('ltr');
		expect(textDirection('নমস্কার')).toBe('ltr');
	});

	it('skips digits and punctuation to the first letter', () => {
		expect(textDirection(`42, ${ARABIC}`)).toBe('rtl');
		expect(textDirection('— Hello')).toBe('ltr');
	});

	it('has none without a letter', () => {
		expect(textDirection('')).toBeUndefined();
		expect(textDirection('42 + 7')).toBeUndefined();
		expect(textDirection('🎉')).toBeUndefined();
	});
});

describe('block direction', () => {
	it('turns only the blocks that read the other way', () => {
		const instance = openEditor([
			paragraph('Hello'),
			paragraph(ARABIC),
			paragraph(`Hello ${ARABIC}`),
			paragraph(`${HEBREW} hello`)
		]);
		expect(dirs(instance)).toEqual([null, 'rtl', null, 'rtl']);
	});

	it('draws no dir at all for a document in one language', () => {
		const instance = openEditor([paragraph('Hello'), list('One', 'Two')]);
		expect(instance.view.dom.querySelector('[dir]')).toBeNull();
	});

	it('leaves a block with no letter to the editor around it', () => {
		const instance = openEditor([paragraph(), paragraph('2026')], 'rtl');
		expect(dirs(instance)).toEqual([null, null]);
	});

	it('turns an English line in a right-to-left editor', () => {
		const instance = openEditor(
			[paragraph(ARABIC), paragraph('Hello')],
			'rtl'
		);
		expect(dirs(instance)).toEqual([null, 'ltr']);
	});

	it('keeps code left to right in a right-to-left editor', () => {
		const instance = openEditor(
			[
				{
					type: 'codeBlock',
					content: [{ type: 'text', text: `// ${ARABIC}` }]
				}
			],
			'rtl'
		);
		// The empty line after it takes the editor's direction.
		expect(dirs(instance)).toEqual(['ltr', null]);
	});

	it('turns a list by its first item, and an item that reads otherwise', () => {
		const instance = openEditor([list(ARABIC, 'English item')]);
		const ul = instance.view.dom.querySelector('ul');
		const items = Array.from(instance.view.dom.querySelectorAll('li'));
		expect(ul?.getAttribute('dir')).toBe('rtl');
		expect(items.map((item) => item.getAttribute('dir'))).toEqual([
			null,
			'ltr'
		]);
	});

	it('follows the text as it is typed and deleted', () => {
		const instance = openEditor([paragraph('Hello'), paragraph()]);
		expect(dirs(instance)).toEqual([null, null]);

		// Arabic in the empty line.
		instance.commands.insertContentAt(8, ARABIC);
		expect(dirs(instance)).toEqual([null, 'rtl']);

		// Hebrew before the English: the first letter reads right to left now.
		instance.commands.insertContentAt(1, `${HEBREW} `);
		expect(dirs(instance)).toEqual(['rtl', 'rtl']);

		// And back, once it is gone.
		instance.commands.deleteRange({ from: 1, to: 1 + HEBREW.length + 1 });
		expect(dirs(instance)).toEqual([null, 'rtl']);
	});

	it('turns a list when its first item changes, and the items with it', () => {
		const instance = openEditor([list('One', 'Two')]);
		const ul = () => instance.view.dom.querySelector('ul');
		const second = () =>
			instance.view.dom.querySelectorAll('li')[1]?.getAttribute('dir');
		expect(ul()?.getAttribute('dir')).toBeNull();
		// Before "One", inside the first item's paragraph.
		instance.commands.insertContentAt(3, `${ARABIC} `);
		expect(ul()?.getAttribute('dir')).toBe('rtl');
		// "Two" now reads the other way from its list.
		expect(second()).toBe('ltr');
	});

	it('redraws when the editor changes direction', () => {
		const instance = openEditor([paragraph('Hello')]);
		expect(dirs(instance)).toEqual([null]);
		host!.dir = 'rtl';
		syncBlockDirection(instance.view);
		expect(dirs(instance)).toEqual(['ltr']);
	});

	it('stores nothing', () => {
		const instance = openEditor([paragraph(ARABIC), list(ARABIC)]);
		const json = JSON.stringify(instance.getJSON());
		expect(json).not.toContain('dir');
		expect(instance.getHTML()).not.toContain('dir=');
	});
});
