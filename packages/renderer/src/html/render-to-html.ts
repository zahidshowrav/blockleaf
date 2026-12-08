import { type TextDirection } from '../direction.js';
import { resolveRendererLabels, type RendererLabels } from '../labels.js';
import {
	defaultHtmlMarks,
	unhandledHtmlMark,
	type HtmlMarkRenderer
} from './marks.js';
import {
	createHtmlNodes,
	defaultHtmlNodes,
	unhandledHtmlNode,
	type HtmlNodeRenderer
} from './nodes.js';
import { type RenderableDocument } from '../types.js';
import { createRenderer } from '../walk.js';

const base = {
	unknownNode: unhandledHtmlNode,
	unknownMark: unhandledHtmlMark,
	combine: (parts: string[]) => parts.join('')
};

const renderDefault = createRenderer<string>({
	...base,
	nodes: defaultHtmlNodes,
	marks: defaultHtmlMarks
});

export interface RenderToHTMLOptions {
	/** Replaces the renderer used for a node type, by name. */
	components?: Readonly<Record<string, HtmlNodeRenderer>>;
	/** The same, for marks. */
	marks?: Readonly<Record<string, HtmlMarkRenderer>>;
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
	 * Renders a node of a type neither the defaults nor `components` name.
	 * By default such a node renders nothing. See `RenderDocument`'s
	 * `unknown`.
	 */
	unknown?: HtmlNodeRenderer;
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
 * Renders a stored document to an HTML string.
 *
 * For the places React cannot go: an email body, an RSS item, an OG image, a
 * cached fragment. The output is the same markup the React target produces and
 * the editor writes, so the same stylesheet fits it.
 */
export const renderToHTML = (
	doc: RenderableDocument,
	options?: RenderToHTMLOptions
): string => {
	if (
		!options?.components &&
		!options?.marks &&
		!options?.labels &&
		!options?.embedHosts &&
		!options?.unknown
	) {
		return renderDefault(doc, options?.dir);
	}

	const nodes =
		options.labels || options.embedHosts
			? createHtmlNodes(
					resolveRendererLabels(options.labels),
					options.embedHosts
				)
			: defaultHtmlNodes;

	return createRenderer<string>({
		...base,
		unknownNode: options.unknown ?? base.unknownNode,
		nodes: options.components ? { ...nodes, ...options.components } : nodes,
		marks: options.marks
			? { ...defaultHtmlMarks, ...options.marks }
			: defaultHtmlMarks
	})(doc, options.dir);
};
