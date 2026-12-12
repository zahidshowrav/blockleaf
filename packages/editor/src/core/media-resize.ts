import { Extension } from '@tiptap/core';
import { type Node as ProseMirrorNode } from '@tiptap/pm/model';
import {
	NodeSelection,
	Plugin,
	PluginKey,
	type EditorState,
	type PluginView
} from '@tiptap/pm/state';
import { type EditorView } from '@tiptap/pm/view';

import {
	ATTACHMENT_NODE,
	AUDIO_NODE,
	EMBED_NODE,
	LINK_PREVIEW_NODE,
	MEDIA_RESIZE_EXTENSION_NAME,
	VIDEO_NODE
} from './constants.js';
import {
	MAX_EMBED_HEIGHT,
	MIN_EMBED_HEIGHT,
	embedHasFreeHeight,
	readEmbedHeight
} from './embed-providers.js';
import { FULL_WIDTH, readMediaWidth, type MediaWidth } from './media-width.js';

/** The blocks a resize applies to. */
const RESIZABLE: ReadonlySet<string> = new Set([
	'image',
	VIDEO_NODE,
	EMBED_NODE,
	AUDIO_NODE,
	ATTACHMENT_NODE,
	LINK_PREVIEW_NODE
]);

/** Narrower than this and a picture stops being one. */
export const MIN_MEDIA_WIDTH = 64;

/** How far one press of the resize shortcut moves, as a share of the page. */
const KEY_STEP = 0.1;

/** How far one press of the height shortcut moves, in pixels. */
const HEIGHT_STEP = 50;

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		mediaResize: {
			/**
			 * Sets the selected media block's width: pixels, `'full'`,
			 * or `null` for its own size. Pixels are kept to at least
			 * 64, or more for audio and files.
			 */
			setMediaWidth: (width: MediaWidth | null) => ReturnType;
			/** Full width on the selected media block, or back off it. */
			toggleMediaFullWidth: () => ReturnType;
			/**
			 * Sets the selected embed's height in pixels, kept from 120
			 * to 2000, or `null` for the provider's own height. False for
			 * a video player, which keeps its shape.
			 */
			setMediaHeight: (height: number | null) => ReturnType;
		};
	}
}

/** The selected resizable block, and where it is. */
const selectedMedia = (
	state: EditorState
): { node: ProseMirrorNode; pos: number } | null => {
	const { selection } = state;
	if (!(selection instanceof NodeSelection)) return null;
	return RESIZABLE.has(selection.node.type.name)
		? { node: selection.node, pos: selection.from }
		: null;
};

/** The width a picture can grow to: the editor's own content box. */
const pageWidth = (view: EditorView): number => {
	const style = view.dom.ownerDocument.defaultView?.getComputedStyle(
		view.dom
	);
	const padding =
		(Number.parseFloat(style?.paddingLeft ?? '0') || 0) +
		(Number.parseFloat(style?.paddingRight ?? '0') || 0);
	return Math.max(MIN_MEDIA_WIDTH, view.dom.clientWidth - padding);
};

/**
 * The narrowest each block may be. A player's controls and a file's name
 * stop fitting well before a picture stops being one.
 */
const MIN_WIDTH: Readonly<Record<string, number>> = {
	[AUDIO_NODE]: 240,
	[ATTACHMENT_NODE]: 200,
	[LINK_PREVIEW_NODE]: 240
};

const minWidthOf = (type: string) => MIN_WIDTH[type] ?? MIN_MEDIA_WIDTH;

const clamp = (width: number, max: number, min = MIN_MEDIA_WIDTH) =>
	Math.round(Math.min(Math.max(width, min), max));

/** Whether a block's height can change: an embed that is not a video. */
const hasFreeHeight = (node: ProseMirrorNode) =>
	node.type.name === EMBED_NODE && embedHasFreeHeight(node.attrs.src);

/**
 * The handles drawn over a selected image or video: one on each side edge,
 * none on the top or bottom, because only the width may change.
 *
 * An overlay rather than a node view, so the image keeps the exact markup
 * it has without resizing, and with it every stylesheet and selector
 * written against that markup.
 */
class ResizeView implements PluginView {
	private readonly element: HTMLElement;
	private readonly container: HTMLElement;
	private view: EditorView;
	/** Set while a handle is being dragged. */
	private drag: {
		target: HTMLElement;
		pos: number;
		/** `width` for the side handles, `height` for the bottom one. */
		attribute: 'width' | 'height';
		startX: number;
		startY: number;
		startWidth: number;
		startHeight: number;
		/** The inline height the block had, put back after the drag. */
		startStyle: string;
		/** -1 for the left handle, 1 for the right one. */
		direction: number;
		/** 2 for a centred picture, which grows on both sides at once. */
		factor: number;
		/** The narrowest this block may be. */
		min: number;
		width: number;
		height: number;
	} | null = null;

