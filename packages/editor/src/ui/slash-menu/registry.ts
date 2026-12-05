import type { Editor } from '@tiptap/core';

import { ColumnsPicker } from './columns-picker.js';
import { EmojiSlot } from './emoji-slot.js';
import { GridPicker } from './grid-picker.js';
import {
	BulletListIcon,
	CalloutIcon,
	CodeIcon,
	DividerIcon,
	EmbedIcon,
	EmojiIcon,
	LinkPreviewIcon,
	MathIcon,
	ColumnsIcon,
	Heading1Icon,
	Heading2Icon,
	Heading3Icon,
	AudioIcon,
	FileIcon,
	ImageIcon,
	VideoIcon,
	OrderedListIcon,
	QuoteIcon,
	TableIcon,
	TableOfContentsIcon,
	TaskListIcon,
	TextIcon,
	ToggleIcon
} from './icons.js';
import { createMediaPicker } from './media-picker.js';
import type { SlashCommand } from './types.js';
import { createUrlPicker } from './url-picker.js';
import {
	ATTACHMENT_NODE,
	AUDIO_NODE,
	DETAILS_NODE,
	EMBED_NODE,
	LINK_PREVIEW_NODE,
	MATH_BLOCK_NODE,
	COLUMNS_NODE,
	EMOJI_EXTENSION_NAME,
	TABLE_OF_CONTENTS_NODE,
	UPLOAD_EXTENSION_NAME,
	VIDEO_NODE
} from '../../core/constants.js';
// Types only: the command comes from `@blockleaf/editor/layout`.
import type {} from '../../core/nodes/columns.js';
import {
	defaultLabels,
	type BlockTypeLabels,
	type SlashMenuLabels
} from '../../core/labels.js';
import {
	canInsertMediaLink,
	insertMediaLink,
	mediaKindOf
} from '../../core/media-link.js';

/** The block a link to a media file goes into, where the editor has it. */
const mediaLinkKind = (editor: Editor, url: string) => {
	const kind = mediaKindOf(url);
	return kind && canInsertMediaLink(editor, kind, url) ? kind : null;
};

/**
 * The address field for an embed. It asks the command whether it can embed
 * the address, so the provider list stays out of this bundle. A link to an
 * image, video, audio clip or file becomes that block instead of a frame:
 * those tags show the file without running the other site's page.
 */
const EmbedPicker = /* @__PURE__ */ createUrlPicker({
	strings: (labels) => ({
		...labels.embeds,
		invalid: labels.embeds.unsupported
	}),
	canInsert: (editor, url) =>
		editor.can().setEmbed({ src: url }) ||
		mediaLinkKind(editor, url) !== null,
	insert: (editor, url) => {
		if (editor.chain().focus().setEmbed({ src: url }).run()) return;
		const kind = mediaLinkKind(editor, url);
		if (kind) insertMediaLink(editor, kind, url);
	}
});

/** The address field for a link preview card. */
const LinkPreviewPicker = /* @__PURE__ */ createUrlPicker({
	strings: (labels) => ({
		address: labels.embeds.previewAddress,
		placeholder: labels.embeds.previewPlaceholder,
		insert: labels.embeds.previewInsert,
		invalid: labels.embeds.previewInvalid
	}),
	canInsert: (editor, url) => editor.can().setLinkPreview({ url }),
	insert: (editor, url) => {
		editor.chain().focus().setLinkPreview({ url }).run();
	}
});

/**
 * The Upload and Embed popups, made once so the list can be rebuilt with
 * new labels without remounting an open one.
 */
const ImagePicker = /* @__PURE__ */ createMediaPicker('image', ['image/*']);
const MEDIA_PICKERS = {
	video: /* @__PURE__ */ createMediaPicker('video', ['video/*']),
	audio: /* @__PURE__ */ createMediaPicker('audio', ['audio/*']),
	file: /* @__PURE__ */ createMediaPicker('file', ['*/*'])
};

const hasUpload = (editor: Editor) =>
	editor.extensionManager.extensions.some(
		(extension) => extension.name === UPLOAD_EXTENSION_NAME
	);

