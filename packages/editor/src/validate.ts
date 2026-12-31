import { z } from 'zod';

import { MAX_FONT_SIZE, MIN_FONT_SIZE, STYLE_TOKEN } from './core/constants.js';
import { embedProviderOf } from './core/embed-providers.js';
import type {
	BlockleafDocument,
	BlockleafMark,
	BlockleafNode,
	BlockNode,
	BlockquoteNode,
	BoldMark,
	BulletListNode,
	CalloutNode,
	CaptionNode,
	CodeBlockNode,
	CodeMark,
	ColumnNode,
	ColumnsNode,
	DetailsNode,
	FigureNode,
	HardBreakNode,
	HeadingNode,
	HighlightMark,
	SubscriptMark,
	SuperscriptMark,
	TextColorMark,
	FontFamilyMark,
	FontSizeMark,
	HorizontalRuleNode,
	ImageNode,
	VideoNode,
	AudioNode,
	AttachmentNode,
	EmbedNode,
	LinkPreviewNode,
	InlineNode,
	MathBlockNode,
	MathInlineNode,
	ItalicMark,
	LinkMark,
	ListItemNode,
	MentionNode,
	OrderedListNode,
	ParagraphNode,
	StrikeMark,
	TableCellContentNode,
	TableCellNode,
	TableHeaderNode,
	TableNode,
	TableOfContentsNode,
	TableRowNode,
	TaskItemNode,
	TaskListNode,
	TextNode,
	UnderlineMark,
	UnrecognisedMark,
	UnrecognisedNode
} from './core/schema.js';

/* -------------------------------------------------------------------------- */
/* Unrecognised types (FC-04)                                                 */
/* -------------------------------------------------------------------------- */

/** Every node type this schema defines. A type outside it is unrecognised. */
const NODE_TYPES: ReadonlySet<string> = new Set([
	'paragraph',
	'heading',
	'blockquote',
	'codeBlock',
	'horizontalRule',
	'bulletList',
	'orderedList',
	'listItem',
	'taskList',
	'taskItem',
	'callout',
	'details',
	'image',
	'video',
	'audio',
	'attachment',
	'embed',
	'linkPreview',
	'mathBlock',
	'columns',
	'column',
	'table',
	'figure',
	'tableOfContents',
	'caption',
	'tableRow',
	'tableHeader',
	'tableCell',
	'text',
	'hardBreak',
	'mention',
	'mathInline'
]);

const MARK_TYPES: ReadonlySet<string> = new Set([
	'bold',
	'italic',
	'strike',
	'underline',
	'code',
	'link',
	'highlight',
	'subscript',
	'superscript',
	'textColor',
	'fontFamily',
	'fontSize'
]);

/**
 * A type the schema does not define, with whatever else it carries, left
 * unread. A *known* type never matches here: a heading with `level: 4` is a
 * broken heading, not an unknown node, and is still refused.
 */
const unrecognised = (known: ReadonlySet<string>) =>
	z
		.object({
			type: z.string().refine((type) => !known.has(type), {
				message: 'A known type that does not match its schema'
			})
		})
		.passthrough();

export const unrecognisedNodeSchema: z.ZodType<UnrecognisedNode> =
	unrecognised(NODE_TYPES);

export const unrecognisedMarkSchema: z.ZodType<UnrecognisedMark> =
	unrecognised(MARK_TYPES);

/**
 * `schema`, or a node of a type the schema does not define.
 *
 * The cast keeps the output typed as the known union. `UnrecognisedNode`
 * cannot join `BlockNode` without breaking narrowing on `type` (see its doc
 * comment), so the types describe the known shapes and the contract in
 * `schema.mdx` says a walker needs a default branch.
 */
const orUnrecognisedNode = <T>(schema: z.ZodType<T>): z.ZodType<T> =>
	z.union([schema, unrecognisedNodeSchema]) as unknown as z.ZodType<T>;

const orUnrecognisedMark = <T>(schema: z.ZodType<T>): z.ZodType<T> =>
	z.union([schema, unrecognisedMarkSchema]) as unknown as z.ZodType<T>;

/* -------------------------------------------------------------------------- */
/* Marks                                                                      */
/* -------------------------------------------------------------------------- */

