import { forwardRef } from 'react';

import type { SlashMenuRef, SlashPickerProps } from './types.js';
import { EMOJI_EXTENSION_NAME } from '../../core/constants.js';
// Types only: the picker itself comes from `@blockleaf/editor/emoji`.
import type {} from '../emoji/types.js';

/**
 * Where `/emoji` shows its grid. The grid is kept by the emoji extension,
 * so the main entry carries none of its code; without that extension the
 * item is not offered at all.
 */
export const EmojiSlot = /* @__PURE__ */ forwardRef<
	SlashMenuRef,
	SlashPickerProps
>(function EmojiSlot(props, ref) {
	const Picker = props.editor.storage[EMOJI_EXTENSION_NAME]?.picker;
	return Picker ? (
		<Picker
			ref={ref}
			{...props}
		/>
	) : null;
});