/**
 * Opens the Upload and Embed popup, or, where a host's own slash menu has
 * no room for pickers, the device's file picker.
 */
const uploadOrFocus = (accept: string[]) => (editor: Editor) => {
	if (hasUpload(editor))
		editor.chain().focus().openUploadPicker(accept).run();
	else editor.commands.focus();
};

/**
 * An item for one media block: a popup to upload a file of that kind or
 * embed one by its address. Only where `@blockleaf/editor/media` added the
 * block; without an upload adapter the popup has only the Embed tab.
 */
const media = (
	id: 'video' | 'audio' | 'file',
	node: string,
	accept: string[],
	keywords: string[],
	icon: SlashCommand['icon'],
	blockTypes: BlockTypeLabels,
	labels: SlashMenuLabels
): SlashCommand => ({
	id,
	title: blockTypes[id],
	description: labels.descriptions[id],
	aliases: [id],
	group: labels.groups.advanced,
	icon,
	keywords,
	isAvailable: (editor) => editor.schema.nodes[node] !== undefined,
	picker: MEDIA_PICKERS[id],
	run: uploadOrFocus(accept)
});

/**
 * The default command list, built against a label set.
 *
 * Titles come from `blockTypes` rather than from the slash menu's own
 * labels, because the block menu's "Turn into" group names the same blocks
 * and nobody should have to translate `Heading 1` twice.
 */
