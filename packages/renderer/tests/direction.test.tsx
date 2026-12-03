import { describe, expect, it } from 'vitest';

import { textDirection as editorTextDirection } from '@blockleaf/editor';

import { docOf, paragraph, text } from './fixtures.js';
import { canonical, reactHTML, stringHTML } from './html.js';
import { textDirection } from '../src/direction.js';
import { renderToHTML } from '../src/html.js';
import { type RenderableNode } from '../src/types.js';

/**
 * A block whose text reads the other way from the text around it gets a
 * `dir`, the way the editor draws it. A document in one language gets none.
 */

const ARABIC = 'مرحبا بالعالم';

const list = (...items: string[]): RenderableNode => ({
	type: 'bulletList',
	content: items.map((value) => ({
		type: 'listItem',
		content: [paragraph(value)]
	}))
});

describe('direction in the rendered output', () => {
	it('writes no dir for a document in one direction', () => {
		expect(
			renderToHTML(docOf(paragraph('Hello'), list('One')))
		).not.toContain('dir=');
	});

	it('turns a block whose first letter reads the other way', () => {
		expect(renderToHTML(docOf(paragraph('Hello'), paragraph(ARABIC)))).toBe(
			`<p>Hello</p><p dir="rtl">${ARABIC}</p>`
		);
	});

	it('takes the page direction from dir', () => {
		expect(
			renderToHTML(docOf(paragraph(ARABIC), paragraph('Hello')), {
				dir: 'rtl'
			})
		).toBe(`<p>${ARABIC}</p><p dir="ltr">Hello</p>`);
	});

	it('compares a nested block with its parent, not the page', () => {
		const html = renderToHTML(docOf(list(ARABIC, 'English')));
		expect(html).toBe(
			`<ul dir="rtl"><li><p>${ARABIC}</p></li><li dir="ltr"><p>English</p></li></ul>`
		);
	});

	it('keeps code left to right in a right-to-left page', () => {
		const html = renderToHTML(
			docOf({
				type: 'codeBlock',
				content: [text(`// ${ARABIC}`)]
			}),
			{ dir: 'rtl' }
		);
		expect(html).toContain('<pre dir="ltr">');
	});

	it('leaves a block with no letter to the text around it', () => {
		expect(renderToHTML(docOf(paragraph('2026')), { dir: 'rtl' })).toBe(
			'<p>2026</p>'
		);
	});

	it('writes the same in React as in the string target', () => {
		const doc = docOf(
			paragraph('Hello'),
			paragraph(ARABIC),
			list(ARABIC, 'English'),
			{
				type: 'table',
				content: [
					{
						type: 'tableRow',
						content: [
							{
								type: 'tableCell',
								content: [paragraph(ARABIC)]
							}
						]
					}
				]
			}
		);
		expect(canonical(reactHTML(doc))).toBe(canonical(stringHTML(doc)));
		expect(canonical(reactHTML(doc, { dir: 'rtl' }))).toBe(
			canonical(stringHTML(doc, { dir: 'rtl' }))
		);
	});

	it('reads text the way the editor does', () => {
		for (const sample of [
			'Hello',
			ARABIC,
			'שלום',
			'42, مرحبا',
			'— Hello',
			'2026',
			'',
			'نمستە',
			'নমস্কার'
		]) {
			expect(textDirection(sample)).toBe(editorTextDirection(sample));
		}
	});
});
