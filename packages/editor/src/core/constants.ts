/** Levels 1–3 only: deeper headings are a document-structure smell. */
export const HEADING_LEVELS = [1, 2, 3] as const;

/** Nesting cap for lists, enforced in M1. */
export const MAX_LIST_DEPTH = 3;

/** Default `onChange` debounce. Serialising on every keystroke janks long docs. */
export const DEFAULT_CHANGE_DEBOUNCE_MS = 300;

export const EDITOR_CLASS_NAME = 'blockleaf-editor';

/**
 * Marks a transaction the chrome dispatched to normalise the document rather
 * than to record a user edit — adding the trailing paragraph on load, for
 * one. `onChange` skips these: a document that was only opened has not
 * changed, and telling the host otherwise triggers an autosave on load.
 */
export const NORMALISATION_META = 'blockleafNormalisation';

/**
 * The upload extension's name. The slash menu checks for it to decide
 * whether to offer the image item: without an upload adapter the extension
 * is never added, so `openUploadPicker` would not exist.
 */
export const UPLOAD_EXTENSION_NAME = 'blockleafUpload';

/**
 * The table accessibility extension's name.
 *
 * Named so `BlockleafEditor` can hand it the resolved label set: it is built
 * by `createExtensions`, which knows nothing about labels, and the strings it
 * announces have to be translatable like the rest of the chrome.
 */
export const TABLE_A11Y_EXTENSION_NAME = 'blockleafTableAccessibility';

/**
 * The node types that carry a stable block id.
 *
 * Here rather than beside the extension list because `schema.ts` reads it,
 * and `schema.ts` is what a server imports for `createEmptyDocument` alone.
 * Importing it from `extensions.ts` would pull Tiptap, StarterKit and the
 * table kit into a 2 kB budget — none of which ship `sideEffects: false`, so
 * none of which would be shaken back out.
 */
export const BLOCK_NODE_TYPES = [
	'paragraph',
	'heading',
	'blockquote',
	'codeBlock',
	'horizontalRule',
	'bulletList',
	'orderedList',
	'listItem',
	'taskList',
	'taskItem',
	'callout',
	'details',
	'image',
	'table',
	'figure',
	'tableOfContents',
	'video',
	'audio',
	'attachment',
	'embed',
	'linkPreview',
	'mathBlock',
	'columns',
	'column'
] as const;

/**
 * The name `@tiptap/extension-unique-id` registers under. Read to find its
 * options, so ids made outside it match the ones it makes.
 */
export const UNIQUE_ID_EXTENSION_NAME = 'uniqueID';

/**
 * The extension that keeps nodes and marks this editor does not know.
 *
 * Named so `BlockleafEditor` can hand it the resolved labels, and so the hook
 * can tell whether a host's own `extensions` array already carries it.
 */
export const UNKNOWN_CONTENT_EXTENSION_NAME = 'blockleafUnknownContent';

/**
 * The placeholder types an unknown node or mark is swapped for while the
 * document is open. They never reach storage: the swap is undone on the way
 * out, so a stored document never contains these names.
 */
export const UNKNOWN_BLOCK_NODE = 'blockleafUnknownBlock';
export const UNKNOWN_INLINE_NODE = 'blockleafUnknownInline';
export const UNKNOWN_MARK = 'blockleafUnknownMark';

/**
 * The wrapper a captioned block lives in, and the caption itself.
 * The caption is beside the block, not inside it: `prosemirror-tables` reads
 * every child of a `table` as a row.
 */
export const FIGURE_NODE = 'figure';
export const CAPTION_NODE = 'caption';

/**
 * The group of blocks a `figure` may caption besides a table:
 * `image` in the core, and the media blocks `./media` adds. A group
 * rather than a list of names, because a content expression that names a
 * node the editor did not load stops the schema being built at all.
 */
export const CAPTIONABLE_GROUP = 'captionable';

/**
 * The caption toolbar. Named so
 * `BlockleafEditor` can hand it the resolved labels.
 */
export const CAPTION_MENU_EXTENSION_NAME = 'captionMenu';

/**
 * The media blocks: in the schema from version
 * 2, in the standard preset. Each is captionable.
 */
export const VIDEO_NODE = 'video';
export const AUDIO_NODE = 'audio';
export const ATTACHMENT_NODE = 'attachment';