export const boldMarkSchema: z.ZodType<BoldMark> = z.object({
	type: z.literal('bold')
});

export const italicMarkSchema: z.ZodType<ItalicMark> = z.object({
	type: z.literal('italic')
});

export const strikeMarkSchema: z.ZodType<StrikeMark> = z.object({
	type: z.literal('strike')
});

export const underlineMarkSchema: z.ZodType<UnderlineMark> = z.object({
	type: z.literal('underline')
});

export const codeMarkSchema: z.ZodType<CodeMark> = z.object({
	type: z.literal('code')
});

export const linkMarkSchema: z.ZodType<LinkMark> = z.object({
	type: z.literal('link'),
	attrs: z.object({
		href: z.string(),
		target: z.string().nullable().optional(),
		rel: z.string().nullable().optional()
	})
});

export const highlightMarkSchema: z.ZodType<HighlightMark> = z.object({
	type: z.literal('highlight'),
	attrs: z
		.object({
			color: z.string().nullable().optional()
		})
		.optional()
});

/** Version 2. */
export const subscriptMarkSchema: z.ZodType<SubscriptMark> = z.object({
	type: z.literal('subscript')
});

/** Version 2. */
export const superscriptMarkSchema: z.ZodType<SuperscriptMark> = z.object({
	type: z.literal('superscript')
});

/**
 * Version 2. A token, not a colour: lower case, a letter first, at
 * most 32 characters, because the renderers put it inside a `style`.
 */
export const textColorMarkSchema: z.ZodType<TextColorMark> = z.object({
	type: z.literal('textColor'),
	attrs: z.object({
		color: z.string().regex(STYLE_TOKEN)
	})
});

/** Version 2. A token, as for `textColor`. */
export const fontFamilyMarkSchema: z.ZodType<FontFamilyMark> = z.object({
	type: z.literal('fontFamily'),
	attrs: z.object({
		family: z.string().regex(STYLE_TOKEN)
	})
});

/** Version 2. A number of pixels, never CSS text. */
export const fontSizeMarkSchema: z.ZodType<FontSizeMark> = z.object({
	type: z.literal('fontSize'),
	attrs: z.object({
		size: z.number().min(MIN_FONT_SIZE).max(MAX_FONT_SIZE)
	})
});

export const blockleafMarkSchema: z.ZodType<BlockleafMark> = orUnrecognisedMark(
	z.union([
		boldMarkSchema,
		italicMarkSchema,
		strikeMarkSchema,
		underlineMarkSchema,
		codeMarkSchema,
		linkMarkSchema,
		highlightMarkSchema,
		subscriptMarkSchema,
		superscriptMarkSchema,
		textColorMarkSchema,
		fontFamilyMarkSchema,
		fontSizeMarkSchema
	])
);

/* -------------------------------------------------------------------------- */
/* Inline Nodes                                                               */
/* -------------------------------------------------------------------------- */

export const textNodeSchema: z.ZodType<TextNode> = z.object({
	type: z.literal('text'),
	text: z.string(),
	marks: z.array(blockleafMarkSchema).optional()
});

export const hardBreakNodeSchema: z.ZodType<HardBreakNode> = z.object({
	type: z.literal('hardBreak'),
	marks: z.array(blockleafMarkSchema).optional()
});

/** Version 2. */
export const mentionNodeSchema: z.ZodType<MentionNode> = z.object({
	type: z.literal('mention'),
	attrs: z.object({
		id: z.string(),
		label: z.string(),
		kind: z.string().nullable().optional()
	}),
	marks: z.array(blockleafMarkSchema).optional()
});

/**
 * A formula's LaTeX source. Capped so a stored formula cannot grow without
 * bound; empty is allowed, as a new formula is before anything is typed.
 */
const latexSchema = z.string().max(10_000);

/** Version 2. */
export const mathInlineNodeSchema: z.ZodType<MathInlineNode> = z.object({
	type: z.literal('mathInline'),
	attrs: z.object({ latex: latexSchema }),
	marks: z.array(blockleafMarkSchema).optional()
});

export const inlineNodeSchema: z.ZodType<InlineNode> = orUnrecognisedNode(
	z.union([
		textNodeSchema,
		hardBreakNodeSchema,
		mentionNodeSchema,
		mathInlineNodeSchema
	])
);

