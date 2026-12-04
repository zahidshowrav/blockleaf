import { parseEmojiData, type EmojiItem } from '../../core/emoji/search.js';
import { type EmojiGroupId } from '../../core/labels.js';

/** One of Unicode's groups, and the emoji in it, in Unicode's order. */
export interface EmojiGroup {
	id: EmojiGroupId;
	items: EmojiItem[];
}

export interface BuiltInEmoji {
	/** Every emoji, in Unicode's order. */
	items: EmojiItem[];
	/** The same emoji, split into Unicode's groups. */
	groups: EmojiGroup[];
}

let builtIn: Promise<BuiltInEmoji> | null = null;

/**
 * The built-in list, fetched and parsed once, the first time any picker
 * asks. A separate chunk: an editor where nobody types `:` or `/emoji`
 * never loads it.
 */
export const loadBuiltInEmoji = (): Promise<BuiltInEmoji> => {
	builtIn ??= import('../../core/emoji/data.js').then(
		({ EMOJI_DATA, EMOJI_GROUPS }) => {
			const items = parseEmojiData(EMOJI_DATA);
			let start = 0;
			const groups = EMOJI_GROUPS.map(([id, count]) => {
				const group = { id, items: items.slice(start, start + count) };
				start += count;
				return group;
			});
			return { items, groups };
		}
	);
	return builtIn;
};