export const createSlashCommands = (
	labels: SlashMenuLabels = defaultLabels.slashMenu,
	blockTypes: BlockTypeLabels = defaultLabels.blockTypes
): SlashCommand[] => [
	{
		id: 'paragraph',
		title: blockTypes['paragraph'],
		description: labels.descriptions['paragraph'],
		aliases: ['p', 'text', 'normal'],
		group: labels.groups.basic,
		icon: TextIcon,
		keywords: ['paragraph', 'text', 'plain'],
		run: (editor) => editor.chain().focus().setParagraph().run()
	},
	{
		id: 'heading-1',
		title: blockTypes['heading-1'],
		description: labels.descriptions['heading-1'],
		aliases: ['h1', '#'],
		group: labels.groups.headings,
		icon: Heading1Icon,
		keywords: ['h1', 'heading', 'title', 'large'],
		run: (editor) => editor.chain().focus().setHeading({ level: 1 }).run()
	},
	{
		id: 'heading-2',
		title: blockTypes['heading-2'],
		description: labels.descriptions['heading-2'],
		aliases: ['h2', '##'],
		group: labels.groups.headings,
		icon: Heading2Icon,
		keywords: ['h2', 'heading', 'subtitle', 'medium'],
		run: (editor) => editor.chain().focus().setHeading({ level: 2 }).run()
	},
	{
		id: 'heading-3',
		title: blockTypes['heading-3'],
		description: labels.descriptions['heading-3'],
		aliases: ['h3', '###'],
		group: labels.groups.headings,
		icon: Heading3Icon,
		keywords: ['h3', 'heading', 'subheading', 'small'],
		run: (editor) => editor.chain().focus().setHeading({ level: 3 }).run()
	},
	{
		id: 'bullet-list',
		title: blockTypes['bullet-list'],
		description: labels.descriptions['bullet-list'],
		aliases: ['ul', 'bullet', '-'],
		group: labels.groups.lists,
		icon: BulletListIcon,
		keywords: ['bullet', 'list', 'unordered'],
		run: (editor) => editor.chain().focus().toggleBulletList().run()
	},
	{
		id: 'ordered-list',
		title: blockTypes['ordered-list'],
		description: labels.descriptions['ordered-list'],
		aliases: ['ol', 'numbered', '1.'],
		group: labels.groups.lists,
		icon: OrderedListIcon,
		keywords: ['numbered', 'list', 'ordered'],
		run: (editor) => editor.chain().focus().toggleOrderedList().run()
	},
	{
		id: 'task-list',
		title: blockTypes['task-list'],
		description: labels.descriptions['task-list'],
		aliases: ['todo', 'task', 'check', '[]'],
		group: labels.groups.lists,
		icon: TaskListIcon,
		keywords: ['todo', 'task', 'checkbox', 'checklist'],
		run: (editor) => editor.chain().focus().toggleTaskList().run()
	},
	{
		id: 'blockquote',
		title: blockTypes['blockquote'],
		description: labels.descriptions['blockquote'],
		aliases: ['quote', '>'],
		group: labels.groups.basic,
		icon: QuoteIcon,
		keywords: ['quote', 'blockquote', 'citation'],
		run: (editor) => editor.chain().focus().toggleBlockquote().run()
	},
	{
		id: 'code-block',
		title: blockTypes['code-block'],
		description: labels.descriptions['code-block'],
		aliases: ['code', '```'],
		group: labels.groups.basic,
		icon: CodeIcon,
		keywords: ['code', 'codeblock', 'snippet', 'pre'],
		run: (editor) => editor.chain().focus().toggleCodeBlock().run()
	},
	{
		id: 'callout',
		title: blockTypes['callout'],
		description: labels.descriptions['callout'],
		aliases: ['callout', 'box', 'note', ':::'],
		group: labels.groups.basic,
		icon: CalloutIcon,
		keywords: ['callout', 'note', 'box', 'alert', 'info', 'emoji'],
		run: (editor) => editor.chain().focus().toggleCallout().run()
	},
	{
		id: 'toggle',
		title: blockTypes['toggle'],
		description: labels.descriptions['toggle'],
		aliases: ['toggle', 'details', 'collapse', 'expand'],
		group: labels.groups.basic,
		icon: ToggleIcon,
		keywords: ['toggle', 'details', 'collapse', 'expand', 'accordion'],
		// A preset or host extension list without it has no toggle to insert.
		isAvailable: (editor) =>
			editor.schema.nodes[DETAILS_NODE] !== undefined,
		run: (editor) => editor.chain().focus().toggleDetails().run()
	},
	{
		id: 'divider',
		title: blockTypes['divider'],
		description: labels.descriptions['divider'],
		aliases: ['hr', 'divider', '---', 'rule'],
		group: labels.groups.basic,
		icon: DividerIcon,
		keywords: ['divider', 'horizontal', 'rule', 'line', 'separator'],
		run: (editor) => editor.chain().focus().setHorizontalRule().run()
	},
	{
		id: 'table',
		title: blockTypes['table'],
		description: labels.descriptions['table'],
		aliases: ['table', 'grid', '|||'],
		group: labels.groups.advanced,
		icon: TableIcon,
		keywords: ['table', 'grid', 'rows', 'columns'],
		picker: GridPicker,
		// Reachable without the picker: `run` is what a host gets if it
		// renders its own menu, and what `Mod-Alt-T` already does.
		run: (editor) =>
			editor
				.chain()
				.focus()
				.insertTable({ rows: 3, cols: 3, withHeaderRow: true })
				.run()
	},
	{
		id: 'image',
		title: blockTypes['image'],
		description: labels.descriptions['image'],
		aliases: ['image', 'img', 'photo'],
		group: labels.groups.advanced,
		icon: ImageIcon,
		keywords: ['image', 'img', 'photo', 'picture', 'upload', 'media'],
		// Every editor has the image block. Without an upload adapter the
		// popup still embeds an image by its address.
		// Narrowed to images: with `@blockleaf/editor/media` the upload
		// accepts video, audio and any file too, each with its own item.
		picker: ImagePicker,
		run: uploadOrFocus(['image/*'])
	},
	media(
		'video',
		VIDEO_NODE,
		['video/*'],
		['video', 'movie', 'clip', 'film', 'upload', 'media'],
		VideoIcon,
		blockTypes,
		labels
	),
	media(
		'audio',
		AUDIO_NODE,
		['audio/*'],
		['audio', 'sound', 'music', 'voice', 'podcast', 'upload', 'media'],
		AudioIcon,
		blockTypes,
		labels
	),
	media(
		'file',
		ATTACHMENT_NODE,
		['*/*'],
		['file', 'attachment', 'pdf', 'document', 'download', 'upload'],
		FileIcon,
		blockTypes,
		labels
	),
	{
		id: 'embed',
		title: blockTypes.embed,
		description: labels.descriptions.embed,
		aliases: ['embed', 'iframe'],
		group: labels.groups.advanced,
		icon: EmbedIcon,
		keywords: [
			'embed',
			'youtube',
			'vimeo',
			'loom',
			'spotify',
			'codepen',
			'stackblitz',
			'codesandbox',
			'jsfiddle',
			'figma',
			'google',
			'docs',
			'sheets',
			'slides',
			'miro',
			'soundcloud',
			'maps',
			'twitch',
			'drawsql',
			'github',
			'code',
			'design',
			'video',
			'music'
		],
		// Only where `@blockleaf/editor/embeds` added the block.
		isAvailable: (editor) => editor.schema.nodes[EMBED_NODE] !== undefined,
		picker: EmbedPicker,
		// Without the picker there is no address to embed; pasting one on
		// an empty line embeds it.
		run: (editor) => {
			editor.commands.focus();
		}
	},
	{
		id: 'link-preview',
		title: blockTypes['link-preview'],
		description: labels.descriptions['link-preview'],
		aliases: ['bookmark', 'card'],
		group: labels.groups.advanced,
		icon: LinkPreviewIcon,
		keywords: ['link', 'preview', 'bookmark', 'card', 'url', 'web'],
		// Only where `@blockleaf/editor/embeds` added the block.
		isAvailable: (editor) =>
			editor.schema.nodes[LINK_PREVIEW_NODE] !== undefined,
		picker: LinkPreviewPicker,
		run: (editor) => {
			editor.commands.focus();
		}
	},
	{
		id: 'table-of-contents',
		title: blockTypes['table-of-contents'],
		description: labels.descriptions['table-of-contents'],
		aliases: ['toc', 'contents', 'outline'],
		group: labels.groups.advanced,
		icon: TableOfContentsIcon,
		keywords: ['table', 'contents', 'toc', 'outline', 'headings', 'index'],
		// Only where `@blockleaf/editor/toc` added the block.
		isAvailable: (editor) =>
			editor.schema.nodes[TABLE_OF_CONTENTS_NODE] !== undefined,
		run: (editor) => editor.chain().focus().insertTableOfContents().run()
	},
	{
		id: 'math',
		title: blockTypes.math,
		description: labels.descriptions.math,
		aliases: ['equation', 'formula', 'latex'],
		group: labels.groups.advanced,
		icon: MathIcon,
		keywords: ['math', 'maths', 'equation', 'formula', 'latex', 'tex'],
		// Only where `@blockleaf/math` added the block. Inserted as plain
		// content, so this bundle needs nothing from that package; an empty
		// formula opens its own field.
		isAvailable: (editor) =>
			editor.schema.nodes[MATH_BLOCK_NODE] !== undefined,
		run: (editor) =>
			editor
				.chain()
				.focus()
				.insertContent({ type: MATH_BLOCK_NODE, attrs: { latex: '' } })
				.run()
	},
	{
		id: 'columns',
		title: blockTypes.columns,
		description: labels.descriptions.columns,
		aliases: ['columns', 'cols', 'layout'],
		group: labels.groups.advanced,
		icon: ColumnsIcon,
		keywords: ['columns', 'layout', 'side by side', 'grid'],
		// Only where `@blockleaf/editor/layout` added the block.
		isAvailable: (editor) =>
			editor.schema.nodes[COLUMNS_NODE] !== undefined,
		// Asks how many, two to six. Without the picker: two.
		picker: ColumnsPicker,
		run: (editor) => editor.chain().focus().insertColumns(2).run()
	},
	{
		id: 'emoji',
		title: blockTypes.emoji,
		description: labels.descriptions.emoji,
		aliases: ['emoji', 'emoticon', 'smiley'],
		group: labels.groups.advanced,
		icon: EmojiIcon,
		keywords: ['emoji', 'emoticon', 'smiley', 'face', 'icon'],
		// Only where `@blockleaf/editor/emoji` added the picker.
		isAvailable: (editor) =>
			editor.extensionManager.extensions.some(
				(extension) => extension.name === EMOJI_EXTENSION_NAME
			),
		// A grid of every emoji, with a search field.
		picker: EmojiSlot,
		// Without the picker: the `:` that opens the inline one.
		run: (editor) => editor.chain().focus().insertContent(':').run()
	}
];

