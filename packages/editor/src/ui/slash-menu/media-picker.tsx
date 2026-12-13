import type { Editor } from '@tiptap/core';
import {
	forwardRef,
	useImperativeHandle,
	type ComponentType,
	type Ref
} from 'react';

import type { SlashMenuRef, SlashPickerProps } from './types.js';
import { UPLOAD_EXTENSION_NAME } from '../../core/constants.js';
import { defaultLabels, type ResolvedLabels } from '../../core/labels.js';
import {
	canInsertMediaLink,
	insertMediaLink,
	mediaKindOf,
	type MediaKind
} from '../../core/media-link.js';
import { MediaSource } from '../media/media-source.js';

/** The block a link to a media file goes into, where the editor has it. */
const mediaLinkKind = (editor: Editor, url: string) => {
	const kind = mediaKindOf(url);
	return kind && canInsertMediaLink(editor, kind, url) ? kind : null;
};

/**
 * Puts the address in place of the `/query` text, or says why it cannot.
 * A YouTube, Vimeo, Loom or Spotify page is not a file a `<video>` or
 * `<audio>` can play: where the embed block is loaded, it plays there,
 * and an image or a file cannot be one. An embed takes a link to a file
 * too, as that file's own block: those tags show it without running the
 * other site's page.
 */
const insertAddress = (
	editor: Editor,
	range: SlashPickerProps['range'],
	kind: MediaKind | 'embed',
	url: string,
	labels: ResolvedLabels
): string | null => {
	const strings = labels.mediaPicker;
	if (editor.can().setEmbed?.({ src: url })) {
		if (kind === 'image' || kind === 'file') return strings.notAFile;
		editor.chain().focus().deleteRange(range).setEmbed({ src: url }).run();
		return null;
	}
	const target = kind === 'embed' ? mediaLinkKind(editor, url) : kind;
	if (!target || !canInsertMediaLink(editor, target, url)) {
		return kind === 'embed' ? labels.embeds.unsupported : strings.invalid;
	}
	editor.chain().focus().deleteRange(range).run();
	insertMediaLink(editor, target, url);
	return null;
};

/**
 * A popup with two tabs: Upload, whose button opens the device's file
 * picker, and Embed, which takes an `https:` address and shows the file
 * from there. Without an upload adapter only the Embed tab is shown.
 *
 * For an embed, Upload takes a picture, video or audio file, which
 * becomes that file's block, and Embed takes a page from a known site.
 *
 * The `/query` text stays in the document until a file is chosen or an
 * address accepted. Escape goes back to the document.
 */
export const createMediaPicker = (
	kind: MediaKind | 'embed',
	accept: string[]
): ComponentType<SlashPickerProps & { ref?: Ref<SlashMenuRef> }> =>
	/* @__PURE__ */ forwardRef<SlashMenuRef, SlashPickerProps>(
		function MediaPicker(
			{ editor, range, onCancel, labels = defaultLabels },
			ref
		) {
			const strings = labels.mediaPicker;
			const isEmbed = kind === 'embed';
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
					address={isEmbed ? labels.embeds.address : strings.address}
					placeholder={
						isEmbed
							? labels.embeds.placeholder
							: strings.placeholder
					}
					submit={
						isEmbed
							? labels.embeds.insert
							: strings.embedButton[kind]
					}
					help={isEmbed ? labels.embeds.help : undefined}
					// An embed is mostly a link: it opens on the address
					// field, with Upload one tab away.
					startOn={isEmbed ? 'embed' : 'upload'}
					onSubmit={(url) =>
						insertAddress(editor, range, kind, url, labels)
					}
					onCancel={cancel}
				/>
			);
		}
	);
