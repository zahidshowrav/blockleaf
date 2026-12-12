import { describe, expect, it } from 'vitest';

import { docOf, paragraph } from './fixtures.js';
import { canonical, editorHTML, reactHTML, stringHTML } from './html.js';
import { type RenderableNode } from '../src/types.js';

/**
 * Tables are the one node the renderer writes differently from the editor, so
 * they carry their own tests rather than a parity case.
 *
 * prosemirror-tables has no concept of a table section: the editor puts every
 * row in `<tbody>`, header cells included. That is tolerable in a surface the
 * user is looking at and not tolerable in output, where `<thead>` is most of
 * what an email client, an RSS reader or a screen reader has to go on.
 */

const cell = (
	value: string,
	attrs?: Record<string, unknown>
): RenderableNode => ({
	type: 'tableCell',
	...(attrs ? { attrs } : {}),
	content: [paragraph(value)]
});

const header = (
	value: string,
	attrs?: Record<string, unknown>
): RenderableNode => ({
	type: 'tableHeader',
	...(attrs ? { attrs } : {}),
	content: [paragraph(value)]
});

const row = (...content: RenderableNode[]): RenderableNode => ({
	type: 'tableRow',
	content
});

const table = (...rows: RenderableNode[]) =>
	docOf({ type: 'table', attrs: { id: 't' }, content: rows });

const both = (doc: ReturnType<typeof table>) => [
	canonical(reactHTML(doc)),
	canonical(stringHTML(doc))
];

describe('structure', () => {
	it('puts a leading all-header row in thead and the rest in tbody', () => {
		const doc = table(
			row(header('Name'), header('Role')),
			row(cell('Ada'), cell('Engineer'))
		);

		for (const html of both(doc)) {
			expect(html).toContain('<thead>');
			expect(html).toContain('<tbody>');
			expect(html.indexOf('<thead>')).toBeLessThan(
				html.indexOf('<tbody>')
			);
			expect(html).toMatch(/<thead><tr><th[^>]*>.*?Name/);
		}
	});

	it('puts several leading header rows in thead', () => {
		const doc = table(
			row(header('A'), header('B')),
			row(header('C'), header('D')),
			row(cell('1'), cell('2'))
		);

		for (const html of both(doc)) {
			expect(html.match(/<thead>.*?<\/thead>/s)?.[0]).toContain('C');
		}
	});

	/**
	 * A mixed row is a header *column*, which prosemirror-tables also allows.
	 * Calling it a header row would claim it labels everything below it.
	 */
	it('does not treat a mixed row as a header row', () => {
		const doc = table(
			row(header('Name'), cell('Ada')),
			row(header('Role'), cell('Engineer'))
		);

		for (const html of both(doc)) {
			expect(html).not.toContain('<thead>');
			expect(html).toContain('<tbody>');
		}
	});

	it('omits thead entirely when no row is a header row', () => {
		const doc = table(row(cell('a')), row(cell('b')));

		for (const html of both(doc)) {
			expect(html).not.toContain('<thead>');
		}
	});

	it('omits tbody when every row is a header row', () => {
		const doc = table(row(header('a')), row(header('b')));

		for (const html of both(doc)) {
			expect(html).toContain('<thead>');
			expect(html).not.toContain('<tbody>');
		}
	});

	it('renders an empty table without crashing', () => {
		for (const html of both(table())) {
			expect(html).toContain('<table data-id="t"></table>');
		}
	});
});

/**
 * HD-12. The editor learned to contain a table wider than the screen in
 * HD-08; this side emitted a bare `<table>`, so a published page blew out its
 * host's layout exactly as the editor used to — on the path that gets read a
 * thousand times for every time a document is written.
 */
describe('the box a wide table scrolls inside', () => {
	const doc = table(row(header('Name')), row(cell('Ada')));

	it('wraps the table in both targets, identically', () => {
		const [react, string] = both(doc);

		for (const html of [react, string]) {
			expect(html).toContain('class="blockleaf-table-scroll"');
			expect(html).toMatch(
				/<div[^>]*class="blockleaf-table-scroll"[^>]*><table/
			);
		}
	});

	// A scroll container nobody can focus is one nobody without a pointer can
	// scroll, and a `region` with no name is announced by nothing.
	it('is focusable and named', () => {
		for (const html of both(doc)) {
			expect(html).toContain('tabindex="0"');
			expect(html).toContain('role="region"');
			expect(html).toContain('aria-label="Table, scrollable"');
		}
	});

	it('takes its name from the label set, in both targets', () => {
		const labels = { tableScrollRegion: 'Tableau, défilant' };

		expect(reactHTML(doc, { labels })).toContain(
			'aria-label="Tableau, défilant"'
		);
		expect(stringHTML(doc, { labels })).toContain(
			'aria-label="Tableau, défilant"'
		);
	});

	it('escapes a label that would otherwise break the attribute', () => {
		const labels = { tableScrollRegion: 'Say "table"' };

		expect(stringHTML(doc, { labels })).toContain(
			'aria-label="Say &quot;table&quot;"'
		);
	});
});

