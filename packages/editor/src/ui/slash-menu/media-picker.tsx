import {
	forwardRef,
	useImperativeHandle,
	type ComponentType,
	type Ref
} from 'react';

import type { SlashMenuRef, SlashPickerProps } from './types.js';
import { UPLOAD_EXTENSION_NAME } from '../../core/constants.js';
import { defaultLabels } from '../../core/labels.js';
import {
	canInsertMediaLink,
	insertMediaLink,
	type MediaKind
} from '../../core/media-link.js';
import { MediaSource } from '../media/media-source.js';

/**
 * A popup with two tabs: Upload, whose button opens the device's file
 * picker, and Embed, which takes an `https:` address and shows the file
 * from there. Without an upload adapter only the Embed tab is shown.
 *
 * The `/query` text stays in the document until a file is chosen or an
 * address accepted. Escape goes back to the document.
 */
export const createMediaPicker = (
	kind: MediaKind,
	accept: string[]
): ComponentType<SlashPickerProps & { ref?: Ref<SlashMenuRef> }> =>
	/* @__PURE__ */ forwardRef<SlashMenuRef, SlashPickerProps>(
		function MediaPicker(
			{ editor, range, onCancel, labels = defaultLabels },
			ref
		) {
			const strings = labels.mediaPicker;
			const canUpload = editor.extensionManager.extensions.some(
				(extension) => extension.name === UPLOAD_EXTENSION_NAME
			);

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

			const submit = (url: string): string | null => {
				// A YouTube, Vimeo, Loom or Spotify page is not a file a
				// `<video>` or `<audio>` can play. Where the embed block is
				// loaded, it plays there; an image or a file cannot be one.
				if (editor.can().setEmbed?.({ src: url })) {
					if (kind === 'image' || kind === 'file') {
						return strings.notAFile;
					}
					editor
						.chain()
						.focus()
						.deleteRange(range)
						.setEmbed({ src: url })
						.run();
					return null;
				}
				if (!canInsertMediaLink(editor, kind, url)) {
					return strings.invalid;
				}
				editor.chain().focus().deleteRange(range).run();
				insertMediaLink(editor, kind, url);
				return null;
			};

			return (
				<MediaSource
					name={labels.blockTypes[kind]}
					uploadTab={strings.upload}
					embedTab={strings.embed}
					uploadButton={
						canUpload ? strings.uploadButton[kind] : undefined
					}
					onUpload={() => {
						editor.chain().focus().deleteRange(range).run();
						editor.commands.openUploadPicker(accept);
					}}
					address={strings.address}
					placeholder={strings.placeholder}
					submit={strings.embedButton[kind]}
					onSubmit={submit}
					onCancel={cancel}
				/>
			);
		}
	);
