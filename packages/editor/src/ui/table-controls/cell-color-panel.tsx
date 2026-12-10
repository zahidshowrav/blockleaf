import { useCallback, useMemo } from 'react';

import { CellColorIcon } from './icons.js';
import { TEXT_COLORS } from '../../core/constants.js';
import { defaultLabels, type ResolvedLabels } from '../../core/labels.js';
import { sharedCellAttribute } from '../../core/table-cell-format.js';
import { TokenGroup, type TokenOption } from '../bubble-menu/token-group.js';
import type {
	BubbleMenuPanel,
	BubbleMenuPanelProps
} from '../bubble-menu/types.js';

/**
 * The cell colour panel: "Default" and the nine colour tokens, as one radio
 * group. Picking colours every selected cell and closes.
 */
export const CellColorPanel = ({
	editor,
	labels = defaultLabels,
	onClose
}: BubbleMenuPanelProps) => {
	const current = sharedCellAttribute(editor.state, 'backgroundColor');

	const options = useMemo<TokenOption[]>(
		() => [
			{
				value: null,
				name: labels.textColor.none,
				content: (
					<span
						aria-hidden="true"
						className="blockleaf-color-panel__background blockleaf-color-panel__none"
					/>
				)
			},
			...TEXT_COLORS.map((color) => ({
				value: color,
				name: labels.textColor.colors[color],
				content: (
					<span
						aria-hidden="true"
						className="blockleaf-color-panel__background"
						style={{ background: `var(--bl-highlight-${color})` }}
					/>
				)
			}))
		],
		[labels]
	);

	const pick = useCallback(
		(color: string | null) => {
			editor.chain().focus().setCellBackground(color).run();
			onClose();
		},
		[editor, onClose]
	);

	return (
		<div className="blockleaf-color-panel">
			<TokenGroup
				label={labels.table.cellColor}
				options={options}
				current={current}
				onPick={pick}
				onEscape={onClose}
				autoFocus
				className="blockleaf-color-panel__group"
			/>
		</div>
	);
};

/** The cell menu's colour button, where the cell colour command is loaded. */
export const cellColorPanel = (labels: ResolvedLabels): BubbleMenuPanel => ({
	id: 'cell-color',
	label: () => labels.table.cellColor,
	icon: CellColorIcon,
	isActive: (editor) =>
		sharedCellAttribute(editor.state, 'backgroundColor') !== null,
	isAvailable: (editor) => 'setCellBackground' in editor.commands,
	component: CellColorPanel
});