export const defaultSlashCommands: SlashCommand[] =
	/* @__PURE__ */ createSlashCommands();

export type AddCommandOptions = {
	before?: string;
	after?: string;
	index?: number;
};

export class CommandRegistry {
	private commands: SlashCommand[];

	constructor(initialCommands: SlashCommand[] = defaultSlashCommands) {
		this.commands = [...initialCommands];
	}

	getAll(): SlashCommand[] {
		return [...this.commands];
	}

	get(id: string): SlashCommand | undefined {
		return this.commands.find((c) => c.id === id);
	}

	add(command: SlashCommand, options?: AddCommandOptions): this {
		const existingIndex = this.commands.findIndex(
			(c) => c.id === command.id
		);
		if (existingIndex !== -1) {
			this.commands.splice(existingIndex, 1);
		}

		if (options?.before) {
			const targetIndex = this.commands.findIndex(
				(c) => c.id === options.before
			);
			if (targetIndex !== -1) {
				this.commands.splice(targetIndex, 0, command);
				return this;
			}
		}

		if (options?.after) {
			const targetIndex = this.commands.findIndex(
				(c) => c.id === options.after
			);
			if (targetIndex !== -1) {
				this.commands.splice(targetIndex + 1, 0, command);
				return this;
			}
		}

		if (typeof options?.index === 'number') {
			const clamped = Math.max(
				0,
				Math.min(options.index, this.commands.length)
			);
			this.commands.splice(clamped, 0, command);
			return this;
		}

		this.commands.push(command);
		return this;
	}

