import { Extension, InputRule, type Extensions } from '@tiptap/core';
import { TableKit } from '@tiptap/extension-table';
import { TaskItem } from '@tiptap/extension-task-item';
import { TaskList } from '@tiptap/extension-task-list';
import { Underline } from '@tiptap/extension-underline';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { StarterKit } from '@tiptap/starter-kit';

import { BlockBackground } from './block-background.js';
import { PastedBlockIds, UniqueID } from './block-ids.js';
import {
	BLOCK_NODE_TYPES,
	HEADING_LEVELS,
	NORMALISATION_META
} from './constants.js';
import { BlockDirection } from './direction.js';
import { FontFamily } from './marks/font-family.js';
import { FontSize } from './marks/font-size.js';
import { Highlight } from './marks/highlight.js';
import { Link } from './marks/link.js';
import { Subscript, Superscript } from './marks/script.js';
import { TextColor } from './marks/text-color.js';
import { MediaResize } from './media-resize.js';
import { Attachment } from './nodes/attachment.js';
import { Audio } from './nodes/audio.js';
import { Callout } from './nodes/callout.js';
import { Column, Columns } from './nodes/columns.js';
import { Details } from './nodes/details.js';
import { Embed } from './nodes/embed.js';
import { Caption, Figure } from './nodes/figure.js';
import { Image } from './nodes/image.js';
import { LinkPreview } from './nodes/link-preview.js';
import { TableOfContents } from './nodes/table-of-contents.js';
import { Video } from './nodes/video.js';
import { PasteNormalizer } from './paste.js';
import { TableAccessibility } from './table-a11y.js';
import { TableCellFormat } from './table-cell-format.js';
import { TableCommands } from './table-commands.js';
import { TableResize } from './table-resize.js';
import { BlockleafTableView } from './table-view.js';
import { TextAlign, TextAlignAttribute } from './text-align.js';
import { UnknownContent } from './unknown-content.js';

export type PresetName = 'minimal' | 'standard';

export { BLOCK_NODE_TYPES } from './constants.js';

/**
 * Block types after which a trailing paragraph is pointless.
 *
 * StarterKit ships `trailingNode` with an empty `notAfter`, which appends an
 * empty paragraph after *every* non-paragraph last block — including a
 * heading. That paragraph is then saved, and the stored document is the
 * product, so the default is not acceptable: a document ending in a heading
 * must not grow a phantom block.
 */
export const TRAILING_NODE_NOT_AFTER = ['paragraph', 'heading'] as const;

const needsTrailingNode = (doc: ProseMirrorNode) => {
	const last = doc.lastChild;
	if (!last) return false;
	return !TRAILING_NODE_NOT_AFTER.includes(
		last.type.name as (typeof TRAILING_NODE_NOT_AFTER)[number]
	);
};

/**
 * Gives the inserted paragraph its block id up front.
 *
 * Without it `UniqueID` notices an id-less block and dispatches its own,
 * untagged transaction to add one — which `onChange` then reports as a user
 * edit, undoing the whole point of tagging the insert.
 */
const trailingNodeAttrs = (editor: {
	extensionManager: { extensions: Array<{ name: string; options: unknown }> };
}): Record<string, unknown> => {
	const uniqueId = editor.extensionManager.extensions.find(
		(extension) => extension.name === 'uniqueID'
	);
	if (!uniqueId) return {};

	const options = uniqueId.options as {
		attributeName?: string;
		generateID?: (context: unknown) => unknown;
	};
	if (typeof options.generateID !== 'function') return {};

	return {
		[options.attributeName ?? 'id']: options.generateID({})
	};
};

/**
 * Applies the trailing-node rule once to the document the editor was *created*
 * with.
 *
 * `trailingNode` only appends from `appendTransaction`, which never runs for
 * the initial document — so a saved document ending in a table opens with
 * nowhere to click after it, which is the whole case the rule exists for.
 */
export const TrailingNodeOnLoad = /* @__PURE__ */ Extension.create({
	name: 'trailingNodeOnLoad',

	onCreate() {
		const { state, view } = this.editor;
		if (!needsTrailingNode(state.doc)) return;

		const paragraph = state.schema.nodes.paragraph;
		if (!paragraph) return;

		view.dispatch(
			state.tr
				.insert(
					state.doc.content.size,
					paragraph.create(trailingNodeAttrs(this.editor))
				)
				// Opening a document is not editing it, and the first Ctrl+Z
				// must not undo something the user never did.
				.setMeta(NORMALISATION_META, true)
				.setMeta('addToHistory', false)
		);
	}
});

