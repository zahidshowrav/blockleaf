import { forwardRef, useImperativeHandle } from 'react';

import { EmojiPicker } from './emoji-picker.js';
import type { EmojiOptions } from './types.js';
import { EMOJI_EXTENSION_NAME } from '../../core/constants.js';
import { defaultLabels } from '../../core/labels.js';
import type { SlashMenuRef, SlashPickerProps } from '../slash-menu/types.js';

/**
 * The emoji grid as `/emoji` opens it in the slash menu. The pick replaces
 * the `/emoji` text; Escape goes back to the list.
 */
export const EmojiSlashPicker = /* @__PURE__ */ forwardRef<
	SlashMenuRef,
	SlashPickerProps
>(function EmojiSlashPicker(
	{ editor, range, onCancel, labels = defaultLabels },
	ref
) {
	const options = editor.extensionManager.extensions.find(
		(extension) => extension.name === EMOJI_EXTENSION_NAME
	)?.options as EmojiOptions | undefined;

	const cancel = () => {
		onCancel();
		editor.commands.focus();
	};

	useImperativeHandle(ref, () => ({
		onKeyDown: ({ event }) => {
			if (event.key !== 'Escape') return false;
			cancel();
			return true;
		}
	}));

	return (
		<EmojiPicker
			labels={labels}
			items={options?.items}
			onCancel={cancel}
			onPick={(item) =>
				editor
					.chain()
					.focus()
					.deleteRange(range)
					.insertContent(item.emoji)
					.run()
			}
		/>
	);
});
