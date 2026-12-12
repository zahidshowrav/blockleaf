import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
	type KeyboardEvent as ReactKeyboardEvent
} from 'react';

import { ColorPanel } from './color-panel.js';
import { FontPanel } from './font-panel.js';
import { ChevronDownIcon, FontIcon, LinkIcon, TextColorIcon } from './icons.js';
import { LinkEditor } from './link-editor.js';
import type {
	BubbleAction,
	BubbleMenuPanel,
	BubbleMenuProps
} from './types.js';
import {
	FONT_FAMILY_MARK,
	FONT_SIZE_MARK,
	HIGHLIGHT_MARK,
	TEXT_COLOR_MARK
} from '../../core/constants.js';
import { defaultLabels, type ResolvedLabels } from '../../core/labels.js';

const renderIcon = (icon: BubbleAction['icon']) => {
	if (!icon) return null;
	if (typeof icon === 'function') {
		const IconComponent = icon;
		return <IconComponent />;
	}
	return icon;
};

/**
 * The link editor, expressed as a panel like any other.
 *
 * It is built in rather than passed because `Mod-K` is a built-in shortcut
 * and the extension needs to know which panel to open.
 */
const LINK_PANEL: BubbleMenuPanel = {
	id: 'link',
	label: (editor) => (editor.isActive('link') ? 'Edit link' : 'Add link'),
	icon: LinkIcon,
	shortcut: 'Mod+K',
	isActive: (editor) => editor.isActive('link'),
	component: LinkEditor
};

/**
 * The colour panel, offered only where
 * `@blockleaf/editor/text-style` put text colour in the schema. Pressed when
 * the selection has a text colour or a coloured background.
 */
const colorPanel = (labels: ResolvedLabels): BubbleMenuPanel => ({
	id: 'color',
	label: () => labels.textColor.button,
	icon: TextColorIcon,
	isActive: (editor) =>
		editor.isActive(TEXT_COLOR_MARK) ||
		Boolean(editor.getAttributes(HIGHLIGHT_MARK).color),
	component: ColorPanel
});

/**
 * The font panel, offered only where
 * `@blockleaf/editor/text-style` put a font mark in the schema.
 */
const fontPanel = (labels: ResolvedLabels): BubbleMenuPanel => ({
	id: 'font',
	label: () => labels.font.button,
	icon: FontIcon,
	isActive: (editor) =>
		editor.isActive(FONT_FAMILY_MARK) || editor.isActive(FONT_SIZE_MARK),
	component: FontPanel
});

/**
 * Re-renders only when the active or available set actually changes, rather
 * than on every transaction. The toolbar is live while the user types, and a
 * re-render per keystroke is the easy way to make a long document feel slow.
 */
const useActionSignature = (
	editor: BubbleMenuProps['editor'],
	actions: BubbleAction[],
	panels: BubbleMenuPanel[]
): string => {
	const subscribe = useCallback(
		(onChange: () => void) => {
			editor.on('transaction', onChange);
			return () => {
				editor.off('transaction', onChange);
			};
		},
		[editor]
	);

	const getSnapshot = useCallback(
		() =>
			actions
				.map(
					(action) =>
						`${action.id}:${action.isActive(editor) ? '1' : '0'}:${
							action.isAvailable?.(editor) === false ? '0' : '1'
						}`
				)
				.join('|') +
			'|' +
			panels
				.map(
					(panel) =>
						`${panel.id}:${panel.isActive?.(editor) ? '1' : '0'}:${
							panel.isAvailable?.(editor) === false ? '0' : '1'
						}:${panel.label(editor)}`
				)
				.join('|'),
		[editor, actions, panels]
	);

	return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};