describe('scope', () => {
	it('marks a header row as heading columns', () => {
		const doc = table(row(header('Name')), row(cell('Ada')));

		for (const html of both(doc)) {
			expect(html).toContain('scope="col"');
		}
	});

	it('marks a header cell in a body row as heading that row', () => {
		const doc = table(
			row(header('Name'), cell('Ada')),
			row(header('Role'), cell('Engineer'))
		);

		for (const html of both(doc)) {
			expect(html).toContain('scope="row"');
			expect(html).not.toContain('scope="col"');
		}
	});
});

describe('spans and widths', () => {
	it('writes colspan and rowspan only when they are greater than one', () => {
		const doc = table(
			row(
				cell('wide', { colspan: 2, rowspan: 1 }),
				cell('tall', { rowspan: 2 })
			)
		);

		for (const html of both(doc)) {
			expect(html).toContain('colspan="2"');
			expect(html).toContain('rowspan="2"');
			expect(html).not.toContain('colspan="1"');
			expect(html).not.toContain('rowspan="1"');
		}
	});

	it('moves stored column widths into colgroup', () => {
		const doc = table(
			row(
				header('A', { colwidth: [120] }),
				header('B', { colwidth: null })
			)
		);

		for (const html of both(doc)) {
			expect(html).toContain('<colgroup>');
			expect(html).toContain('width: 120px');
			expect(html).toContain(
				'width: var(--bl-table-column-width, 160px)'
			);
		}
	});

	it('never writes colwidth as an attribute, which the editor does', () => {
		const doc = table(row(header('A', { colwidth: [120] })));

		for (const html of both(doc)) {
			expect(html).not.toContain('colwidth=');
		}

		expect(editorHTML(doc)).toContain('colwidth=');
	});

	it('reads a spanning cell as the columns it covers', () => {
		const doc = table(
			row(header('wide', { colspan: 2, colwidth: [80, 90] }))
		);

		for (const html of both(doc)) {
			expect(html).toContain('width: 80px');
			expect(html).toContain('width: 90px');
		}
	});

	it('draws a column with no width at the default width, and the table as their sum', () => {
		const doc = table(
			row(
				header('A', { colwidth: [120] }),
				header('B', { colwidth: null })
			)
		);

		for (const html of both(doc)) {
			expect(html).toContain(
				'<col style="width: var(--bl-table-column-width, 160px);">'
			);
			expect(html).toMatch(
				/<table[^>]*style="width: calc\(120px \+ 1 \* var\(--bl-table-column-width, 160px\)\);?"/
			);
			expect(html).not.toContain('data-width');
		}
	});

	it('fills the container for a full-width table, never narrower than its columns', () => {
		const doc = docOf({
			type: 'table',
			attrs: { id: 't', width: 'full' },
			content: [
				row(
					header('A', { colwidth: [120] }),
					header('B', { colwidth: null })
				)
			]
		});

		const [react = '', html = ''] = both(doc);
		expect(react).toBe(html);
		expect(html).toMatch(
			/<table[^>]*data-width="full"[^>]*style="width: 100%; min-width: 168px;?"/
		);
		// A column with no width shares what is left.
		expect(html).toContain('<col></col>');
		expect(html).toContain('<col style="width: 120px;">');
	});

	it('makes the table exactly as wide as its columns once all have a width', () => {
		const doc = table(
			row(
				header('A', { colwidth: [120] }),
				header('B', { colwidth: [200] })
			)
		);

		for (const html of both(doc)) {
			expect(html).toMatch(/<table[^>]*style="width: ?320px;?"/);
		}

		expect(editorHTML(doc)).toContain('width: 320px');
	});

	it('reads a stored 0 as no width, as the editor does', () => {
		const doc = table(
			row(header('wide', { colspan: 2, colwidth: [0, 150] }))
		);

		for (const html of both(doc)) {
			expect(html).not.toContain('width: 0px');
			expect(html).toContain('width: 150px');
			expect(html).toContain(
				'width: calc(150px + 1 * var(--bl-table-column-width, 160px))'
			);
		}
	});
});

