import { Extension, type Editor } from '@tiptap/core';
import { BubbleMenuPlugin } from '@tiptap/extension-bubble-menu';
import { ReactRenderer } from '@tiptap/react';

import { createBubbleActions, resolveBubbleActions } from './actions.js';
import { BubbleMenu } from './bubble-menu.js';
import type {
	BubbleMenuOptions,
	BubbleMenuProps,
	BubbleMenuShouldShow
} from './types.js';
import { defaultLabels } from '../../core/labels.js';

export const BUBBLE_MENU_PLUGIN_KEY = 'blockleafBubbleMenu';

type BubbleMenuStorage = {
	renderer: ReactRenderer<unknown, BubbleMenuProps> | null;
	openLinkRequest: number;
	focusRequest: number;
	/** Set while a shrunk panel stays below what it is about. */
	keepBelow: boolean;
};

/** A text selection, and not a cell selection: the text toolbar's. */
const defaultPrepareFocus = (editor: Editor): boolean => {
	const { selection } = editor.state;
	return !selection.empty && !('$anchorCell' in selection);
};

/**
 * Shown for a non-empty text selection in an editable document, except inside
 * a code block — where none of these marks can apply, so a toolbar offering
 * them would be lying.
 */
const defaultShouldShow: BubbleMenuShouldShow = ({
	editor,
	state,
	from,
	to
}) => {
	if (!editor.isEditable) return false;
	if (from === to) return false;
	if (editor.isActive('codeBlock')) return false;

	// A cell selection belongs to the cell menu (CH-08). Two toolbars
	// fighting over the same selection is worse than either of them.
	// Shape-checked rather than `instanceof CellSelection` — see
	// `isCellSelection` for why that import is not worth its weight.
	if ('$anchorCell' in state.selection) return false;

	// An empty-but-not-collapsed range (a selected image, a gap) has no text
	// to format.
	return state.doc.textBetween(from, to, ' ').trim().length > 0;
};

/**
 * The menu every toolbar is an instance of: text, cell, image, media and
 * caption. It has no panels of its own beyond the link editor.
 */
export const MenuExtension =
	/* @__PURE__ */ Extension.create<BubbleMenuOptions>({
		name: 'bubbleMenu',

		// Above the Link mark's own `Mod-k`, so the toolbar's link editor wins
		// over `toggleLink({ href: 'https://' })` when the chrome is present.
		priority: 200,

		addOptions() {
			return {
				actions: undefined,
				labels: undefined,
				link: true,
				panel: undefined,
				textPanels: undefined,
				label: undefined,
				pluginKey: BUBBLE_MENU_PLUGIN_KEY,
				updateDelay: undefined,
				shouldShow: undefined,
				appendTo: undefined,
				offset: undefined,
				prepareFocus: undefined
			};
		},

		addStorage(): BubbleMenuStorage {
			return {
				renderer: null,
				openLinkRequest: 0,
				focusRequest: 0,
				keepBelow: false
			};
		},

		addKeyboardShortcuts() {
			const openLinkEditor = () => {
				if (this.options.link === false) {
					return false;
				}

				const storage = this.storage as BubbleMenuStorage;
				if (this.editor.state.selection.empty) {
					return false;
				}
				if (!storage.renderer) {
					return false;
				}

				storage.openLinkRequest += 1;
				storage.renderer.updateProps({
					openLinkRequest: storage.openLinkRequest
				});
				return true;
			};

			/**
			 * `Alt+F10` is the usual key for "go to the toolbar" in an
			 * editor. Without it the toolbar is reachable only by `Tab`,
			 * which inside a table moves between cells instead.
			 */
			const focusToolbar = () => {
				const storage = this.storage as BubbleMenuStorage;
				if (!storage.renderer || !this.editor.isEditable) return false;
				const prepare =
					this.options.prepareFocus ?? defaultPrepareFocus;
				if (!prepare(this.editor)) return false;
				storage.focusRequest += 1;
				storage.renderer.updateProps({
					focusRequest: storage.focusRequest
				});
				return true;
			};

			return {
				'Mod-k': openLinkEditor,
				'Mod-K': openLinkEditor,
				'Alt-F10': focusToolbar
			};
		},

		addProseMirrorPlugins() {
			const storage = this.storage as BubbleMenuStorage;
			const labels = this.options.labels ?? defaultLabels;
			const actions = resolveBubbleActions(
				this.options.actions,
				createBubbleActions(labels.bubbleMenu)
			);
			const link = this.options.link !== false;

			const renderer = new ReactRenderer<unknown, BubbleMenuProps>(
				BubbleMenu,
				{
					editor: this.editor,
					// Positioned, and stacked above the table handles.
					className: 'blockleaf-bubble-menu-root',
					props: {
						editor: this.editor,
						actions,
						labels,
						link,
						panel: this.options.panel,
						textPanels: this.options.textPanels,
						label: this.options.label,
						openLinkRequest: 0,
						focusRequest: 0
					}
				}
			);
			storage.renderer = renderer;
			const pluginKey = this.options.pluginKey ?? BUBBLE_MENU_PLUGIN_KEY;
			const element = renderer.element as HTMLElement;

			// A panel is a different size from the toolbar it replaces, so the
			// menu is placed again whenever its size changes; otherwise it
			// keeps the toolbar's position and lands off to one side.
			//
			// A menu that shrinks stays on the side it was on. A panel moved
			// below a block because it did not fit above would otherwise jump
			// back up when a shorter tab opens, away from the pointer.
			if (typeof ResizeObserver !== 'undefined') {
				let lastHeight = 0;
				new ResizeObserver(() => {
					const { view } = this.editor;
					const height = element.offsetHeight;
					const shrank = height < lastHeight;
					lastHeight = height;
					if (
						view.isDestroyed ||
						element.style.visibility !== 'visible'
					)
						return;
					storage.keepBelow =
						shrank &&
						element.getBoundingClientRect().top >
							view.coordsAtPos(view.state.selection.from).top;
					view.dispatch(
						view.state.tr
							.setMeta(pluginKey, 'updatePosition')
							.setMeta('addToHistory', false)
					);
				}).observe(element);
			}

			return [
				BubbleMenuPlugin({
					editor: this.editor,
					element,
					pluginKey,
					updateDelay: this.options.updateDelay,
					shouldShow: this.options.shouldShow ?? defaultShouldShow,
					appendTo: this.options.appendTo,
					options: {
						placement: 'top',
						offset: this.options.offset ?? 8,
						// Rules out the space above while the menu keeps
						// to the side below, so the flip lands there.
						flip: () => ({
							padding: storage.keepBelow ? { top: 1e9 } : 0
						}),
						shift: { padding: 8 }
					}
				})
			];
		},

		onSelectionUpdate() {
			(this.storage as BubbleMenuStorage).keepBelow = false;
		},

		onDestroy() {
			const storage = this.storage as BubbleMenuStorage;
			storage.renderer?.destroy();
			storage.renderer = null;
		}
	});

export const createMenuExtension = (options: BubbleMenuOptions = {}) =>
	MenuExtension.configure(options);
