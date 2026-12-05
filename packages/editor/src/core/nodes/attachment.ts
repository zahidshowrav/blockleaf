import { Node, mergeAttributes } from '@tiptap/core';
import { type Node as ProseMirrorNode } from '@tiptap/pm/model';

import { ATTACHMENT_NODE, CAPTIONABLE_GROUP } from '../constants.js';
import { defaultLabels, type ResolvedLabels } from '../labels.js';
import { sanitizeMediaSrc } from '../media-src.js';
import { boxSizeAttributes, type MediaWidth } from '../media-width.js';

export interface AttachmentAttributes {
	src: string;
	/** The file's name, as shown and as saved by the browser. */
	name: string;
	/** Bytes, if known. */
	size?: number | null;
	/** The MIME type, if known — `application/pdf`. */
	mime?: string | null;
	/** Pixels, or `'full'` for the width of the page. */
	width?: MediaWidth | null;
	align?: 'left' | 'center' | 'right' | null;
}

export interface AttachmentOptions {
	HTMLAttributes: Record<string, unknown>;
	labels: ResolvedLabels;
}

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		attachment: {
			/** Inserts a file at the selection. False for an unsafe `src` or no name. */
			setAttachment: (attrs: AttachmentAttributes) => ReturnType;
		};
	}
}

const CLASS_NAME = 'blockleaf-attachment';

const parseSize = (value: string | null): number | null => {
	if (value === null) return null;
	const parsed = Number(value);
	return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
};

/** The file's address: the block's own `href`, or its download link's. */
const hrefOf = (element: HTMLElement): string | null =>
	element.getAttribute('href') ??
	element.querySelector(`.${CLASS_NAME}__download`)?.getAttribute('href') ??
	null;

/** The name, falling back to the last part of the address. */
const nameOf = (element: HTMLElement): string => {
	const stored =
		element.getAttribute('download') ??
		element.querySelector(`.${CLASS_NAME}__name`)?.textContent ??
		'';
	if (stored.trim()) return stored.trim();
	const href = hrefOf(element) ?? '';
	return (
		decodeURIComponent(href.split(/[?#]/)[0]?.split('/').pop() ?? '') ||
		href
	);
};

/**
 * The block's attributes, its name and size text, and its download link's
 * attributes, for `renderHTML` and the node view alike.
 *
 * The block is a box, not a link: only the button at its end downloads. A
 * file on another site may open in a tab instead, since browsers ignore a
 * download name across sites, so the link never replaces the page.
 */
const partsOf = (
	node: ProseMirrorNode,
	options: AttachmentOptions,
	HTMLAttributes: Record<string, unknown>
) => {
	const { labels } = options;
	const src =
		typeof node.attrs.src === 'string'
			? sanitizeMediaSrc(node.attrs.src)
			: null;
	const name = typeof node.attrs.name === 'string' ? node.attrs.name : '';
	const size =
		typeof node.attrs.size === 'number'
			? labels.media.fileSize(node.attrs.size)
			: '';
	return {
		name,
		size,
		attributes: mergeAttributes(options.HTMLAttributes, HTMLAttributes, {
			'data-type': ATTACHMENT_NODE,
			class: CLASS_NAME
		}),
		link: {
			class: `${CLASS_NAME}__download`,
			...(src ? { href: src } : {}),
			download: name,
			target: '_blank',
			rel: 'noopener noreferrer',
			'aria-label': labels.media.download(labels.media.file(name, size)),
			title: labels.media.download(name)
		}
	};
};

/**
 * A file to download: a link to the file, with its name and
 * size. It stores the name, the size and the MIME type the upload had, so
 * the block can say what it is before anyone fetches it. Captionable.
 *
 * In the editor a click selects the block rather than opening the file: the
 * page is for writing, and a stray click must not navigate away from it.
 */
export const Attachment = /* @__PURE__ */ Node.create<AttachmentOptions>({
	name: ATTACHMENT_NODE,
	group: `block ${CAPTIONABLE_GROUP}`,
	atom: true,
	draggable: true,

	addOptions() {
		return {
			HTMLAttributes: {},
			labels: defaultLabels
		};
	},

	addAttributes() {
		return {
			src: {
				default: null,
				parseHTML: (element) => {
					const src = hrefOf(element);
					return src ? sanitizeMediaSrc(src) : null;
				},
				// Written by `renderHTML` below, as the download link's `href`.
				renderHTML: () => ({})
			},
			name: {
				default: '',
				parseHTML: nameOf,
				renderHTML: () => ({})
			},
			size: {
				default: null,
				parseHTML: (element) =>
					parseSize(element.getAttribute('data-size')),
				renderHTML: (attributes) =>
					typeof attributes.size === 'number'
						? { 'data-size': String(attributes.size) }
						: {}
			},
			mime: {
				default: null,
				parseHTML: (element) => element.getAttribute('data-mime'),
				renderHTML: (attributes) =>
					typeof attributes.mime === 'string' && attributes.mime
						? { 'data-mime': attributes.mime }
						: {}
			},
			// Pixels or `'full'`, and an alignment, as on a video.
			...boxSizeAttributes()
		};
	},

	parseHTML() {
		return [
			{
				// The block as it is written now, and the single link it was
				// written as before.
				tag: `[data-type="${ATTACHMENT_NODE}"]`,
				// Above the default 50: ProseMirror tries mark rules first,
				// and the link mark's `a[href]` would read the block as a link.
				priority: 60,
				getAttrs: (element) => {
					const href = hrefOf(element);
					return href !== null && sanitizeMediaSrc(href) !== null
						? null
						: false;
				}
			}
		];
	},

	renderHTML({ node, HTMLAttributes }) {
		const { attributes, name, size, link } = partsOf(
			node,
			this.options,
			HTMLAttributes
		);
		return [
			'div',
			attributes,
			['span', { class: `${CLASS_NAME}__name` }, name],
			['span', { class: `${CLASS_NAME}__size` }, size],
			['a', link]
		];
	},

	renderText({ node }) {
		return typeof node.attrs.name === 'string' ? node.attrs.name : '';
	},

	addNodeView() {
		return ({ node, HTMLAttributes }) => {
			const { attributes, name, size, link } = partsOf(
				node,
				this.options,
				HTMLAttributes
			);
			// Built by hand rather than through `DOMSerializer`, to keep that
			// import out of the bundle for one box, two spans and a link.
			const document_ = globalThis.document;
			const element = (
				tag: string,
				attrs: Record<string, unknown>,
				text?: string
			) => {
				const created = document_.createElement(tag);
				for (const [key, value] of Object.entries(attrs)) {
					if (value !== undefined && value !== null) {
						created.setAttribute(key, String(value));
					}
				}
				if (text !== undefined) created.textContent = text;
				return created;
			};
			const dom = element('div', attributes);
			const download = element('a', link);
			dom.append(
				element('span', { class: `${CLASS_NAME}__name` }, name),
				element('span', { class: `${CLASS_NAME}__size` }, size),
				download
			);
			return {
				dom,
				// The download button downloads; anywhere else on the block
				// selects it, as for any other block.
				stopEvent: (event: Event) =>
					event.target instanceof globalThis.Node &&
					download.contains(event.target)
			};
		};
	},

	addCommands() {
		return {
			setAttachment:
				(attrs) =>
				({ commands }) => {
					if (sanitizeMediaSrc(attrs.src) === null) return false;
					if (!attrs.name.trim()) return false;
					return commands.insertContent({ type: this.name, attrs });
				}
		};
	}
});