describe('cell format', () => {
	it('colours a cell or a header through the highlight palette, in both targets', () => {
		const doc = table(
			row(header('Name', { backgroundColor: 'blue' }), header('Role')),
			row(cell('Ada', { backgroundColor: 'yellow' }), cell('Engineer'))
		);

		const [react = '', html = ''] = both(doc);
		expect(react).toBe(html);
		expect(html).toMatch(
			/<th[^>]*data-background="blue"[^>]*style="background-color: var\(--bl-highlight-blue\);?"/
		);
		expect(html).toMatch(/<td[^>]*data-background="yellow"/);
		expect(html.match(/data-background/g)).toHaveLength(2);
	});

	it('writes a middle or bottom vertical alignment, and never the top', () => {
		const doc = table(
			row(
				cell('m', { verticalAlign: 'middle', backgroundColor: 'red' }),
				cell('b', { verticalAlign: 'bottom' }),
				cell('t', { verticalAlign: 'top' }),
				cell('x', { verticalAlign: 'sideways' })
			)
		);
		const [react = '', html = ''] = both(doc);
		expect(react).toBe(html);
		expect(html).toContain('data-vertical-align="middle"');
		expect(html).toContain(
			'background-color: var(--bl-highlight-red); vertical-align: middle'
		);
		expect(html).toContain('data-vertical-align="bottom"');
		expect(html.match(/vertical-align/g)).toHaveLength(4);
	});

	it('colours the text of a cell through the text palette, in both targets', () => {
		const doc = table(
			row(
				cell('r', { textColor: 'red', backgroundColor: 'yellow' }),
				cell('x', { textColor: 'red;background:url(x)' })
			)
		);
		const [react = '', html = ''] = both(doc);
		expect(react).toBe(html);
		expect(html).toContain('data-text-color="red"');
		expect(html).toContain(
			'background-color: var(--bl-highlight-yellow); color: var(--bl-text-red)'
		);
		expect(html.match(/data-text-color/g)).toHaveLength(1);
		expect(html).not.toContain('url(');
	});

	it('drops a colour that is not a token', () => {
		const doc = table(row(cell('x', { backgroundColor: 'red;color:x' })));
		for (const html of both(doc)) {
			expect(html).not.toContain('data-background');
			expect(html).not.toContain('background-color');
		}
	});
});

describe('the two targets agree', () => {
	it('writes identical markup for a table with everything in it', () => {
		const doc = table(
			row(header('Name', { colwidth: [150] }), header('Role')),
			row(cell('Ada'), cell('Engineer')),
			row(cell('spans', { colspan: 2 }))
		);

		expect(canonical(reactHTML(doc))).toBe(canonical(stringHTML(doc)));
	});

	it('keeps the same cell content as the editor', () => {
		const doc = table(
			row(header('Name'), header('Role')),
			row(cell('Ada'), cell('Engineer'))
		);

		const words = (html: string) =>
			html
				.replace(/<[^>]+>/g, ' ')
				.split(/\s+/)
				.filter(Boolean);

		expect(words(reactHTML(doc))).toEqual(words(editorHTML(doc)));
	});
});

describe('a captioned table (HD-10)', () => {
	const captioned = (...caption: RenderableNode[]) =>
		docOf({
			type: 'figure',
			attrs: { id: 'f' },
			content: [
				{
					type: 'table',
					attrs: { id: 't' },
					content: [row(cell('a'))]
				},
				{ type: 'caption', content: caption }
			]
		});

	it('writes a figure: the table, then a figcaption', () => {
		const doc = captioned({ type: 'text', text: 'Q3 sales' });

		for (const html of both(doc)) {
			expect(html).toMatch(
				/^<figure class="blockleaf-figure" data-id="f"><div [^>]*class="blockleaf-table-scroll"[^>]*><table[^>]*>.*<\/table><\/div><figcaption class="blockleaf-caption">Q3 sales<\/figcaption><\/figure>$/s
			);
		}
	});

	it('keeps a link in the caption, sanitised like any other', () => {
		const doc = captioned(
			{
				type: 'text',
				text: 'Source',
				marks: [
					{ type: 'link', attrs: { href: 'https://example.com' } }
				]
			},
			{
				type: 'text',
				text: 'bad',
				marks: [
					{ type: 'link', attrs: { href: 'javascript:alert(1)' } }
				]
			}
		);

		for (const html of both(doc)) {
			const caption = html.match(/<figcaption.*<\/figcaption>/s)?.[0];
			expect(caption).toContain('href="https://example.com"');
			expect(caption).not.toContain('javascript:');
		}
	});

	it('wraps the table and caption the way the editor does', () => {
		const doc = captioned({ type: 'text', text: 'Q3 sales' });
		const editor = canonical(editorHTML(doc));

		expect(editor).toMatch(
			/^<figure class="blockleaf-figure" data-id="f"><table[^>]*>.*<\/table><figcaption class="blockleaf-caption">Q3 sales<\/figcaption><\/figure>$/s
		);
	});
});
