import type { Editor } from '@tiptap/core';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { selectedMediaType } from './actions.js';
import { MediaSource } from './media-source.js';
import {
	ATTACHMENT_NODE,
	AUDIO_NODE,
	EMBED_NODE,
	EMBED_UPLOAD_ACCEPT,
	LINK_PREVIEW_NODE,
	UPLOAD_EXTENSION_NAME
} from '../../core/constants.js';
import { defaultLabels, type ResolvedLabels } from '../../core/labels.js';
import {
	mediaKindOfNode,
	replaceMediaLink,
	type MediaKind
} from '../../core/media-link.js';
import { CheckIcon } from '../bubble-menu/icons.js';
import type {
	BubbleMenuPanel,
	BubbleMenuPanelProps
} from '../bubble-menu/types.js';
import type { IconProps } from '../slash-menu/icons.js';

/** What the device's file picker offers for each kind. */
const ACCEPT: Record<MediaKind | 'embed', string[]> = {
	image: ['image/*'],
	video: ['video/*'],
	audio: ['audio/*'],
	file: ['*/*'],
	embed: [...EMBED_UPLOAD_ACCEPT]
};

type ReplaceKind = MediaKind | 'embed' | 'linkPreview';

/** The selected block's kind, `'embed'`, `'linkPreview'`, or `null`. */
const replaceKind = (editor: Editor): ReplaceKind | null => {
	const type = selectedMediaType(editor);
	if (type === EMBED_NODE) return 'embed';
	if (type === LINK_PREVIEW_NODE) return 'linkPreview';
	return type ? mediaKindOfNode(type) : null;
};

/**
 * Puts a new file or address into the selected block, from the same Upload
 * and Embed tabs that added it. The block keeps its size, alignment and
 * caption. An upload into an embed becomes that file's block. A link
 * preview takes a new address only.
 */
const ReplacePanel = ({
	editor,
	labels = defaultLabels,
	onClose
}: BubbleMenuPanelProps) => {
	const kind = replaceKind(editor);
	if (!kind) return null;
	const strings = labels.mediaPicker;

	if (kind === 'linkPreview') {
		return (
			<MediaSource
				name={labels.embeds.previewChange}
				uploadTab={strings.upload}
				embedTab={labels.embeds.previewTab}
				onUpload={onClose}
				address={labels.embeds.previewAddress}
				placeholder={labels.embeds.previewPlaceholder}
				submit={labels.embeds.previewChange}
				onSubmit={(url) => {
					if (!editor.chain().focus().setLinkPreviewUrl(url).run()) {
						return labels.embeds.previewInvalid;
					}
					onClose();
					return null;
				}}
				onCancel={onClose}
			/>
		);
	}

	const isEmbed = kind === 'embed';
	const canUpload = editor.extensionManager.extensions.some(
		(extension) => extension.name === UPLOAD_EXTENSION_NAME
	);
	return (
		<MediaSource
			name={strings.replace[kind]}
			uploadTab={strings.upload}
			embedTab={strings.embed}
			uploadButton={canUpload ? strings.uploadButton[kind] : undefined}
			onUpload={() => {
				editor
					.chain()
					.focus()
					.openUploadPicker(ACCEPT[kind], { replace: true })
					.run();
				onClose();
			}}
			address={isEmbed ? labels.embeds.address : strings.address}
			placeholder={
				isEmbed ? labels.embeds.placeholder : strings.placeholder
			}
			submit={strings.replace[kind]}
			help={isEmbed ? labels.embeds.help : undefined}
			// An embed is mostly a link: it opens on the address field.
			startOn={isEmbed ? 'embed' : 'upload'}
			onSubmit={(url) => {
				const result = replaceMediaLink(editor, url);
				if (result === null) {
					onClose();
					return null;
				}
				if (result === 'notAFile') return strings.notAFile;
				return isEmbed ? labels.embeds.unsupported : strings.invalid;
			}}
			onCancel={onClose}
		/>
	);
};

