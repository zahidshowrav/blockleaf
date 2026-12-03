import { Extension } from '@tiptap/core';
import { type Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';

import {
	BLOCK_DIRECTION_EXTENSION_NAME,
	BLOCK_DIRECTION_TYPES,
	LEFT_TO_RIGHT_TYPES
} from './constants.js';

/** Which way a block's text reads. */
export type TextDirection = 'ltr' | 'rtl';

/**
 * The right-to-left scripts: Hebrew, Arabic, Syriac, Thaana, N'Ko and their
 * neighbours, their presentation forms, and the historic and newer scripts
 * written right to left outside the first plane.
 */
const RIGHT_TO_LEFT =
	/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/u;
const LETTER = /\p{L}/u;

/**
 * The direction of a piece of text, from its first letter, the way a
 * browser reads `dir="auto"`. Text with no letter at all, such as `42` or
 * nothing, has none, so it takes the direction around it.
 */
export const textDirection = (text: string): TextDirection | undefined => {
	const letter = LETTER.exec(text);
	if (!letter) return undefined;
	return RIGHT_TO_LEFT.test(letter[0]) ? 'rtl' : 'ltr';
};

const CONTAINERS: ReadonlySet<string> = new Set(BLOCK_DIRECTION_TYPES);
const LEFT_TO_RIGHT: ReadonlySet<string> = new Set(LEFT_TO_RIGHT_TYPES);

/** The first text in a block, in reading order, that settles its direction. */
const firstDirection = (node: ProseMirrorNode): TextDirection | undefined => {
	let found: TextDirection | undefined;
	node.descendants((child) => {
		if (found) return false;
		if (LEFT_TO_RIGHT.has(child.type.name) || child.type.spec.code) {
			return false;
		}
		if (child.isText) found = textDirection(child.text ?? '');
		return !found;
	});
	return found;
};

/**
 * The direction a block is drawn with. A code block or a formula always
 * reads left to right; a text block, and the blocks that hold them, follow
 * their first letter. Anything else has none and takes its parent's.
 */
export const blockDirection = (
	node: ProseMirrorNode
): TextDirection | undefined => {
	if (LEFT_TO_RIGHT.has(node.type.name) || node.type.spec.code) return 'ltr';
	if (node.isTextblock || CONTAINERS.has(node.type.name)) {
		return firstDirection(node);
	}
	return undefined;
};

/**
 * Adds a `dir` for each block in `from`–`to` under `node` that reads the
 * other way from the block around it. `offset` is where `node`'s content
 * starts. A block that agrees with its parent gets nothing, so a document
 * in one language draws no `dir` at all.
 */
const decorate = (
	node: ProseMirrorNode,
	offset: number,
	around: TextDirection,
	from: number,
	to: number,
	out: Decoration[]
) => {
	node.forEach((child, childOffset) => {
		const pos = offset + childOffset;
		const end = pos + child.nodeSize;
		if (end <= from || pos >= to) return;
		const own = blockDirection(child);
		if (own && own !== around) {
			out.push(Decoration.node(pos, end, { dir: own }));
		}
		// Nothing inside a text block takes a direction of its own.
		if (!child.isTextblock && !child.isAtom) {
			decorate(child, pos + 1, own ?? around, from, to, out);
		}
	});
};

const build = (doc: ProseMirrorNode, base: TextDirection) => {
	const out: Decoration[] = [];
	decorate(doc, 0, base, 0, doc.content.size, out);
	return DecorationSet.create(doc, out);
};

/**
 * The part of the new document a transaction touched, as one span. A
 * transaction of many steps, such as a paste that gives ten thousand blocks
 * their ids, is followed step by step, never each step against the rest.
 */
const changedSpan = (tr: Transaction): [number, number] | null => {
	let from = -1;
	let to = -1;
	for (const map of tr.mapping.maps) {
		if (from !== -1) {
			from = map.map(from, -1);
			to = map.map(to, 1);
		}
		map.forEach((_oldFrom, _oldTo, newFrom, newTo) => {
			from = from === -1 ? newFrom : Math.min(from, newFrom);
			to = Math.max(to, newTo);
		});
	}
	if (from === -1) return null;
	return [from, to];
};

/**
 * The top-level blocks a span touches, whole. A change to a list's first
 * item can turn the list, and with it whether each other item needs a `dir`
 * of its own, so the whole block is read again.
 */
const wholeBlocks = (
	doc: ProseMirrorNode,
	[from, to]: [number, number]
): [number, number] => {
	const size = doc.content.size;
	const $from = doc.resolve(Math.max(0, Math.min(from, size)));
	const $to = doc.resolve(Math.max(0, Math.min(to, size)));
	return [
		$from.depth > 0 ? $from.before(1) : Math.max(0, $from.pos - 1),
		$to.depth > 0 ? $to.after(1) : Math.min(size, $to.pos + 1)
	];
};

/**
 * The direction an element is laid out in: from the nearest `dir`
 * attribute, or its style when there is none. A menu mounted on the page's
 * body reads it from the editor, which may differ from the page's own.
 */
export const elementDirection = (element: Element): TextDirection => {
	const attribute = element.closest('[dir]')?.getAttribute('dir');
	if (attribute === 'rtl' || attribute === 'ltr') return attribute;
	return getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr';
};

interface BlockDirectionState {
	/** The editor's own direction, which a block is compared with. */
	base: TextDirection;
	decorations: DecorationSet;
}

const blockDirectionKey = new PluginKey<BlockDirectionState>(
	BLOCK_DIRECTION_EXTENSION_NAME
);

/**
 * Reads the editor's direction again, and redraws every block if it has
 * changed: after `dir` changes on the editor or the page. The editor does
 * this itself after each change to the document.
 */
export const syncBlockDirection = (view: EditorView) => {
	const state = blockDirectionKey.getState(view.state);
	if (!state || view.isDestroyed) return;
	const base = elementDirection(view.dom);
	if (base !== state.base) {
		view.dispatch(
			view.state.tr
				.setMeta(blockDirectionKey, base)
				.setMeta('addToHistory', false)
		);
	}
};

/**
 * Gives each block the direction of its own first letter. An Arabic
 * paragraph in an English document reads right to left, with its list
 * marker or quote bar on the right, and an English one in a right-to-left
 * document reads left to right. A block with no letter yet, such as an
 * empty line, takes the direction around it, so the caret starts on the
 * side the writer expects.
 *
 * A block gets a `dir` attribute only when it reads the other way from the
 * block around it, the editor's own direction at the top. A document in
 * one language carries none, and costs nothing to draw.
 *
 * Nothing is stored: the attribute is drawn from the text each time, so a
 * document reads the same in an editor without this extension.
 */
export const BlockDirection = /* @__PURE__ */ Extension.create({
	name: BLOCK_DIRECTION_EXTENSION_NAME,

	addProseMirrorPlugins() {
		return [
			new Plugin<BlockDirectionState>({
				key: blockDirectionKey,
				state: {
					init: (_config, state) => ({
						base: 'ltr',
						decorations: build(state.doc, 'ltr')
					}),
					apply: (tr, value) => {
						const base = tr.getMeta(blockDirectionKey) as
							TextDirection | undefined;
						if (base && base !== value.base) {
							return { base, decorations: build(tr.doc, base) };
						}
						if (!tr.docChanged) return value;

						const mapped = value.decorations.map(
							tr.mapping,
							tr.doc
						);
						const span = changedSpan(tr);
						if (!span) return { ...value, decorations: mapped };
						const [from, to] = wholeBlocks(tr.doc, span);
						const stale = mapped
							.find(from, to)
							.filter(
								(each) => each.from >= from && each.to <= to
							);
						const fresh: Decoration[] = [];
						decorate(tr.doc, 0, value.base, from, to, fresh);
						return {
							...value,
							decorations: mapped.remove(stale).add(tr.doc, fresh)
						};
					}
				},
				props: {
					decorations: (state) =>
						blockDirectionKey.getState(state)?.decorations
				},
				view: (view) => {
					// The editor is usually put on the page after it is made,
					// so its direction is known only then.
					let timer: ReturnType<typeof setTimeout> | undefined =
						setTimeout(() => syncBlockDirection(view));
					return {
						update: (next, previous) => {
							if (next.state.doc === previous.doc) return;
							clearTimeout(timer);
							// Not from inside an update: a dispatch there would
							// start another before this one has finished.
							timer = setTimeout(() => syncBlockDirection(next));
						},
						destroy: () => clearTimeout(timer)
					};
				}
			})
		];
	}
});
