import { useEffect, useMemo, useRef, useState } from 'react';

import { actionsForAxis } from './actions.js';
import { cellAlignPanel } from './cell-align-panel.js';
import { cellColorPanel } from './cell-color-panel.js';
import { ChevronRightIcon } from './icons.js';
import type { TableAction, TableMenuProps } from './types.js';
import { defaultLabels } from '../../core/labels.js';
import { CheckIcon } from '../bubble-menu/icons.js';
import type { BubbleMenuPanel } from '../bubble-menu/types.js';

const renderIcon = (icon: TableAction['icon']) => {
	if (!icon) return null;
	if (typeof icon === 'function') {
		const IconComponent = icon;
		return <IconComponent />;
	}
	return icon;
};

/** A menu entry: a row or column action, or a panel it opens in place. */
type MenuEntry =
	| { kind: 'panel'; id: string; panel: BubbleMenuPanel }
	| { kind: 'action'; id: string; action: TableAction };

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
	const [openPanelId, setOpenPanelId] = useState<string | null>(null);
	const menuRef = useRef<HTMLDivElement>(null);

	// The cell colour and alignment, for the whole row or column the menu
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

	const runEntry = (index: number) => {
		const entry = entries[index];
		if (!entry) return;
		if (entry.kind === 'panel') {
			setOpenPanelId(entry.panel.id);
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
				setActiveIndex((current) => (current + 1) % entries.length);
				break;
			case 'ArrowUp':
				event.preventDefault();
				setActiveIndex(
					(current) => (current - 1 + entries.length) % entries.length
				);
				break;
			case 'Home':
				event.preventDefault();
				setActiveIndex(0);
				break;
			case 'End':
				event.preventDefault();
				setActiveIndex(entries.length - 1);
				break;
			case 'Enter':
			case 'ArrowRight':
				if (
					event.key === 'ArrowRight' &&
					entries[activeRef.current]?.kind !== 'panel'
				)
					break;
				event.preventDefault();
				runEntry(activeRef.current);
				break;
			case 'Escape':
				event.preventDefault();
				onClose();
				break;
			default:
				break;
		}
	};

	useEffect(() => {
		if (!openPanelId) menuRef.current?.focus();
	}, [openPanelId]);

	const openPanel = panels.find((panel) => panel.id === openPanelId);
	if (openPanel) {
		const PanelComponent = openPanel.component;
		// A pick applies to every cell of the row or column and closes the
		// menu, as does Escape.
		return (
			<div className="blockleaf-table-menu blockleaf-table-menu--panel">
				<PanelComponent
					editor={editor}
					labels={labels}
					onClose={onClose}
				/>
			</div>
		);
	}

	const active = entries[activeIndex];

	return (
		<div
			ref={menuRef}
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
					// Moved, not entered: a menu opened from the keyboard can
					// appear under a resting pointer, and must not lose its
					// place to it.
					onMouseMove: () => {
						if (activeRef.current !== index) setActiveIndex(index);
					}
				};
				if (entry.kind === 'panel') {
					const { panel } = entry;
					return (
						<button
							key={entry.id}
							type="button"
							role="menuitem"
							aria-haspopup="dialog"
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
						role={action.isActive ? 'menuitemcheckbox' : 'menuitem'}
						aria-checked={action.isActive ? isActive : undefined}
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
	);
};