	remove(id: string): this {
		const index = this.commands.findIndex((c) => c.id === id);
		if (index !== -1) {
			this.commands.splice(index, 1);
		}
		return this;
	}

	reorder(orderedIds: string[]): this {
		const idMap = new Map(this.commands.map((c) => [c.id, c]));
		const reordered: SlashCommand[] = [];

		for (const id of orderedIds) {
			const cmd = idMap.get(id);
			if (cmd) {
				reordered.push(cmd);
				idMap.delete(id);
			}
		}

		for (const cmd of idMap.values()) {
			reordered.push(cmd);
		}

		this.commands = reordered;
		return this;
	}

	filter(rawQuery: string): SlashCommand[] {
		const query = rawQuery.trim().toLowerCase();
		if (!query) {
			return [...this.commands];
		}

		type Scored = { cmd: SlashCommand; score: number };
		const results: Scored[] = [];

		for (const cmd of this.commands) {
			const titleLower = cmd.title.toLowerCase();
			const descLower = cmd.description?.toLowerCase() ?? '';
			const aliases = cmd.aliases?.map((a) => a.toLowerCase()) ?? [];
			const keywords = cmd.keywords?.map((k) => k.toLowerCase()) ?? [];

			let score = 0;

			if (titleLower === query) {
				score = 100;
			} else if (aliases.includes(query)) {
				score = 90;
			} else if (titleLower.startsWith(query)) {
				score = 80;
			} else if (aliases.some((a) => a.startsWith(query))) {
				score = 70;
			} else if (keywords.some((k) => k === query)) {
				score = 65;
			} else if (titleLower.includes(query)) {
				score = 50;
			} else if (aliases.some((a) => a.includes(query))) {
				score = 40;
			} else if (keywords.some((k) => k.includes(query))) {
				score = 30;
			} else if (descLower.includes(query)) {
				score = 20;
			}

			if (score > 0) {
				results.push({ cmd, score });
			}
		}

		return results.sort((a, b) => b.score - a.score).map((r) => r.cmd);
	}

	clone(): CommandRegistry {
		return new CommandRegistry(this.commands);
	}
}

export const createCommandRegistry = (
	commands: SlashCommand[] = defaultSlashCommands
): CommandRegistry => {
	return new CommandRegistry(commands);
};
