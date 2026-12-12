import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState
} from 'react';
import { createPortal } from 'react-dom';

import type { BlockAction, BlockMenuProps } from './types.js';
import { elementDirection } from '../../core/direction.js';
import { defaultLabels } from '../../core/labels.js';
import { MenuFlyout } from '../menu-flyout.js';
import { ChevronRightIcon } from '../table-controls/icons.js';

const renderIcon = (icon: BlockAction['icon']) => {
	if (!icon) return null;
	if (typeof icon === 'function') {
		const IconComponent = icon;
		return <IconComponent />;
	}
	return icon;
};

/** Space between the handle and the menu, in px. */
const MENU_GAP = 4;

/** Keeps the menu off the very edge of the window, in px. */
const VIEWPORT_MARGIN = 8;

export const BlockMenu = ({
	editor,
	actions,
	labels = defaultLabels,
	pos,
	onClose,
	anchor
}: BlockMenuProps) => {
	const [activeIndex, setActiveIndex] = useState(0);
	const [placement, setPlacement] = useState<{
		top: number;
		left: number;
	} | null>(null);
	const menuRef = useRef<HTMLDivElement>(null);
	// The submenu open beside an entry, and whether it took the focus: one
	// opened by hovering leaves it in the menu.
	const [openPanel, setOpenPanel] = useState<{
		id: string;
		focus: boolean;
		anchor: HTMLElement | null;
	} | null>(null);

	const dir = elementDirection(editor.view.dom);

	const visible = actions.filter(
		(action) => action.isAvailable?.(editor, pos) !== false
	);

	const groups = visible.reduce<
		Array<{
			group: string;
			items: Array<{ action: BlockAction; index: number }>;
		}>
	>((accumulated, action, index) => {
		const existing = accumulated.find(
			(entry) => entry.group === action.group
		);
		if (existing) {
			existing.items.push({ action, index });
		} else {
			accumulated.push({
				group: action.group,
				items: [{ action, index }]
			});
		}
		return accumulated;
	}, []);

	// Left unmemoised on purpose: `visible` and `groups` are derived during
	// render, so a `useCallback` over them is memoisation the React Compiler
	// cannot preserve — and it bails out of optimising the whole component
	// rather than keeping it.
	const runAction = (index: number, anchor?: HTMLElement | null) => {
		const action = visible[index];
		if (!action) return;
		if (action.panel) {
			action.run(editor, pos);
			setOpenPanel({
				id: action.id,
				focus: true,
				anchor:
					anchor ??
					menuRef.current?.querySelector<HTMLElement>(
						`[data-index="${index}"]`
					) ??
					null
			});
			return;
		}
		action.run(editor, pos);
		onClose();
	};

	/** Back to the menu from a submenu, with the focus. */
	const closePanel = () => {
		setOpenPanel(null);
		menuRef.current?.focus();
	};

	const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (visible.length === 0) return;

		switch (event.key) {
			case 'ArrowDown':
				event.preventDefault();
				setOpenPanel(null);
				setActiveIndex((current) => (current + 1) % visible.length);
				break;
			case 'ArrowUp':
				event.preventDefault();
				setOpenPanel(null);
				setActiveIndex(
					(current) => (current - 1 + visible.length) % visible.length
				);
				break;
			case 'Home':
				event.preventDefault();
				setOpenPanel(null);
				setActiveIndex(0);
				break;
			case 'End':
				event.preventDefault();
				setOpenPanel(null);
				setActiveIndex(visible.length - 1);
				break;
			case 'Enter':
				event.preventDefault();
				runAction(activeIndex);
				break;
			case 'ArrowRight':
			case 'ArrowLeft':
				// The arrow that points at a submenu opens it.
				if (
					visible[activeIndex]?.panel &&
					event.key === (dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight')
				) {
					event.preventDefault();
					runAction(activeIndex);
				}
				break;
			case 'Escape':
				event.preventDefault();
				onClose();
				break;
			default:
				break;
		}
	};

	/**
	 * Positions the menu against the handle's rect in viewport coordinates.
	 *
	 * It is portalled to `document.body` rather than rendered inside the
	 * handle because the editor is routinely given a box with
	 * `overflow: auto`, which clipped the menu — and, since an absolutely
	 * positioned descendant still counts towards a scroll container's
	 * `scrollHeight`, opening it grew the scrollbar.
	 */
	const place = useCallback(() => {
		const menu = menuRef.current;
		if (!anchor || !menu) return;

		const rect = anchor.getBoundingClientRect();
		const { offsetHeight, offsetWidth } = menu;
		const below = rect.bottom + MENU_GAP;
		const flip =
			below + offsetHeight > window.innerHeight - VIEWPORT_MARGIN;

		setPlacement({
			top: flip
				? Math.max(VIEWPORT_MARGIN, rect.top - MENU_GAP - offsetHeight)
				: below,
			left: Math.max(
				VIEWPORT_MARGIN,
				Math.min(
					rect.left,
					window.innerWidth - offsetWidth - VIEWPORT_MARGIN
				)
			)
		});
	}, [anchor]);

	// Grouped together per project conventions.
	useLayoutEffect(() => {
		place();
	}, [place]);

	useEffect(() => {
		menuRef.current?.focus();
	}, []);

	useEffect(() => {
		const reposition = () => place();
		// Capturing, so a scroll inside the editor's own box is seen too.
		window.addEventListener('scroll', reposition, true);
		window.addEventListener('resize', reposition);
		return () => {
			window.removeEventListener('scroll', reposition, true);
			window.removeEventListener('resize', reposition);
		};
	}, [place]);

	useEffect(() => {
		const onPointerDown = (event: PointerEvent) => {
			const target = event.target as Node | null;
			if (!target) return;
			if (menuRef.current?.contains(target)) return;
			if (anchor?.contains(target)) return;
			// Its submenu sits outside it.
			if (
				target instanceof Element &&
				target.closest('.blockleaf-menu-flyout')
			) {
				return;
			}
			onClose();
		};

		document.addEventListener('pointerdown', onPointerDown, true);
		return () =>
			document.removeEventListener('pointerdown', onPointerDown, true);
	}, [anchor, onClose]);

	const active = visible[activeIndex];

	if (typeof document === 'undefined') return null;

	// Mounted on the body, so the editor's `data-theme` has to be carried
	// over — the same thing the slash menu does for the same reason.
	const theme = anchor
		?.closest('.blockleaf-editor')
		?.getAttribute('data-theme');
	const shown = visible.find((action) => action.id === openPanel?.id);
	const Panel = shown?.panel;

	const menu = (
		<div
			ref={menuRef}
			role="menu"
			aria-label={labels.blockMenu.menu}
			aria-activedescendant={
				active ? `blockleaf-block-action-${active.id}` : undefined
			}
			// In the tab order, not merely focusable in script: the menu is a
			// scroll container, and a keyboard user who cannot reach it cannot
			// scroll it. `aria-activedescendant` still drives what is announced.
			tabIndex={0}
			className="blockleaf-block-menu"
			data-theme={theme ?? undefined}
			// And its direction, which may not be the page's.
			dir={dir}
			// `useLayoutEffect` sets these before the browser paints, so the
			// menu never shows at the fallback origin. It is not hidden until
			// then, because that would take it out of the accessibility tree.
			style={{ top: placement?.top ?? 0, left: placement?.left ?? 0 }}
			onKeyDown={onKeyDown}
		>
			{groups.map(({ group, items }) => (
				<div
					key={group}
					role="group"
					aria-label={group}
					className="blockleaf-block-menu__group"
				>
					<div
						className="blockleaf-block-menu__group-title"
						role="presentation"
					>
						{group}
					</div>
					{items.map(({ action, index }) => (
						<button
							key={action.id}
							id={`blockleaf-block-action-${action.id}`}
							type="button"
							role="menuitem"
							data-index={index}
							data-active={index === activeIndex}
							data-danger={action.danger ? '' : undefined}
							aria-current={
								action.isActive?.(editor, pos)
									? 'true'
									: undefined
							}
							tabIndex={-1}
							className="blockleaf-block-menu__item"
							aria-haspopup={action.panel ? 'dialog' : undefined}
							aria-expanded={
								action.panel
									? openPanel?.id === action.id
									: undefined
							}
							onClick={(event) =>
								runAction(index, event.currentTarget)
							}
							// Moved, not entered, so a menu that opens under a
							// resting pointer keeps its place.
							onMouseMove={(event) => {
								if (index !== activeIndex)
									setActiveIndex(index);
								// Hovering a submenu's entry shows it; any
								// other entry puts it away.
								const wanted = action.panel ? action.id : null;
								if ((openPanel?.id ?? null) === wanted) return;
								setOpenPanel(
									action.panel
										? {
												id: action.id,
												focus: false,
												anchor: event.currentTarget
											}
										: null
								);
							}}
						>
							{action.icon && (
								<span
									className="blockleaf-block-menu__icon"
									aria-hidden="true"
								>
									{renderIcon(action.icon)}
								</span>
							)}
							<span className="blockleaf-block-menu__title">
								{action.title}
							</span>
							{action.panel && (
								<span
									className="blockleaf-block-menu__more"
									aria-hidden="true"
								>
									<ChevronRightIcon />
								</span>
							)}
						</button>
					))}
				</div>
			))}
		</div>
	);

	return createPortal(
		<>
			{menu}
			{shown && Panel && openPanel && (
				<MenuFlyout
					anchor={openPanel.anchor}
					label={shown.title}
					theme={theme}
					dir={dir}
				>
					{/* A pick comes back to the menu, which stays open. */}
					<Panel
						key={`${shown.id}-${openPanel.focus ? 'focus' : 'hover'}`}
						editor={editor}
						labels={labels}
						pos={pos}
						onClose={closePanel}
						autoFocus={openPanel.focus}
						refocus={false}
					/>
				</MenuFlyout>
			)}
		</>,
		document.body
	);
};