/**
 * An embedded page from a fixed list of providers: in the schema
 * from version 2, in the standard preset. Captionable.
 */
export const EMBED_NODE = 'embed';

/**
 * A link shown as a card, with the page's title, description, site name and
 * picture stored on it: in the schema from version 2, in the standard
 * preset. Captionable.
 */
export const LINK_PREVIEW_NODE = 'linkPreview';

/**
 * What an embed's Upload tab takes. A file becomes its own block: a
 * picture, a video player or an audio player.
 */
export const EMBED_UPLOAD_ACCEPT: readonly string[] = [
	'image/*',
	'video/*',
	'audio/*'
];

/**
 * A formula inside a line of text, and a formula as its own block. In the
 * schema from version 2, stored as LaTeX source, and loaded from the
 * separate `@blockleaf/math` package so the editor never carries KaTeX.
 */
export const MATH_INLINE_NODE = 'mathInline';
export const MATH_BLOCK_NODE = 'mathBlock';

/**
 * Blocks side by side: a `columns` row holding two to six `column`s. In
 * the schema from version 2, in the standard preset.
 */
export const COLUMNS_NODE = 'columns';
export const COLUMN_NODE = 'column';

/** The toolbar for a selected video, audio clip, file, embed or link card. */
export const MEDIA_MENU_EXTENSION_NAME = 'mediaMenu';

/** Resizing and full width for images, videos and embeds. */
export const MEDIA_RESIZE_EXTENSION_NAME = 'mediaResize';

/** A table's stored width when it fills its container. */
export const TABLE_FULL_WIDTH = 'full';

/** Moving a table's rows and columns, and the other structure commands. */
export const TABLE_COMMANDS_EXTENSION_NAME = 'blockleafTableCommands';

/** Column resizing for tables, by mouse, touch and keyboard. */
export const TABLE_RESIZE_EXTENSION_NAME = 'blockleafTableResize';

/** A table cell's own format: its background colour and vertical alignment. */
export const TABLE_CELL_FORMAT_EXTENSION_NAME = 'blockleafTableCellFormat';

/** Where a cell's content sits, top to bottom. Absent is the top. */
export const CELL_VERTICAL_ALIGNMENTS = ['top', 'middle', 'bottom'] as const;

/** The blocks in a cell that take a horizontal alignment. */
export const CELL_TEXT_ALIGN_TYPES = ['paragraph', 'heading'] as const;

/** The two kinds of table cell. */
export const TABLE_CELL_TYPES = ['tableCell', 'tableHeader'] as const;

/** A toggle block: its first child is the title, the rest open and close. */
export const DETAILS_NODE = 'details';

/**
 * A table of contents. It stores no entries: the editor and
 * the renderer list the document's headings each time they draw it. In the
 * schema from version 2; the standard preset loads it.
 */
export const TABLE_OF_CONTENTS_NODE = 'tableOfContents';

/**
 * An inline reference to a person, page or anything else a host can name.
 * Stored as `{ id, label, kind }`. The node is in the
 * schema from version 2, but the editor only loads it from
 * `@blockleaf/editor/mentions`.
 */
export const MENTION_NODE = 'mention';

/** The suggestion extension that opens the mention picker. */
export const MENTIONS_EXTENSION_NAME = 'blockleafMentions';

/** What a mention shows before its label, in the editor and the renderer. */
export const MENTION_PREFIX = '@';

/** Subscript and superscript: marks in the schema from version 2, in the standard preset. */
export const SUBSCRIPT_MARK = 'subscript';
export const SUPERSCRIPT_MARK = 'superscript';

/**
 * Text alignment: an attribute on paragraphs and headings,
 * in the core schema so no editor drops it. `null` is the language's own
 * direction; these are the only other values a document stores. A caption
 * takes it too, as its own alignment beside its block's.
 */
export const TEXT_ALIGNMENTS = ['left', 'center', 'right', 'justify'] as const;
export const TEXT_ALIGN_ATTRIBUTE_EXTENSION_NAME = 'blockleafTextAlign';
export const TEXT_ALIGN_TYPES = ['paragraph', 'heading', 'caption'] as const;
/**
 * A block's background colour: the `backgroundColor` attribute, a
 * token, in the schema from version 2 and in every preset. The text blocks
 * take it; a callout, a code block, a table and media do not.
 */