/** The name a file shows, or an audio clip's title, and its field's name. */
const nameOf = (editor: Editor) => {
	const type = selectedMediaType(editor);
	if (type !== ATTACHMENT_NODE && type !== AUDIO_NODE) return null;
	const attribute = type === ATTACHMENT_NODE ? 'name' : 'title';
	const value: unknown = editor.getAttributes(type)[attribute];
	return { type, attribute, value: typeof value === 'string' ? value : '' };
};

/**
 * A new name for the selected file, which is also the name it downloads
 * under, or a title for the selected audio clip, which is its player's
 * name for a screen reader. A file must keep a name; an empty title goes
 * back to the player's default name.
 */
const RenamePanel = ({
	editor,
	labels = defaultLabels,
	onClose
}: BubbleMenuPanelProps) => {
	const current = nameOf(editor);
	const [value, setValue] = useState(current?.value ?? '');
	const input = useRef<HTMLInputElement>(null);

	useEffect(() => {
		input.current?.focus();
		input.current?.select();
	}, []);

	if (!current) return null;
	const isFile = current.type === ATTACHMENT_NODE;
	const label = isFile ? labels.media.fileName : labels.media.audioTitle;

	const save = (event: FormEvent) => {
		event.preventDefault();
		const name = value.trim();
		if (isFile && !name) return;
		editor
			.chain()
			.focus()
			.updateAttributes(current.type, {
				[current.attribute]: name || null
			})
			.run();
		onClose();
	};

	return (
		<form
			className="blockleaf-bubble-menu__panel"
			onSubmit={save}
			onKeyDown={(event) => {
				if (event.key === 'Escape') {
					event.preventDefault();
					event.stopPropagation();
					onClose();
				}
			}}
		>
			<input
				ref={input}
				type="text"
				className="blockleaf-bubble-menu__panel-input"
				aria-label={label}
				placeholder={label}
				required={isFile}
				value={value}
				onChange={(event) => setValue(event.target.value)}
			/>
			<button
				type="submit"
				className="blockleaf-bubble-menu__button"
				title={labels.media.applyRename}
				aria-label={labels.media.applyRename}
			>
				<CheckIcon aria-hidden="true" />
			</button>
		</form>
	);
};

const strokeProps = {
	viewBox: '0 0 24 24',
	width: '16',
	height: '16',
	fill: 'none',
	stroke: 'currentColor',
	strokeWidth: '2',
	strokeLinecap: 'round',
	strokeLinejoin: 'round'
} as const;

/** Two arrows chasing each other: swap this for another. */
const ReplaceIcon = (props: IconProps) => (
	<svg
		{...strokeProps}
		{...props}
	>
		<path d="M4 9a8 8 0 0 1 14-4l2 2M20 3v4h-4M20 15a8 8 0 0 1-14 4l-2-2M4 21v-4h4" />
	</svg>
);

/** A text cursor in a field. */
const RenameIcon = (props: IconProps) => (
	<svg
		{...strokeProps}
		{...props}
	>
		<path d="M4 7h11M4 17h11M4 7v10M15 7v10M19 5v14M17 5h4M17 19h4" />
	</svg>
);

/**
 * The Replace button and panel, for an image, video, audio, file or embed,
 * and the Change link button and panel for a link preview.
 */
export const createReplacePanel = (
	labels: ResolvedLabels = defaultLabels
): BubbleMenuPanel => ({
	id: 'replace',
	label: (editor) => {
		const kind = replaceKind(editor);
		if (kind === 'linkPreview') return labels.embeds.previewChange;
		return kind ? labels.mediaPicker.replace[kind] : '';
	},
	icon: ReplaceIcon,
	isAvailable: (editor) => replaceKind(editor) !== null,
	component: ReplacePanel
});

/** The Rename button and panel, for a file or an audio clip. */
export const createRenamePanel = (
	labels: ResolvedLabels = defaultLabels
): BubbleMenuPanel => ({
	id: 'rename',
	label: () => labels.media.rename,
	icon: RenameIcon,
	isAvailable: (editor) => nameOf(editor) !== null,
	component: RenamePanel
});
