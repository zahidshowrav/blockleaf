import type { Editor } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

/**
 * Selects a player's block on a press, while editing. The browser keeps
 * presses on a player's own controls, and a frame keeps them for its page,
 * so neither reaches the editor and the block could not be selected again
 * by a click. The stylesheet lets presses through an unselected player
 * instead, and this selects the block whose player is under the pointer.
 * Once selected, the player can be used.
 *
 * `selector` matches the players, and `name` keys the plugin.
 */
export const playerPressPlugin = (
	editor: Editor,
	name: string,
	selector: string
) =>
	new Plugin({
		key: new PluginKey(name),
		props: {
			handleDOMEvents: {
				mousedown: (view, event) => {
					if (!view.editable || event.button !== 0) return false;
					const players = view.dom.querySelectorAll<HTMLElement>(
						`:is(${selector}):not(.ProseMirror-selectednode)`
					);
					for (const player of players) {
						const box = player.getBoundingClientRect();
						if (
							event.clientX < box.left ||
							event.clientX > box.right ||
							event.clientY < box.top ||
							event.clientY > box.bottom
						) {
							continue;
						}
						event.preventDefault();
						editor
							.chain()
							.focus()
							.setNodeSelection(view.posAtDOM(player, 0))
							.run();
						return true;
					}
					return false;
				}
			}
		}
	});
