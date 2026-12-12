/**
 * Emoji: type `:` and a word, pick from the list, and the emoji goes in as
 * plain text. Nothing new is stored.
 *
 * `BlockleafEditor` adds the picker by default; `emoji={false}` leaves it
 * out. The same exports are on the root, `@blockleaf/editor`; this path
 * stays so existing imports keep working. `withEmoji` passes options.
 *
 * The built-in list is a separate chunk, loaded the first time the picker
 * opens.
 */
export { EMOJI_EXTENSION_NAME } from './core/constants.js';
export {
	parseEmojiData,
	searchEmoji,
	type EmojiItem
} from './core/emoji/search.js';
export {
	EmojiExtension,
	EmojiMenu,
	EMOJI_PICKER_COLUMNS,
	EmojiPicker,
	EmojiSlashPicker,
	createEmoji,
	withEmoji,
	type EmojiItemsFn,
	type EmojiMenuProps,
	type EmojiMenuRef,
	type EmojiOptions,
	type EmojiPickerProps,
	type EmojiStorage
} from './ui/emoji/index.js';