/**
 * Global keyboard shortcuts covering nodes that lack default bindings
 * in upstream Tiptap packages.
 */
export const Shortcuts = Extension.create({
	name: 'shortcuts',
	addKeyboardShortcuts() {
		const insertTableAction = () =>
			this.editor.commands.insertTable({
				rows: 3,
				cols: 3,
				withHeaderRow: true
			});

		return {
			'Mod-Shift-9': () => this.editor.commands.toggleTaskList(),
			'Mod-Alt--': () => this.editor.commands.setHorizontalRule(),
			'Mod-Alt-t': insertTableAction,
			'Mod-Alt-T': insertTableAction
		};
	},
	addInputRules() {
		return [
			new InputRule({
				find: /^\s*\|{3}\s$/,
				handler: ({ chain, range }) => {
					chain()
						.deleteRange(range)
						.insertTable({
							rows: 3,
							cols: 3,
							withHeaderRow: true
						})
						.run();
				}
			})
		];
	}
});

/**
 * Creates Tiptap extensions for the requested preset.
 *
 * - `minimal`: Inline and micro-content editing (paragraphs, text, bold, italic,
 *   strike, underline, code, sanitised links, and stable paragraph IDs).
 * - `standard`: Full Notion-style document core per apps/docs/content/docs/schema.mdx (StarterKit with
 *   capped heading levels 1–3, Underline, Link, Highlight, TaskList, TaskItem,
 *   Callout, tables, images, video, audio, files, embeds, link cards, the
 *   table of contents, columns, the text styles, and UniqueID for stable
 *   block IDs).
 */
export const createExtensions = (
	preset: PresetName = 'standard'
): Extensions => {
	if (preset === 'minimal') {
		return [
			StarterKit.configure({
				heading: false,
				bulletList: false,
				orderedList: false,
				listItem: false,
				blockquote: false,
				codeBlock: false,
				horizontalRule: false,
				link: false,
				underline: false
			}),
			Underline,
			Link,
			// In every preset, so no editor drops a stored alignment (F25).
			TextAlignAttribute,
			// And a stored block colour, for the same reason.
			BlockBackground,
			// Each block reads in the direction of its own first letter.
			BlockDirection,
			UniqueID.configure({
				types: ['paragraph']
			}),
			PastedBlockIds,
			PasteNormalizer,
			UnknownContent
		];
	}

	return [
		StarterKit.configure({
			heading: {
				levels: [...HEADING_LEVELS]
			},
			link: false,
			underline: false,
			trailingNode: { notAfter: [...TRAILING_NODE_NOT_AFTER] }
		}),
		Underline,
		Link,
		Highlight,
		TaskList,
		TaskItem.configure({
			nested: true
		}),
		Callout,
		Details,
		Image,
		// In every preset, so no editor drops a stored alignment (F25).
		TextAlignAttribute,
		// A block's background colour; the block menu sets it.
		BlockBackground,
		// Each block reads in the direction of its own first letter, so
		// mixed English and Arabic needs nothing from the host.
		BlockDirection,
		TableKit.configure({
			table: {
				resizable: false,
				// Draws a column with no width at the default width, so a
				// table is as wide as its columns.
				View: BlockleafTableView
			}
		}),
		// Paired with TableKit rather than optional: a table whose header
		// cells carry no `scope` is a table a screen reader cannot read
		// across, and one that cannot scroll is one a narrow screen cuts off.
		TableAccessibility,
		// Column resize by mouse, touch and keyboard, as a spreadsheet does it.
		TableResize,
		// Moving rows and columns.
		TableCommands,
		// A cell's background colour.
		TableCellFormat,
		Figure,
		Caption,
		UniqueID.configure({
			types: [...BLOCK_NODE_TYPES]
		}),
		PastedBlockIds,
		Shortcuts,
		TrailingNodeOnLoad,
		PasteNormalizer,
		// A block from a preset or subpath this editor did not load opens as a
		// placeholder and is saved back exactly as it came in. FC-03.
		UnknownContent,
		// Text styles: alignment's commands, sub- and superscript, colour,
		// font and size.
		Subscript,
		Superscript,
		TextAlign,
		TextColor,
		FontFamily,
		FontSize,
		TableOfContents,
		// Video, audio and a file, and resizing for them and for images.
		Video,
		Audio,
		Attachment,
		MediaResize,
		// Embedded players and link cards.
		Embed,
		LinkPreview,
		// Blocks side by side.
		Columns,
		Column
	];
};

export const presets: Record<PresetName, () => Extensions> = {
	minimal: () => createExtensions('minimal'),
	standard: () => createExtensions('standard')
};
