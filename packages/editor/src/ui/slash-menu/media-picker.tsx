import {
	forwardRef,
	useEffect,
	useId,
	useImperativeHandle,
	useRef,
	useState,
	type ComponentType,
	type FormEvent,
	type KeyboardEvent as ReactKeyboardEvent,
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

type Tab = 'upload' | 'embed';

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
			const tabs: Tab[] = canUpload ? ['upload', 'embed'] : ['embed'];
			const [tab, setTab] = useState<Tab>(tabs[0]!);
			const [value, setValue] = useState('');
			// Why the address was refused: not `https:`, or a page to embed
			// rather than a file to show.
			const [invalid, setInvalid] = useState<
				'invalid' | 'notAFile' | null
			>(null);
			const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement>>>({});
			const uploadButton = useRef<HTMLButtonElement>(null);
			const input = useRef<HTMLInputElement>(null);
			const id = useId();

			const cancel = () => {
				onCancel();
				editor.commands.focus();
			};

			// Whether the open panel's control takes the focus: on open, and
			// after a click on a tab. The arrow keys keep it on the tabs.
			const focusPanel = useRef(true);

			// Grouped together per project conventions.
			useEffect(() => {
				if (!focusPanel.current) return;
				focusPanel.current = false;
				(tab === 'upload' ? uploadButton : input).current?.focus();
			}, [tab]);

			useImperativeHandle(ref, () => ({
				onKeyDown: ({ event }) => {
					if (event.key !== 'Escape') return false;
					cancel();
					return true;
				}
			}));

			const upload = () => {
				editor.chain().focus().deleteRange(range).run();
				editor.commands.openUploadPicker(accept);
			};

			const submit = (event: FormEvent) => {
				event.preventDefault();
				const url = value.trim();
				// A YouTube, Vimeo, Loom or Spotify page is not a file a
				// `<video>` or `<audio>` can play. Where the embed block is
				// loaded, it plays there; an image or a file cannot be one.
				if (editor.can().setEmbed?.({ src: url })) {
					if (kind === 'image' || kind === 'file') {
						setInvalid('notAFile');
						return;
					}
					editor
						.chain()
						.focus()
						.deleteRange(range)
						.setEmbed({ src: url })
						.run();
					return;
				}
				if (!canInsertMediaLink(editor, kind, url)) {
					setInvalid('invalid');
					return;
				}
				editor.chain().focus().deleteRange(range).run();
				insertMediaLink(editor, kind, url);
			};

			// Arrow keys, Home and End move between the tabs, as in any tab
			// list; the tab moved to opens.
			const onTabKeyDown = (event: ReactKeyboardEvent) => {
				const at = tabs.indexOf(tab);
				const rtl =
					event.currentTarget.ownerDocument.defaultView?.getComputedStyle(
						event.currentTarget
					).direction === 'rtl';
				const step =
					event.key === 'ArrowRight'
						? rtl
							? -1
							: 1
						: event.key === 'ArrowLeft'
							? rtl
								? 1
								: -1
							: 0;
				let next: number | null = null;
				if (step) next = (at + step + tabs.length) % tabs.length;
				else if (event.key === 'Home') next = 0;
				else if (event.key === 'End') next = tabs.length - 1;
				if (next === null) return;
				event.preventDefault();
				focusPanel.current = false;
				const target = tabs[next]!;
				setTab(target);
				tabRefs.current[target]?.focus();
			};

			const tabId = (name: Tab) => `${id}-${name}-tab`;
			const panelId = (name: Tab) => `${id}-${name}-panel`;

			return (
				<div
					className="blockleaf-media-picker"
					onKeyDown={(event) => {
						if (event.key === 'Escape') {
							event.preventDefault();
							cancel();
						}
					}}
				>
					<div
						className="blockleaf-media-picker__tabs"
						role="tablist"
						aria-label={labels.blockTypes[kind]}
					>
						{tabs.map((name) => (
							<button
								key={name}
								ref={(element) => {
									if (element)
										tabRefs.current[name] = element;
								}}
								id={tabId(name)}
								type="button"
								role="tab"
								className="blockleaf-media-picker__tab"
								aria-selected={tab === name}
								aria-controls={panelId(name)}
								tabIndex={tab === name ? 0 : -1}
								onClick={() => {
									focusPanel.current = true;
									setTab(name);
									if (tab === name) {
										focusPanel.current = false;
										(name === 'upload'
											? uploadButton
											: input
										).current?.focus();
									}
								}}
								onKeyDown={onTabKeyDown}
							>
								{strings[name]}
							</button>
						))}
					</div>

					{tab === 'upload' ? (
						<div
							id={panelId('upload')}
							role="tabpanel"
							aria-labelledby={tabId('upload')}
							className="blockleaf-media-picker__panel"
						>
							<button
								ref={uploadButton}
								type="button"
								className="blockleaf-media-picker__button blockleaf-media-picker__button--wide"
								onClick={upload}
							>
								{strings.uploadButton[kind]}
							</button>
						</div>
					) : (
						<div
							id={panelId('embed')}
							role="tabpanel"
							aria-labelledby={tabId('embed')}
						>
							<form
								className="blockleaf-media-picker__panel"
								// The message below says what is wrong, in the
								// editor's own words, rather than the browser's.
								noValidate
								onSubmit={submit}
							>
								<input
									ref={input}
									className="blockleaf-url-picker__input blockleaf-media-picker__input"
									type="url"
									inputMode="url"
									value={value}
									placeholder={strings.placeholder}
									aria-label={strings.address}
									aria-invalid={invalid !== null || undefined}
									aria-describedby={
										invalid ? `${id}-error` : undefined
									}
									onChange={(event) => {
										setValue(event.target.value);
										setInvalid(null);
									}}
								/>
								<button
									type="submit"
									className="blockleaf-media-picker__button"
								>
									{strings.embedButton[kind]}
								</button>
								{invalid ? (
									<p
										id={`${id}-error`}
										className="blockleaf-url-picker__error"
										role="alert"
									>
										{strings[invalid]}
									</p>
								) : null}
							</form>
						</div>
					)}
				</div>
			);
		}
	);