	constructor(view: EditorView) {
		this.view = view;
		const document_ = view.dom.ownerDocument;
		this.container =
			(view.dom.closest('.blockleaf-editor') as HTMLElement | null) ??
			(view.dom.parentElement as HTMLElement);

		this.element = document_.createElement('div');
		this.element.className = 'blockleaf-resize';
		// Pointer only: the keyboard has the shortcuts and the toolbar's full
		// width button, so the handles are not announced or focusable.
		this.element.setAttribute('aria-hidden', 'true');
		this.element.hidden = true;
		for (const side of ['left', 'right', 'bottom'] as const) {
			const handle = document_.createElement('div');
			handle.className = 'blockleaf-resize__handle';
			handle.dataset.side = side;
			handle.addEventListener('pointerdown', (event) =>
				this.start(event, side === 'left' ? -1 : 1, side === 'bottom')
			);
			this.element.append(handle);
		}
		// A double click on the bottom handle gives the embed back its
		// provider's own height.
		this.element.lastElementChild?.addEventListener('dblclick', () => {
			const target = this.target();
			if (!target || !hasFreeHeight(target.node)) return;
			const { tr } = this.view.state;
			tr.setNodeAttribute(target.pos, 'height', null);
			tr.setSelection(NodeSelection.create(tr.doc, target.pos));
			this.view.dispatch(tr);
		});
		this.container.append(this.element);
		this.update(view);
	}

	private target(): {
		dom: HTMLElement;
		node: ProseMirrorNode;
		pos: number;
	} | null {
		if (!this.view.editable) return null;
		const media = selectedMedia(this.view.state);
		if (!media) return null;
		const dom = this.view.nodeDOM(media.pos);
		return dom instanceof HTMLElement ? { dom, ...media } : null;
	}

	private place(dom: HTMLElement) {
		const rect = dom.getBoundingClientRect();
		const box = this.container.getBoundingClientRect();
		Object.assign(this.element.style, {
			top: `${rect.top - box.top}px`,
			left: `${rect.left - box.left}px`,
			width: `${rect.width}px`,
			height: `${rect.height}px`
		});
	}

	update(view: EditorView) {
		this.view = view;
		if (this.drag) return;
		const target = this.target();
		this.element.hidden = !target;
		if (!target) return;
		this.place(target.dom);
		if (hasFreeHeight(target.node)) this.element.dataset.height = 'true';
		else delete this.element.dataset.height;
	}

	private start(event: PointerEvent, direction: number, vertical: boolean) {
		const target = this.target();
		if (!target || event.button !== 0) return;
		if (vertical && !hasFreeHeight(target.node)) return;
		event.preventDefault();
		const handle = event.currentTarget as HTMLElement;
		handle.setPointerCapture?.(event.pointerId);
		const { width, height } = target.dom.getBoundingClientRect();
		this.drag = {
			target: target.dom,
			pos: target.pos,
			attribute: vertical ? 'height' : 'width',
			startX: event.clientX,
			startY: event.clientY,
			startWidth: width,
			startHeight: height,
			startStyle: target.dom.style.height,
			direction,
			factor: target.node.attrs.align === 'center' ? 2 : 1,
			min: minWidthOf(target.node.type.name),
			width,
			height
		};
		this.element.dataset.resizing = 'true';
		handle.addEventListener('pointermove', this.move);
		handle.addEventListener('pointerup', this.end);
		handle.addEventListener('pointercancel', this.end);
	}

	private move = (event: PointerEvent) => {
		const drag = this.drag;
		if (!drag) return;
		if (drag.attribute === 'height') {
			drag.height = Math.round(
				Math.min(
					Math.max(
						drag.startHeight + event.clientY - drag.startY,
						MIN_EMBED_HEIGHT
					),
					MAX_EMBED_HEIGHT
				)
			);
			drag.target.style.height = `${drag.height}px`;
			this.place(drag.target);
			return;
		}
		const moved = (event.clientX - drag.startX) * drag.direction;
		drag.width = clamp(
			drag.startWidth + moved * drag.factor,
			pageWidth(this.view),
			drag.min
		);
		// Shown straight away, stored once on release: one undo step and one
		// `onChange` per drag, not one per pixel.
		drag.target.style.width = `${drag.width}px`;
		this.place(drag.target);
	};