/* -------------------------------------------------------------------------- */
/* Block Nodes                                                                */
/* -------------------------------------------------------------------------- */

/** Version 2: four tokens or `null`, never a CSS value. */
const textAlignSchema = z
	.enum(['left', 'center', 'right', 'justify'])
	.nullable()
	.optional();

/** Version 2: a colour token, such as `'yellow'`. */
const backgroundColorSchema = z
	.string()
	.regex(STYLE_TOKEN)
	.nullable()
	.optional();

export const paragraphNodeSchema: z.ZodType<ParagraphNode> = z.object({
	type: z.literal('paragraph'),
	attrs: z
		.object({
			id: z.string().optional(),
			backgroundColor: backgroundColorSchema,
			textAlign: textAlignSchema
		})
		.optional(),
	content: z.array(inlineNodeSchema).optional()
});

export const headingNodeSchema: z.ZodType<HeadingNode> = z.object({
	type: z.literal('heading'),
	attrs: z.object({
		level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
		id: z.string().optional(),
		backgroundColor: backgroundColorSchema,
		textAlign: textAlignSchema
	}),
	content: z.array(inlineNodeSchema).optional()
});

export const horizontalRuleNodeSchema: z.ZodType<HorizontalRuleNode> = z.object(
	{
		type: z.literal('horizontalRule'),
		attrs: z
			.object({
				id: z.string().optional()
			})
			.optional()
	}
);

export const codeBlockNodeSchema: z.ZodType<CodeBlockNode> = z.object({
	type: z.literal('codeBlock'),
	attrs: z
		.object({
			language: z.string().nullable().optional(),
			id: z.string().optional()
		})
		.optional(),
	content: z.array(textNodeSchema).optional()
});

/** Pixels, or since version 2 `'full'`. */
const mediaWidthSchema = z
	.union([z.number(), z.literal('full')])
	.nullable()
	.optional();

export const imageNodeSchema: z.ZodType<ImageNode> = z.object({
	type: z.literal('image'),
	attrs: z.object({
		id: z.string(),
		src: z.string(),
		alt: z.string().nullable().optional(),
		width: mediaWidthSchema,
		align: z.enum(['left', 'center', 'right']).nullable().optional()
	})
});

const mediaAlignSchema = z
	.enum(['left', 'center', 'right'])
	.nullable()
	.optional();

/** Version 2. */
export const videoNodeSchema: z.ZodType<VideoNode> = z.object({
	type: z.literal('video'),
	attrs: z.object({
		id: z.string(),
		src: z.string(),
		poster: z.string().nullable().optional(),
		width: mediaWidthSchema,
		align: mediaAlignSchema
	})
});

/** Version 2. */
export const audioNodeSchema: z.ZodType<AudioNode> = z.object({
	type: z.literal('audio'),
	attrs: z.object({
		id: z.string(),
		src: z.string(),
		title: z.string().nullable().optional(),
		width: mediaWidthSchema,
		align: mediaAlignSchema
	})
});

/** Version 2. `size` is a whole number of bytes. */
export const attachmentNodeSchema: z.ZodType<AttachmentNode> = z.object({
	type: z.literal('attachment'),
	attrs: z.object({
		id: z.string(),
		src: z.string(),
		name: z.string(),
		size: z.number().int().nonnegative().nullable().optional(),
		mime: z.string().nullable().optional(),
		width: mediaWidthSchema,
		align: mediaAlignSchema
	})
});

/**
 * Version 2. `src` must be a player address on the provider list: the
 * check a frame needs, made here as well as in the editor and the renderer.
 */
export const embedNodeSchema: z.ZodType<EmbedNode> = z.object({
	type: z.literal('embed'),
	attrs: z.object({
		id: z.string(),
		src: z.string().refine((src) => embedProviderOf(src) !== null, {
			message: 'Not a player address from a supported provider'
		}),
		width: mediaWidthSchema,
		height: z.number().int().min(120).max(2000).nullable().optional(),
		align: mediaAlignSchema
	})
});

