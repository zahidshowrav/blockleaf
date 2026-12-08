import { Fragment, type ReactElement, type ReactNode } from 'react';

import { type TextDirection } from '../direction.js';
import { resolveRendererLabels, type RendererLabels } from '../labels.js';
import { defaultMarks, unhandledMark } from './marks.js';
import {
	defaultNodes,
	mediaRenderers,
	tableOfContentsRenderer,
	tableRenderer,
	unhandledNode
} from './nodes.js';
import { type MarkRenderer, type NodeRenderer } from './types.js';
import { type RenderableDocument } from '../types.js';
import { createRenderer } from '../walk.js';

const base = {
	unknownNode: unhandledNode,
	unknownMark: unhandledMark,
	combine: (parts: ReactNode[]) => parts,
	// The document has no concept of a list key, so one is derived from each
	// node's path and attached here rather than asked of every component.
	identify: (output: ReactNode, key: string) => (
		<Fragment key={key}>{output}</Fragment>
	)
};

const renderDefault = createRenderer<ReactNode>({
	...base,
	nodes: defaultNodes,
	marks: defaultMarks
});

export interface RenderDocumentProps {
	/**
	 * The stored document. `BlockleafDocument` from `@blockleaf/editor`
	 * satisfies this structurally — no import and no conversion needed.
	 */
	doc: RenderableDocument;
	/**
	 * Strings the output carries. Only the scrollable table's name so far;
	 * anything left out keeps its English default.
	 */
	labels?: Partial<RendererLabels>;
	/**
	 * The names of the sites the output is shown on, such as
	 * `example.com`. A Twitch player plays only on the sites its address
	 * names. By default, the page's own host where there is one; on a
	 * server there is none, so name them here.
	 */
	embedHosts?: readonly string[];
	/**
	 * Replaces the component used for a node type, by name. Anything not named
	 * keeps its default, so an override is a patch rather than a whole
	 * mapping.
	 */
	components?: Readonly<Record<string, NodeRenderer>>;
	/** The same, for marks. */
	marks?: Readonly<Record<string, MarkRenderer>>;
	/**
	 * Renders a node of a type neither the defaults nor `components` name —
	 * one a newer editor or another extension wrote. By default such a node
	 * renders nothing. It gets the same props as any override, so
	 * `({ children }) => children` keeps its content and
	 * `({ node }) => <Notice type={node.type} />` says something is missing.
	 */
	unknown?: NodeRenderer;
	/**
	 * The direction of the page the document goes in: `'rtl'` for Arabic
	 * or Hebrew. `'ltr'` by default. A block whose own text reads the
	 * other way gets a `dir` attribute, so an English line in an Arabic
	 * document still reads left to right. The output has no wrapper, so
	 * put the same `dir` on the element it goes in.
	 */
	dir?: TextDirection;
}

/**
 * Renders a stored document to React elements.
 *
 * Safe in a server component: it loads neither ProseMirror nor the editor, and
 * ships no client JavaScript of its own.
 */
export const RenderDocument = ({
	doc,
	components,
	marks,
	labels,
	embedHosts,
	unknown,
	dir
}: RenderDocumentProps): ReactElement => {
	// Overrides are merged per render rather than memoised, because this
	// component has to work in a server component, where hooks do not exist.
	// Merging two objects is cheap next to walking a document; hoisting the
	// override map to module scope makes it cheaper still.
	const resolved =
		labels || embedHosts ? resolveRendererLabels(labels) : undefined;
	const base_nodes = resolved
		? {
				...defaultNodes,
				table: tableRenderer(resolved),
				tableOfContents: tableOfContentsRenderer(resolved),
				...mediaRenderers(resolved, embedHosts)
			}
		: defaultNodes;

	const render =
		components || marks || resolved || unknown
			? createRenderer<ReactNode>({
					...base,
					unknownNode: unknown ?? base.unknownNode,
					nodes: components
						? { ...base_nodes, ...components }
						: base_nodes,
					marks: marks ? { ...defaultMarks, ...marks } : defaultMarks
				})
			: renderDefault;

	return <>{render(doc, dir)}</>;
};