	private end = (event: PointerEvent) => {
		const drag = this.drag;
		const handle = event.currentTarget as HTMLElement;
		handle.removeEventListener('pointermove', this.move);
		handle.removeEventListener('pointerup', this.end);
		handle.removeEventListener('pointercancel', this.end);
		delete this.element.dataset.resizing;
		this.drag = null;
		if (!drag) return;
		drag.target.style.removeProperty('width');
		drag.target.style.height = drag.startStyle;
		const value = drag.attribute === 'height' ? drag.height : drag.width;
		const start =
			drag.attribute === 'height' ? drag.startHeight : drag.startWidth;
		if (event.type === 'pointerup' && value !== start) {
			const { state } = this.view;
			const node = state.doc.nodeAt(drag.pos);
			if (node && RESIZABLE.has(node.type.name)) {
				const tr = state.tr.setNodeAttribute(
					drag.pos,
					drag.attribute,
					value
				);
				tr.setSelection(NodeSelection.create(tr.doc, drag.pos));
				this.view.dispatch(tr);
			}
		}
		this.update(this.view);
	};

	destroy() {
		this.element.remove();
	}
}

/**
 * Resizing for images, videos, audio, files and embeds, in the standard
 * preset: a handle on each side of a selected one, the
 * width only, with the height following the picture's own shape. And full
 * width, a named value rather than a pixel count.
 *
 * `Alt-Shift-ArrowLeft` and `Alt-Shift-ArrowRight` narrow and widen a
 * selected one by a tenth of the page, for a keyboard. An embed that is not
 * a video player also has a handle on its bottom edge for its height, and
 * `Alt-Shift-ArrowUp` and `Alt-Shift-ArrowDown` make it 50 pixels shorter
 * or taller.
 */
export const MediaResize = /* @__PURE__ */ Extension.create({
	name: MEDIA_RESIZE_EXTENSION_NAME,

	addCommands() {
		return {
			setMediaWidth:
				(width) =>
				({ state, tr, dispatch }) => {
					const media = selectedMedia(state);
					if (!media) return false;
					const value =
						width === null || width === FULL_WIDTH
							? width
							: readMediaWidth(
									Math.max(
										width,
										minWidthOf(media.node.type.name)
									)
								);
					if (width !== null && value === null) return false;
					if (dispatch) {
						tr.setNodeAttribute(media.pos, 'width', value);
						tr.setSelection(
							NodeSelection.create(tr.doc, media.pos)
						);
					}
					return true;
				},
			setMediaHeight:
				(height) =>
				({ state, tr, dispatch }) => {
					const media = selectedMedia(state);
					if (!media || !hasFreeHeight(media.node)) return false;
					const value =
						height === null ? null : readEmbedHeight(height);
					if (height !== null && value === null) return false;
					if (dispatch) {
						tr.setNodeAttribute(media.pos, 'height', value);
						tr.setSelection(
							NodeSelection.create(tr.doc, media.pos)
						);
					}
					return true;
				},
			toggleMediaFullWidth:
				() =>
				({ state, commands }) => {
					const media = selectedMedia(state);
					if (!media) return false;
					return commands.setMediaWidth(
						media.node.attrs.width === FULL_WIDTH
							? null
							: FULL_WIDTH
					);
				}
		};
	},

	addKeyboardShortcuts() {
		const step = (direction: number) => () => {
			const { view, state } = this.editor;
			const media = selectedMedia(state);
			if (!media) return false;
			const dom = view.nodeDOM(media.pos);
			const page = pageWidth(view);
			const current =
				dom instanceof HTMLElement &&
				dom.getBoundingClientRect().width > 0
					? dom.getBoundingClientRect().width
					: page;
			return this.editor.commands.setMediaWidth(
				clamp(current + direction * page * KEY_STEP, page)
			);
		};
		const stepHeight = (direction: number) => () => {
			const { view, state } = this.editor;
			const media = selectedMedia(state);
			if (!media || !hasFreeHeight(media.node)) return false;
			const dom = view.nodeDOM(media.pos);
			const current =
				readEmbedHeight(media.node.attrs.height) ??
				(dom instanceof HTMLElement
					? dom.getBoundingClientRect().height
					: 0);
			return this.editor.commands.setMediaHeight(
				Math.max(current, MIN_EMBED_HEIGHT) + direction * HEIGHT_STEP
			);
		};
		return {
			'Alt-Shift-ArrowLeft': step(-1),
			'Alt-Shift-ArrowRight': step(1),
			'Alt-Shift-ArrowUp': stepHeight(-1),
			'Alt-Shift-ArrowDown': stepHeight(1)
		};
	},

	addProseMirrorPlugins() {
		return [
			new Plugin({
				key: new PluginKey('blockleafMediaResize'),
				view: (view) => new ResizeView(view)
			})
		];
	}
});
