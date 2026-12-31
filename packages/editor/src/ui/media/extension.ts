import { Extension } from '@tiptap/core';

import { createMediaActions, selectedMediaType } from './actions.js';
import { createRenamePanel, createReplacePanel } from './panels.js';
import {
	ATTACHMENT_NODE,
	AUDIO_NODE,
	EMBED_NODE,
	LINK_PREVIEW_NODE,
	MEDIA_MENU_EXTENSION_NAME,
	VIDEO_NODE
} from '../../core/constants.js';
import { defaultLabels, type ResolvedLabels } from '../../core/labels.js';
import { createMenuExtension } from '../bubble-menu/extension.js';
import {
	resolveBubbleActions,
	type BubbleAction,
	type BubbleMenuShouldShow
} from '../bubble-menu/index.js';

export const MEDIA_MENU_PLUGIN_KEY = 'blockleafMediaMenu';

const MEDIA_TYPES: ReadonlySet<string> = new Set([
	VIDEO_NODE,
	AUDIO_NODE,
	ATTACHMENT_NODE,
	EMBED_NODE,
	LINK_PREVIEW_NODE
]);

/** Shown for a selected video, audio clip, file, embed or link card. */
export const mediaMenuShouldShow: BubbleMenuShouldShow = ({ editor }) =>
	editor.isEditable && MEDIA_TYPES.has(selectedMediaType(editor) ?? '');

export type MediaMenuOptions = {
	actions?: BubbleAction[] | ((defaults: BubbleAction[]) => BubbleAction[]);
	/** The resolved label set. Defaults to English. */
	labels: ResolvedLabels;
	/**
	 * `false` keeps the name in the list but adds no toolbar, so
	 * `BlockleafEditor` does not add its own. Defaults to `true`.
	 */
	enabled: boolean;
};

/**
 * The media toolbar, another bubble menu instance like the image menu.
 * Built in `addExtensions`, like the caption toolbar, so its actions follow
 * the labels `BlockleafEditor` hands it.
 */
export const MediaMenu = /* @__PURE__ */ Extension.create<MediaMenuOptions>({
	name: MEDIA_MENU_EXTENSION_NAME,

	addOptions() {
		return {
			actions: undefined,
			labels: defaultLabels,
			enabled: true
		};
	},

	addExtensions() {
		const { labels, actions, enabled } = this.options;
		if (!enabled) return [];
		return [
			createMenuExtension({
				actions: resolveBubbleActions(
					actions,
					createMediaActions(labels.media)
				),
				labels,
				link: false,
				panel: [createReplacePanel(labels), createRenamePanel(labels)],
				label: labels.media.toolbar,
				pluginKey: MEDIA_MENU_PLUGIN_KEY,
				shouldShow: mediaMenuShouldShow
			}).extend({ name: 'mediaMenuToolbar' })
		];
	}
});

export const createMediaMenu = (options: Partial<MediaMenuOptions> = {}) =>
	MediaMenu.configure(options);
