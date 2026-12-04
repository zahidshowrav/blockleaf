import { blockDirection, type TextDirection } from './direction.js';
import { type RenderableMark, type RenderableNode } from './types.js';

/**
 * The document walker, shared by every render target.
 *
 * It is written here rather than taken from `@tiptap/static-renderer` because
 * that package nests marks in the opposite order to the editor: it folds a
 * node's `marks` array so the first mark ends up innermost, while the editor's
 * own `getHTML` puts it outermost. `[bold, italic]` renders as
 * `<em><strong>` there and `<strong><em>` here. The two look identical until a
 * stylesheet says `a > code`, and both packages are meant to share one
 * stylesheet.
 *
 * Nothing in this file knows what it is rendering to. The React and
 * HTML-string targets supply the pieces.
 */

export interface NodeContext<TOut> {
	node: RenderableNode;
	parent: RenderableNode | undefined;
	/**
	 * The document being rendered. A node that shows something drawn from
	 * elsewhere in it — a table of contents listing its headings — reads it
	 * here.
	 */
	root: RenderableNode;
	/** The node's already-rendered content. */
	children: TOut;
	/**
	 * The direction to write on the node's element, as `dir`, when its
	 * text reads the other way from the text around it: an Arabic
	 * paragraph in an English document. Left out when the two agree, so
	 * a document in one language carries no `dir` at all.
	 */
	dir?: TextDirection;
	/**
	 * Renders one node by hand. A renderer needs this when it has to group
	 * children into wrappers the document does not contain — a table splitting
	 * its rows into `<thead>` and `<tbody>`.
	 */
	renderNode: (node: RenderableNode, parent: RenderableNode) => TOut;
	/** Joins rendered pieces the way this target joins them. */
	combine: (parts: TOut[]) => TOut;
}

export interface MarkContext<TOut> {
	mark: RenderableMark;
	node: RenderableNode;
	parent: RenderableNode | undefined;
	children: TOut;
}

export type NodeRender<TOut> = (context: NodeContext<TOut>) => TOut;
export type MarkRender<TOut> = (context: MarkContext<TOut>) => TOut;

export interface RenderTarget<TOut> {
	nodes: Record<string, NodeRender<TOut>>;
	marks: Record<string, MarkRender<TOut>>;
	/** Used for a node type this target does not know. Never throws. */
	unknownNode: NodeRender<TOut>;
	/** Used for a mark type this target does not know. Never throws. */
	unknownMark: MarkRender<TOut>;
	combine: (parts: TOut[]) => TOut;
	/**
	 * Lets a target attach something to every rendered node — React uses it
	 * for list keys, which the document has no concept of.
	 */
	identify?: (output: TOut, key: string) => TOut;
}

export const createRenderer = <TOut>(target: RenderTarget<TOut>) => {
	const renderNode = (
		node: RenderableNode,
		parent: RenderableNode | undefined,
		key: string,
		root: RenderableNode,
		around: TextDirection
	): TOut => {
		const type = node.type ?? '';
		const render = target.nodes[type] ?? target.unknownNode;
		const own = blockDirection(node);
		const inside = own ?? around;

		const children = target.combine(
			(node.content ?? []).map((child, index) =>
				renderNode(child, node, `${key}.${index}`, root, inside)
			)
		);

		const rendered = render({
			node,
			parent,
			root,
			children,
			dir: own && own !== around ? own : undefined,
			combine: target.combine,
			renderNode: (child, childParent) =>
				renderNode(
					child,
					childParent,
					`${key}.${childIndex(node, child)}`,
					root,
					inside
				)
		});

		// Marks wrap outwards from the first: `[bold, italic]` is
		// `<strong><em>`, matching the editor.
		const marks = node.marks;
		const marked = marks?.length
			? marks.reduceRight<TOut>((children_, mark) => {
					const renderMark =
						target.marks[mark.type] ?? target.unknownMark;
					return renderMark({
						mark,
						node,
						parent,
						children: children_
					});
				}, rendered)
			: rendered;

		return target.identify ? target.identify(marked, key) : marked;
	};

	/** `around` is the direction of the page the document is put in. */
	return (document_: RenderableNode, around: TextDirection = 'ltr'): TOut =>
		renderNode(document_, undefined, '0', document_, around);
};

/**
 * Keys have to stay stable when a renderer reorders its children, so a node
 * rendered by hand keeps the key its position in the document gives it.
 */
const childIndex = (parent: RenderableNode, child: RenderableNode): number => {
	const index = parent.content?.indexOf(child) ?? -1;
	return index === -1 ? 0 : index;
};