/** Version 2. `url` is `https:`. */
export const linkPreviewNodeSchema: z.ZodType<LinkPreviewNode> = z.object({
	type: z.literal('linkPreview'),
	attrs: z.object({
		id: z.string(),
		url: z
			.string()
			.regex(/^https:\/\//i, 'A card links to an https: address'),
		title: z.string().nullable().optional(),
		description: z.string().nullable().optional(),
		image: z.string().nullable().optional(),
		siteName: z.string().nullable().optional()
	})
});

/** Version 2. */
export const mathBlockNodeSchema: z.ZodType<MathBlockNode> = z.object({
	type: z.literal('mathBlock'),
	attrs: z.object({ id: z.string(), latex: latexSchema })
});

/**
 * Version 2. One column: its share of the row in per cent, or `null` for an
 * equal share, and any block but another row of columns.
 */
export const columnNodeSchema: z.ZodType<ColumnNode> = z.object({
	type: z.literal('column'),
	attrs: z.object({
		id: z.string(),
		width: z.number().positive().max(100).nullable().optional()
	}),
	content: z
		.array(z.lazy((): z.ZodType<BlockNode> => blockNodeSchema))
		.refine(
			(blocks) => blocks.every((block) => block.type !== 'columns'),
			'A column cannot hold another row of columns'
		)
		.optional()
});

/** Version 2. Two to six columns, side by side. */
export const columnsNodeSchema: z.ZodType<ColumnsNode> = z.object({
	type: z.literal('columns'),
	attrs: z.object({ id: z.string() }),
	content: z.array(columnNodeSchema).min(2).max(6).optional()
});

export const listItemNodeSchema: z.ZodType<ListItemNode> = z.object({
	type: z.literal('listItem'),
	attrs: z
		.object({
			id: z.string().optional()
		})
		.optional(),
	content: z
		.array(
			z.lazy(
				(): z.ZodType<
					| ParagraphNode
					| BulletListNode
					| OrderedListNode
					| TaskListNode
				> =>
					orUnrecognisedNode(
						z.union([
							paragraphNodeSchema,
							bulletListNodeSchema,
							orderedListNodeSchema,
							taskListNodeSchema
						])
					)
			)
		)
		.optional()
});

export const bulletListNodeSchema: z.ZodType<BulletListNode> = z.object({
	type: z.literal('bulletList'),
	attrs: z
		.object({
			id: z.string().optional(),
			backgroundColor: backgroundColorSchema
		})
		.optional(),
	content: z
		.array(
			z.lazy((): z.ZodType<ListItemNode> =>
				orUnrecognisedNode(listItemNodeSchema)
			)
		)
		.optional()
});

export const orderedListNodeSchema: z.ZodType<OrderedListNode> = z.object({
	type: z.literal('orderedList'),
	attrs: z
		.object({
			start: z.number().optional(),
			id: z.string().optional(),
			backgroundColor: backgroundColorSchema
		})
		.optional(),
	content: z
		.array(
			z.lazy((): z.ZodType<ListItemNode> =>
				orUnrecognisedNode(listItemNodeSchema)
			)
		)
		.optional()
});

export const taskItemNodeSchema: z.ZodType<TaskItemNode> = z.object({
	type: z.literal('taskItem'),
	attrs: z.object({
		checked: z.boolean(),
		id: z.string().optional()
	}),
	content: z
		.array(
			z.lazy(
				(): z.ZodType<
					| ParagraphNode
					| BulletListNode
					| OrderedListNode
					| TaskListNode
				> =>
					orUnrecognisedNode(
						z.union([
							paragraphNodeSchema,
							bulletListNodeSchema,
							orderedListNodeSchema,
							taskListNodeSchema
						])
					)
			)
		)
		.optional()
});

export const taskListNodeSchema: z.ZodType<TaskListNode> = z.object({
	type: z.literal('taskList'),
	attrs: z
		.object({
			id: z.string().optional(),
			backgroundColor: backgroundColorSchema
		})
		.optional(),
	content: z
		.array(
			z.lazy((): z.ZodType<TaskItemNode> =>
				orUnrecognisedNode(taskItemNodeSchema)
			)
		)
		.optional()
});

export const blockquoteNodeSchema: z.ZodType<BlockquoteNode> = z.object({
	type: z.literal('blockquote'),
	attrs: z
		.object({
			id: z.string().optional(),
			backgroundColor: backgroundColorSchema
		})
		.optional(),
	content: z
		.array(z.lazy((): z.ZodType<BlockNode> => blockNodeSchema))
		.optional()
});

export const calloutNodeSchema: z.ZodType<CalloutNode> = z.object({
	type: z.literal('callout'),
	attrs: z
		.object({
			emoji: z.string().optional(),
			tone: z.string().optional(),
			id: z.string().optional()
		})
		.optional(),
	content: z
		.array(z.lazy((): z.ZodType<BlockNode> => blockNodeSchema))
		.optional()
});

export const detailsNodeSchema: z.ZodType<DetailsNode> = z.object({
	type: z.literal('details'),
	attrs: z
		.object({
			open: z.boolean().optional(),
			id: z.string().optional(),
			backgroundColor: backgroundColorSchema
		})
		.optional(),
	content: z
		.array(z.lazy((): z.ZodType<BlockNode> => blockNodeSchema))
		.optional()
});

export const tableOfContentsNodeSchema: z.ZodType<TableOfContentsNode> =
	z.object({
		type: z.literal('tableOfContents'),
		attrs: z
			.object({
				id: z.string().optional()
			})
			.optional()
	});

/* -------------------------------------------------------------------------- */
/* Table Nodes (Tables cannot be nested)                                      */
/* -------------------------------------------------------------------------- */

export const tableCellContentNodeSchema: z.ZodType<TableCellContentNode> =
	z.lazy((): z.ZodType<TableCellContentNode> =>
		orUnrecognisedNode(
			z.union([
				paragraphNodeSchema,
				headingNodeSchema,
				blockquoteNodeSchema,
				codeBlockNodeSchema,
				horizontalRuleNodeSchema,
				bulletListNodeSchema,
				orderedListNodeSchema,
				taskListNodeSchema,
				calloutNodeSchema,
				detailsNodeSchema,
				imageNodeSchema,
				videoNodeSchema,
				audioNodeSchema,
				attachmentNodeSchema,
				embedNodeSchema,
				linkPreviewNodeSchema,
				mathBlockNodeSchema,
				tableOfContentsNodeSchema
			])
		)
	);

export const tableHeaderNodeSchema: z.ZodType<TableHeaderNode> = z.object({
	type: z.literal('tableHeader'),
	attrs: z
		.object({
			colspan: z.number().optional(),
			rowspan: z.number().optional(),
			colwidth: z.array(z.number()).nullable().optional(),
			backgroundColor: backgroundColorSchema,
			textColor: backgroundColorSchema,
			verticalAlign: z
				.enum(['top', 'middle', 'bottom'])
				.nullable()
				.optional()
		})
		.optional(),
	content: z.array(tableCellContentNodeSchema).optional()
});

export const tableCellNodeSchema: z.ZodType<TableCellNode> = z.object({
	type: z.literal('tableCell'),
	attrs: z
		.object({
			colspan: z.number().optional(),
			rowspan: z.number().optional(),
			colwidth: z.array(z.number()).nullable().optional(),
			backgroundColor: backgroundColorSchema,
			textColor: backgroundColorSchema,
			verticalAlign: z
				.enum(['top', 'middle', 'bottom'])
				.nullable()
				.optional()
		})
		.optional(),
	content: z.array(tableCellContentNodeSchema).optional()
});

export const tableRowNodeSchema: z.ZodType<TableRowNode> = z.object({
	type: z.literal('tableRow'),
	content: z
		.array(
			orUnrecognisedNode(
				z.union([tableHeaderNodeSchema, tableCellNodeSchema])
			)
		)
		.optional()
});

export const tableNodeSchema: z.ZodType<TableNode> = z.object({
	type: z.literal('table'),
	attrs: z
		.object({
			id: z.string().optional(),
			width: z.literal('full').nullable().optional()
		})
		.optional(),
	content: z.array(orUnrecognisedNode(tableRowNodeSchema)).optional()
});

export const captionNodeSchema: z.ZodType<CaptionNode> = z.object({
	type: z.literal('caption'),
	// Version 2 (`PA-20`): the caption's own alignment. Absent follows its block.
	attrs: z.object({ textAlign: textAlignSchema }).optional(),
	content: z.array(inlineNodeSchema).optional()
});

export const figureNodeSchema: z.ZodType<FigureNode> = z.object({
	type: z.literal('figure'),
	attrs: z
		.object({
			id: z.string().optional()
		})
		.optional(),
	// A table, or since version 2 an image (`PA-20`) or a media block
	// (`PA-12` to `PA-14`), then its caption.
	content: z
		.tuple([
			z.union([
				tableNodeSchema,
				imageNodeSchema,
				videoNodeSchema,
				audioNodeSchema,
				attachmentNodeSchema,
				embedNodeSchema,
				linkPreviewNodeSchema
			]),
			captionNodeSchema
		])
		.optional()
});

/* -------------------------------------------------------------------------- */
/* BlockNode & BlockleafNode Unions                                           */
/* -------------------------------------------------------------------------- */

export const blockNodeSchema: z.ZodType<BlockNode> = z.lazy(
	(): z.ZodType<BlockNode> =>
		orUnrecognisedNode(
			z.union([
				paragraphNodeSchema,
				headingNodeSchema,
				blockquoteNodeSchema,
				codeBlockNodeSchema,
				horizontalRuleNodeSchema,
				bulletListNodeSchema,
				orderedListNodeSchema,
				listItemNodeSchema,
				taskListNodeSchema,
				taskItemNodeSchema,
				calloutNodeSchema,
				detailsNodeSchema,
				imageNodeSchema,
				videoNodeSchema,
				audioNodeSchema,
				attachmentNodeSchema,
				embedNodeSchema,
				linkPreviewNodeSchema,
				mathBlockNodeSchema,
				columnsNodeSchema,
				columnNodeSchema,
				tableNodeSchema,
				figureNodeSchema,
				captionNodeSchema,
				tableRowNodeSchema,
				tableHeaderNodeSchema,
				tableCellNodeSchema,
				tableOfContentsNodeSchema
			])
		)
);

export const blockleafNodeSchema: z.ZodType<BlockleafNode> = z.lazy(
	(): z.ZodType<BlockleafNode> =>
		orUnrecognisedNode(
			z.union([
				paragraphNodeSchema,
				headingNodeSchema,
				blockquoteNodeSchema,
				codeBlockNodeSchema,
				horizontalRuleNodeSchema,
				bulletListNodeSchema,
				orderedListNodeSchema,
				listItemNodeSchema,
				taskListNodeSchema,
				taskItemNodeSchema,
				calloutNodeSchema,
				detailsNodeSchema,
				imageNodeSchema,
				videoNodeSchema,
				audioNodeSchema,
				attachmentNodeSchema,
				embedNodeSchema,
				linkPreviewNodeSchema,
				mathBlockNodeSchema,
				columnsNodeSchema,
				columnNodeSchema,
				tableNodeSchema,
				figureNodeSchema,
				captionNodeSchema,
				tableRowNodeSchema,
				tableHeaderNodeSchema,
				tableCellNodeSchema,
				tableOfContentsNodeSchema,
				textNodeSchema,
				hardBreakNodeSchema,
				mentionNodeSchema,
				mathInlineNodeSchema
			])
		)
);

/* -------------------------------------------------------------------------- */
/* Document Envelope Schema                                                   */
/* -------------------------------------------------------------------------- */

export const blockleafDocumentSchema: z.ZodType<BlockleafDocument> = z.object({
	type: z.literal('doc'),
	attrs: z.object({
		schemaVersion: z.number().int().positive()
	}),
	content: z.array(blockNodeSchema).optional()
});

/**
 * Validates a document against the full Blockleaf schema contract.
 * Throws a ZodError if validation fails.
 *
 * A node or mark of a type the schema does not define passes, unread, as
 * long as it has a string `type`: it is a newer version's or another
 * extension's, and refusing it would refuse the whole document. Every known
 * type is still checked in full.
 */
export const validateDocument = (doc: unknown): BlockleafDocument => {
	return blockleafDocumentSchema.parse(doc);
};

/**
 * Safely validates a document against the Blockleaf schema contract.
 * Returns { success: true, data } or { success: false, error }.
 */
export const safeValidateDocument = (
	doc: unknown
): z.SafeParseReturnType<unknown, BlockleafDocument> => {
	return blockleafDocumentSchema.safeParse(doc);
};
