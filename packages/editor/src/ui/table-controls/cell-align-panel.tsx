import { useCallback, useMemo } from 'react';

import type { CellPanelProps } from './cell-color-panel.js';
import {
	AlignBottomIcon,
	AlignMiddleIcon,
	AlignTopIcon,
	CellAlignIcon
} from './icons.js';
import { defaultLabels, type ResolvedLabels } from '../../core/labels.js';
import {
	readVerticalAlign,
	sharedCellTextAlign,
	targetCells,
	type CellVerticalAlignment
} from '../../core/table-cell-format.js';
import type { TextAlignment } from '../../core/text-align.js';
import { TokenGroup, type TokenOption } from '../bubble-menu/token-group.js';
import type { BubbleMenuPanel } from '../bubble-menu/types.js';
import {
	AlignCenterIcon,
	AlignLeftIcon,
	AlignRightIcon
} from '../image/icons.js';

/**
 * The cell alignment panel: left, center and right for the text, and top,
 * middle and bottom for where it sits, each its own radio group. Picking
 * applies to every selected cell and closes.
 */
export const CellAlignPanel = ({
	editor,
	labels = defaultLabels,
	onClose,
	autoFocus = true,
	refocus = true,
	tablePos
}: CellPanelProps) => {
	const chain = useCallback(
		() => (refocus ? editor.chain().focus() : editor.chain()),
		[editor, refocus]
	);
	const names = labels.table.alignments;
	const horizontal = sharedCellTextAlign(editor.state, tablePos);
	// The top is the default, so a cell with no value is at the top.
	const verticals = new Set(
		targetCells(editor.state, tablePos).map(
			({ node }) => readVerticalAlign(node.attrs.verticalAlign) ?? 'top'
		)
	);
	const [onlyVertical] = verticals;
	const vertical = verticals.size === 1 ? (onlyVertical ?? null) : null;

	const horizontalOptions = useMemo<TokenOption[]>(
		() => [
			{ value: 'left', name: names.left, content: <AlignLeftIcon /> },
			{
				value: 'center',
				name: names.center,
				content: <AlignCenterIcon />
			},
			{ value: 'right', name: names.right, content: <AlignRightIcon /> }
		],
		[names]
	);

	const verticalOptions = useMemo<TokenOption[]>(
		() => [
			{ value: 'top', name: names.top, content: <AlignTopIcon /> },
			{
				value: 'middle',
				name: names.middle,
				content: <AlignMiddleIcon />
			},
			{
				value: 'bottom',
				name: names.bottom,
				content: <AlignBottomIcon />
			}
		],
		[names]
	);

	const pickHorizontal = useCallback(
		(value: string | null) => {
			chain()
				.setCellTextAlign(value as TextAlignment | null, tablePos)
				.run();
			onClose();
		},
		[chain, onClose, tablePos]
	);

	const pickVertical = useCallback(
		(value: string | null) => {
			chain()
				.setCellVerticalAlign(
					value as CellVerticalAlignment | null,
					tablePos
				)
				.run();
			onClose();
		},
		[chain, onClose, tablePos]
	);

	return (
		<div className="blockleaf-color-panel blockleaf-cell-align-panel">
			<TokenGroup
				label={labels.table.horizontalAlign}
				options={horizontalOptions}
				current={horizontal}
				onPick={pickHorizontal}
				onEscape={onClose}
				autoFocus={autoFocus}
				className="blockleaf-color-panel__group"
			/>
			<TokenGroup
				label={labels.table.verticalAlign}
				options={verticalOptions}
				current={vertical}
				onPick={pickVertical}
				onEscape={onClose}
				className="blockleaf-color-panel__group"
			/>
		</div>
	);
};

/** The cell menu's alignment button, where the cell commands are loaded. */
export const cellAlignPanel = (labels: ResolvedLabels): BubbleMenuPanel => ({
	id: 'cell-align',
	dropdown: true,
	label: () => labels.table.cellAlign,
	icon: CellAlignIcon,
	isAvailable: (editor) => 'setCellVerticalAlign' in editor.commands,
	component: CellAlignPanel
});
