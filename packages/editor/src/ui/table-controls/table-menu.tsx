import { useMemo, useRef, useState } from 'react';

import { actionsForAxis } from './actions.js';
import { cellAlignPanel } from './cell-align-panel.js';
import { cellColorPanel } from './cell-color-panel.js';
import { ChevronRightIcon } from './icons.js';
import type { TableAction, TableMenuProps } from './types.js';
import { elementDirection } from '../../core/direction.js';
import { defaultLabels } from '../../core/labels.js';
import { CheckIcon } from '../bubble-menu/icons.js';
import type { BubbleMenuPanel } from '../bubble-menu/types.js';
import { MenuFlyout } from '../menu-flyout.js';

const renderIcon = (icon: TableAction['icon']) => {
	if (!icon) return null;
	if (typeof icon === 'function') {
		const IconComponent = icon;
		return <IconComponent />;
	}
	return icon;
};

/** A menu entry: a row or column action, or a submenu it opens beside it. */
type MenuEntry =
	| { kind: 'panel'; id: string; panel: BubbleMenuPanel }
	| { kind: 'action'; id: string; action: TableAction };

/** The open submenu, and whether it took focus (a hover leaves it be). */
type OpenPanel = { id: string; focus: boolean; anchor: HTMLElement | null };

export const TableMenu = ({
	editor,
	actions,
	labels = defaultLabels,
	axis,
	onClose,
	onBeforeRun
}: TableMenuProps) => {
	const [activeIndex, setActiveIndexState] = useState(0);
	// Read by the keys as well, so an Enter pressed straight after an arrow
	// acts on the entry the arrow reached, before the menu has re-rendered.
	const activeRef = useRef(0);
	const setActiveIndex = (next: number | ((current: number) => number)) => {
		const value =
			typeof next === 'function' ? next(activeRef.current) : next;
		activeRef.current = value;
		setActiveIndexState(value);
	};
	const [openPanel, setOpenPanel] = useState<OpenPanel | null>(null);
	const dir = elementDirection(editor.view.dom);
	const theme = editor.view.dom
		.closest('.blockleaf-editor')
		?.getAttribute('data-theme');
	const menuRef = useRef<HTMLDivElement>(null);
	const itemRefs = useRef(new Map<string, HTMLButtonElement | null>());

	// The cell colours and alignment, for the whole row or column the menu
	// has selected, so formatting it is one step from the handle.
	const panels = useMemo(
		() => [cellColorPanel(labels), cellAlignPanel(labels)],
		[labels]
	);

	const entries: MenuEntry[] = [
		...panels
			.filter((panel) => panel.isAvailable?.(editor) !== false)
			.map((panel): MenuEntry => ({
				kind: 'panel',
				id: panel.id,
				panel
			})),
		...actionsForAxis(actions, axis)
			.filter((action) => action.isAvailable?.(editor) !== false)
			.map((action): MenuEntry => ({
				kind: 'action',
				id: action.id,
				action
			}))
	];

	/** Back to the menu from a submenu, with the focus. */
	const closePanel = () => {
		setOpenPanel(null);
		menuRef.current?.focus();
	};

	const runEntry = (index: number) => {
		const entry = entries[index];
		if (!entry) return;
		if (entry.kind === 'panel') {
			setOpenPanel({
				id: entry.panel.id,
				focus: true,
				anchor: itemRefs.current.get(entry.panel.id) ?? null
			});
			return;
		}
		onBeforeRun?.(entry.action);
		entry.action.run(editor);
		onClose();
	};

	const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (entries.length === 0) return;

		switch (event.key) {
			case 'ArrowDown':
				event.preventDefault();
				setOpenPanel(null);
				setActiveIndex((current) => (current + 1) % entries.length);
				break;
			case 'ArrowUp':
				event.preventDefault();
				setOpenPanel(null);
				setActiveIndex(
					(current) => (current - 1 + entries.length) % entries.length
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
				setActiveIndex(entries.length - 1);
				break;
			case 'Enter':
				event.preventDefault();
				runEntry(activeRef.current);
				break;
			case 'ArrowRight':
			case 'ArrowLeft':
				// The arrow that points at a submenu opens it.
				if (
					entries[activeRef.current]?.kind === 'panel' &&
					event.key === (dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight')
				) {
					event.preventDefault();
					runEntry(activeRef.current);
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

	const active = entries[activeIndex];
	const shown = panels.find((panel) => panel.id === openPanel?.id);
	const PanelComponent = shown?.component;

	return (
		<>
			<div
				ref={(node) => {
					menuRef.current = node;
					// Focused once as it opens, not on every render.
					if (node && !node.dataset.focused) {
						node.dataset.focused = '';
						node.focus();
					}
				}}
				role="menu"
				aria-label={
					axis === 'row'
						? labels.table.rowActions
						: labels.table.columnActions
				}
				aria-activedescendant={
					active ? `blockleaf-table-action-${active.id}` : undefined
				}
				tabIndex={-1}
				className="blockleaf-table-menu"
				onKeyDown={onKeyDown}
			>
				{entries.map((entry, index) => {
					const common = {
						id: `blockleaf-table-action-${entry.id}`,
						'data-active': index === activeIndex,
						tabIndex: -1,
						className: 'blockleaf-table-menu__item',
						onClick: () => runEntry(index),
						// Moved, not entered: a menu opened from the keyboard
						// can appear under a resting pointer, and must not lose
						// its place to it.
						onMouseMove: (
							event: React.MouseEvent<HTMLButtonElement>
						) => {
							if (activeRef.current !== index)
								setActiveIndex(index);
							// Hovering a submenu's entry shows it; any other
							// entry puts it away.
							const wanted =
								entry.kind === 'panel' ? entry.panel.id : null;
							if ((openPanel?.id ?? null) === wanted) return;
							setOpenPanel(
								entry.kind === 'panel'
									? {
											id: entry.panel.id,
											focus: false,
											anchor: event.currentTarget
										}
									: null
							);
						}
					};
					if (entry.kind === 'panel') {
						const { panel } = entry;
						return (
							<button
								key={entry.id}
								ref={(node) => {
									itemRefs.current.set(entry.id, node);
								}}
								type="button"
								role="menuitem"
								aria-haspopup="dialog"
								aria-expanded={openPanel?.id === panel.id}
								{...common}
							>
								<span
									className="blockleaf-table-menu__icon"
									aria-hidden="true"
								>
									{renderIcon(panel.icon)}
								</span>
								<span>{panel.label(editor)}</span>
								<span
									className="blockleaf-table-menu__check blockleaf-table-menu__more"
									aria-hidden="true"
								>
									<ChevronRightIcon />
								</span>
							</button>
						);
					}
					const { action } = entry;
					const isActive = action.isActive?.(editor);
					return (
						<button
							key={entry.id}
							type="button"
							role={
								action.isActive
									? 'menuitemcheckbox'
									: 'menuitem'
							}
							aria-checked={
								action.isActive ? isActive : undefined
							}
							data-danger={action.danger ? '' : undefined}
							{...common}
						>
							{action.icon && (
								<span
									className="blockleaf-table-menu__icon"
									aria-hidden="true"
								>
									{renderIcon(action.icon)}
								</span>
							)}
							<span>{action.title}</span>
							{isActive && (
								<span
									className="blockleaf-table-menu__check"
									aria-hidden="true"
								>
									<CheckIcon />
								</span>
							)}
						</button>
					);
				})}
			</div>
			{shown && PanelComponent && openPanel && (
				<MenuFlyout
					anchor={openPanel.anchor}
					label={shown.label(editor)}
					theme={theme}
					dir={dir}
				>
					{/* A pick applies to every cell of the row or column and
					    comes back to the menu, which stays open. */}
					<PanelComponent
						key={`${shown.id}-${openPanel.focus ? 'focus' : 'hover'}`}
						editor={editor}
						labels={labels}
						onClose={closePanel}
						autoFocus={openPanel.focus}
						refocus={false}
					/>
				</MenuFlyout>
			)}
		</>
	);
};
