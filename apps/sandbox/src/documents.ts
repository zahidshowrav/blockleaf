import { createEmptyDocument, type BlockleafDocument } from '@blockleaf/editor';

import { params } from './params.js';

/**
 * A table whose columns are wider than a phone, reached with `?wide`.
 *
 * Stored `colwidth` is the author's and a narrow screen does not get to
 * overrule it, so proving the table scrolls instead of cutting the document
 * off needs a document that is genuinely too wide to start with.
 */
const COLUMN_WIDTH = 260;

const wideTableDocument = (): BlockleafDocument => ({
	...createEmptyDocument(),
	content: [
		{
			type: 'table',
			content: [0, 1].map((row) => ({
				type: 'tableRow' as const,
				content: [0, 1, 2].map((column) => ({
					type: (row === 0 ? 'tableHeader' : 'tableCell') as
						'tableHeader' | 'tableCell',
					attrs: { colwidth: [COLUMN_WIDTH] },
					content: [
						{
							type: 'paragraph' as const,
							content: [
								{
									type: 'text' as const,
									text: `r${row + 1}c${column + 1}`
								}
							]
						}
					]
				}))
			}))
		}
	]
});

/**
 * A document of `?blocks=N` paragraphs, for measuring against a long one.
 *
 * Paragraphs rather than a mix, because the point is the count: a block the
 * editor has to lay out, map positions through and serialise is the unit that
 * HD-05 cares about, and the cheapest one is the honest floor.
 */
const longDocument = (blocks: number): BlockleafDocument => ({
	...createEmptyDocument(),
	content: Array.from({ length: blocks }, (_, index) => ({
		type: 'paragraph' as const,
		// `?ids=0` leaves them off, which is what an imported document looks
		// like; a document that was saved by this editor already has them.
		attrs: params.get('ids') === '0' ? undefined : { id: `block-${index}` },
		content: [
			{
				type: 'text' as const,
				text: `Block ${index + 1}. The quick brown fox jumps over the lazy dog.`
			}
		]
	}))
});

/**
 * A document from a newer editor, reached with `?unknown`: a block, an
 * inline node and a mark this one has never heard of. FC-03 opens each as a
 * placeholder and saves it back exactly as it came in.
 */
const unknownContentDocument = (): BlockleafDocument =>
	({
		...createEmptyDocument(),
		content: [
			{
				type: 'paragraph',
				attrs: { id: 'before' },
				content: [
					{ type: 'text', text: 'Hi ' },
					{ type: 'mention', attrs: { id: 'u1', label: 'Ada' } },
					{
						type: 'text',
						text: ' there',
						marks: [{ type: 'comment', attrs: { thread: 'c1' } }]
					}
				]
			},
			{ type: 'poll', attrs: { question: 'Lunch?', options: ['Yes'] } },
			{
				type: 'paragraph',
				attrs: { id: 'after' },
				content: [{ type: 'text', text: 'After' }]
			}
		]
	}) as unknown as BlockleafDocument;

export const initialDocument = (): BlockleafDocument => {
	const blocks = Number(params.get('blocks'));
	if (Number.isFinite(blocks) && blocks > 0) return longDocument(blocks);
	if (params.has('unknown')) return unknownContentDocument();
	return params.has('wide') ? wideTableDocument() : createEmptyDocument();
};