export const BubbleMenu = ({
	editor,
	actions,
	link,
	panel,
	labels = defaultLabels,
	label,
	openLinkRequest = 0,
	focusRequest = 0
}: BubbleMenuProps) => {
	const [openPanelId, setOpenPanelId] = useState<string | null>(null);
	// A dropdown panel open below the toolbar, which stays.
	const [dropdownId, setDropdownId] = useState<string | null>(null);
	const [focusedIndex, setFocusedIndex] = useState(0);
	const [seenLinkRequest, setSeenLinkRequest] = useState(openLinkRequest);
	const toolbarRef = useRef<HTMLDivElement>(null);
	const panelButtonRefs = useRef(new Map<string, HTMLButtonElement | null>());
	// Which panel button to focus once the toolbar comes back. A ref, not
	// state: the button does not exist while its panel is open, so the
	// focus has to be claimed when it mounts rather than when the panel
	// closes — and that needs no re-render of its own.
	const pendingFocusRef = useRef<string | null>(null);

	const hasTextColor = TEXT_COLOR_MARK in editor.schema.marks;
	const hasFont =
		FONT_FAMILY_MARK in editor.schema.marks ||
		FONT_SIZE_MARK in editor.schema.marks;
	const panels = useMemo(() => {
		const resolved: BubbleMenuPanel[] = [];
		if (hasFont) resolved.push(fontPanel(labels));
		if (hasTextColor) resolved.push(colorPanel(labels));
		if (link) resolved.push(LINK_PANEL);
		if (panel) resolved.push(...(Array.isArray(panel) ? panel : [panel]));
		return resolved;
	}, [hasFont, hasTextColor, labels, link, panel]);

	// Subscribing re-runs this component whenever the marks under the
	// selection change, which is what keeps `aria-pressed` honest.
	useActionSignature(editor, actions, panels);

	const visibleActions = actions.filter(
		(action) => action.isAvailable?.(editor) !== false
	);
	const visiblePanels = panels.filter(
		(entry) => entry.isAvailable?.(editor) !== false
	);
	const buttonCount = visibleActions.length + visiblePanels.length;
	// Clamped during render rather than corrected in an effect: an action can
	// disappear mid-selection, and a cascading re-render to fix the index
	// would be a frame of focus pointing at nothing.
	const activeIndex = Math.min(focusedIndex, Math.max(buttonCount - 1, 0));

	const focusButton = useCallback((index: number) => {
		const buttons = toolbarRef.current?.querySelectorAll<HTMLButtonElement>(
			'[data-bubble-button]'
		);
		buttons?.[index]?.focus();
	}, []);

	const moveFocus = useCallback(
		(next: number) => {
			setFocusedIndex(next);
			focusButton(next);
		},
		[focusButton]
	);

	const onToolbarKeyDown = useCallback(
		(event: ReactKeyboardEvent<HTMLDivElement>) => {
			if (buttonCount === 0) return;

			switch (event.key) {
				case 'ArrowRight':
					event.preventDefault();
					moveFocus((activeIndex + 1) % buttonCount);
					break;
				case 'ArrowLeft':
					event.preventDefault();
					moveFocus((activeIndex - 1 + buttonCount) % buttonCount);
					break;
				case 'Home':
					event.preventDefault();
					moveFocus(0);
					break;
				case 'End':
					event.preventDefault();
					moveFocus(buttonCount - 1);
					break;
				case 'Escape':
					event.preventDefault();
					editor.commands.focus();
					break;
				default:
					break;
			}
		},
		[buttonCount, activeIndex, moveFocus, editor]
	);

	// `Alt+F10`. The menu may only just be appearing — the selection that
	// shows it was set by the same key — so the focus is retried for a few
	// frames until the toolbar is on screen.
	useEffect(() => {
		if (focusRequest === 0) return;
		let frame = 0;
		let tries = 0;
		const attempt = () => {
			const button =
				toolbarRef.current?.querySelector<HTMLButtonElement>(
					'[data-bubble-button][tabindex="0"]'
				) ??
				toolbarRef.current?.querySelector<HTMLButtonElement>(
					'[data-bubble-button]'
				);
			button?.focus();
			if (button && button.ownerDocument.activeElement === button) return;
			tries += 1;
			if (tries < 30) frame = requestAnimationFrame(attempt);
		};
		attempt();
		return () => cancelAnimationFrame(frame);
	}, [focusRequest]);

	// A dropdown belongs to the selection it was opened for.
	useEffect(() => {
		const close = () => setDropdownId(null);
		editor.on('selectionUpdate', close);
		return () => {
			editor.off('selectionUpdate', close);
		};
	}, [editor]);

	const closePanel = useCallback(() => {
		pendingFocusRef.current = openPanelId;
		setOpenPanelId(null);
	}, [openPanelId]);

	const closeDropdown = useCallback(() => {
		if (dropdownId) panelButtonRefs.current.get(dropdownId)?.focus();
		setDropdownId(null);
	}, [dropdownId]);

	// Below the button that opened it, kept inside the toolbar's width
	// where it fits. The menu root is the dropdown's parent.
	const placeDropdown = useCallback(
		(node: HTMLDivElement | null) => {
			const button = dropdownId
				? panelButtonRefs.current.get(dropdownId)
				: null;
			const root = node?.parentElement;
			if (!node || !button || !root) return;
			const room = root.offsetWidth - node.offsetWidth;
			node.style.left = `${Math.max(0, Math.min(button.offsetLeft, room))}px`;
		},
		[dropdownId]
	);

	// Adjusting state from a changed prop during render, rather than in an
	// effect — the effect version renders the toolbar once before swapping to
	// the link editor, which steals the focus the shortcut just placed.
	if (openLinkRequest !== seenLinkRequest) {
		setSeenLinkRequest(openLinkRequest);
		setOpenPanelId(LINK_PANEL.id);
	}

	const activePanel = panels.find((entry) => entry.id === openPanelId);
	const dropdown = visiblePanels.find((entry) => entry.id === dropdownId);
	const DropdownComponent = dropdown?.component;
	if (activePanel) {
		const PanelComponent = activePanel.component;
		return (
			<div className="blockleaf-bubble-menu">
				<PanelComponent
					editor={editor}
					labels={labels}
					onClose={closePanel}
				/>
			</div>
		);
	}

	const toolbar = (
		<div
			ref={toolbarRef}
			role="toolbar"
			aria-label={label ?? labels.bubbleMenu.toolbar}
			aria-orientation="horizontal"
			className="blockleaf-bubble-menu"
			onKeyDown={onToolbarKeyDown}
		>
			{visibleActions.map((action, index) => (
				<button
					key={action.id}
					type="button"
					data-bubble-button=""
					data-action={action.id}
					className="blockleaf-bubble-menu__button"
					aria-pressed={action.isActive(editor)}
					aria-label={action.title}
					title={
						action.shortcut
							? `${action.title} (${action.shortcut})`
							: action.title
					}
					tabIndex={index === activeIndex ? 0 : -1}
					onFocus={() => setFocusedIndex(index)}
					onClick={() => action.run(editor)}
				>
					<span aria-hidden="true">{renderIcon(action.icon)}</span>
				</button>
			))}

			{visiblePanels.map((entry, offset) => {
				const index = visibleActions.length + offset;
				const entryLabel = entry.label(editor);
				return (
					<button
						key={entry.id}
						ref={(node) => {
							panelButtonRefs.current.set(entry.id, node);
							if (node && pendingFocusRef.current === entry.id) {
								pendingFocusRef.current = null;
								node.focus();
							}
						}}
						type="button"
						data-bubble-button=""
						data-action={entry.id}
						className={
							entry.dropdown
								? 'blockleaf-bubble-menu__button blockleaf-bubble-menu__button--dropdown'
								: 'blockleaf-bubble-menu__button'
						}
						aria-pressed={entry.isActive?.(editor) ?? false}
						aria-label={entryLabel}
						aria-haspopup="dialog"
						aria-expanded={
							entry.dropdown ? dropdownId === entry.id : undefined
						}
						title={
							entry.shortcut
								? `${entryLabel} (${entry.shortcut})`
								: entryLabel
						}
						tabIndex={index === activeIndex ? 0 : -1}
						onFocus={() => setFocusedIndex(index)}
						onClick={() => {
							if (!entry.dropdown) {
								setOpenPanelId(entry.id);
								return;
							}
							setDropdownId((open) =>
								open === entry.id ? null : entry.id
							);
						}}
					>
						<span aria-hidden="true">{renderIcon(entry.icon)}</span>
						{entry.dropdown ? (
							<ChevronDownIcon aria-hidden="true" />
						) : null}
					</button>
				);
			})}
		</div>
	);

	// Beside the toolbar rather than around it, so opening one never
	// remounts the toolbar and takes the focus off its button. Both sit in
	// the positioned menu root, which the dropdown is placed against.
	return (
		<>
			{toolbar}
			{dropdown && DropdownComponent ? (
				<div
					ref={placeDropdown}
					role="dialog"
					aria-label={dropdown.label(editor)}
					className="blockleaf-bubble-menu blockleaf-bubble-menu__dropdown"
				>
					<DropdownComponent
						key={dropdown.id}
						editor={editor}
						labels={labels}
						onClose={closeDropdown}
						refocus={false}
					/>
				</div>
			) : null}
		</>
	);
};