export const BLOCK_BACKGROUND_EXTENSION_NAME = 'blockleafBlockBackground';
export const BLOCK_BACKGROUND_TYPES = [
	'paragraph',
	'heading',
	'blockquote',
	'bulletList',
	'orderedList',
	'taskList',
	'details'
] as const;

/**
 * The blocks the block menu's "Turn into" list converts between. Any other
 * block — a table, media, a divider, columns, a callout — is not text, so
 * the list is not offered on it.
 */
export const TURN_INTO_TYPES = [
	'paragraph',
	'heading',
	'bulletList',
	'orderedList',
	'taskList',
	'blockquote',
	'codeBlock'
] as const;

/**
 * Gives each block the direction of its own first letter, so an Arabic or
 * Hebrew line reads right to left in an English document and the other way
 * round. Drawn only: nothing is stored.
 */
export const BLOCK_DIRECTION_EXTENSION_NAME = 'blockleafBlockDirection';

/**
 * Blocks that hold other blocks and still take a direction of their own, so
 * a list's markers and a quote's bar sit on the side its text starts from.
 * Every text block takes one too, except code.
 */
export const BLOCK_DIRECTION_TYPES = [
	'blockquote',
	'bulletList',
	'orderedList',
	'listItem',
	'taskList',
	'taskItem',
	'callout',
	'details',
	'tableCell',
	'tableHeader'
] as const;

/** Blocks that always read left to right, whatever the text around them. */
export const LEFT_TO_RIGHT_TYPES = ['codeBlock', MATH_BLOCK_NODE] as const;

/** The commands and shortcuts for `textAlign`, from `@blockleaf/editor/text-style`. */
export const TEXT_ALIGN_EXTENSION_NAME = 'textAlign';

/** The `:` picker that inserts an emoji as plain text. */
export const EMOJI_EXTENSION_NAME = 'blockleafEmoji';

/**
 * Text colour: a mark in the schema from version 2,
 * in the standard preset. It stores a token, never a CSS
 * value; these are the ones the stylesheet defines and the picker offers.
 */
export const TEXT_COLOR_MARK = 'textColor';
export const TEXT_COLORS = [
	'gray',
	'brown',
	'orange',
	'yellow',
	'green',
	'blue',
	'purple',
	'pink',
	'red',
	'teal',
	'cyan',
	'indigo',
	'gray-strong',
	'brown-strong',
	'orange-strong',
	'yellow-strong',
	'green-strong',
	'blue-strong',
	'purple-strong',
	'pink-strong',
	'red-strong',
	'teal-strong',
	'cyan-strong',
	'indigo-strong'
] as const;

/**
 * Font family: a token mark in the schema from version 2,
 * in the standard preset. These are the families the
 * stylesheet defines and the picker offers; a host may define more.
 */
export const FONT_FAMILY_MARK = 'fontFamily';
export const FONT_FAMILIES = [
	'sans',
	'serif',
	'mono',
	'arial',
	'verdana',
	'tahoma',
	'trebuchet',
	'georgia',
	'times',
	'garamond',
	'palatino',
	'courier'
] as const;

/**
 * What a style token may look like: lower case, a letter first, at
 * most 32 characters. Checked wherever one is read, because it ends up inside
 * a `style` attribute and nothing that could close the `var()` may get there.
 * Here rather than beside the marks so the validator can use it without
 * importing Tiptap.
 */
export const STYLE_TOKEN = /^[a-z][a-z0-9-]{0,31}$/;

/**
 * Font size: a mark in the schema from version 2, in the standard preset.
 * It stores a number of pixels; these are the ones the picker offers, and
 * any other between the two limits can be typed.
 */
export const FONT_SIZE_MARK = 'fontSize';
export const FONT_SIZES = [
	8, 9, 10, 11, 12, 14, 16, 18, 24, 30, 36, 48, 60, 72, 96
] as const;
export const MIN_FONT_SIZE = 1;
export const MAX_FONT_SIZE = 400;

/**
 * Background colour: a token in the `highlight` mark's existing
 * `color`, resolved through `--bl-highlight-<token>`. The same names as
 * text colour, each with a light and a dark tint.
 */
export const HIGHLIGHT_MARK = 'highlight';
