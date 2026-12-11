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

export type CellPanelProps = BubbleMenuPanelProps & {
	/**
	 * The table whose every cell the panel formats. Without it, the
	 * selected cells.
	 */
	tablePos?: number;
};

/**
 * The cell colour panel: the background, then the text colour, each
 * "Default" and the nine colour tokens as one radio group. A pick colours
 * every selected cell and closes.
 */
export const CellColorPanel = ({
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
	const background = sharedCellAttribute(
		editor.state,
		'backgroundColor',
		tablePos
	);
	const text = sharedCellAttribute(editor.state, 'textColor', tablePos);

	const backgroundOptions = useMemo<TokenOption[]>(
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

	const textOptions = useMemo<TokenOption[]>(
		() => [
			{ value: null, name: labels.textColor.none, content: 'A' },
			...TEXT_COLORS.map((color) => ({
				value: color,
				name: labels.textColor.colors[color],
				content: (
					<span
						aria-hidden="true"
						style={{
							color: `var(--bl-text-${color}, currentColor)`
						}}
					>
						A
					</span>
				)
			}))
		],
		[labels]
	);

	const pickBackground = useCallback(
		(color: string | null) => {
			chain().setCellBackground(color, tablePos).run();
			onClose();
		},
		[chain, onClose, tablePos]
	);

	const pickText = useCallback(
		(color: string | null) => {
			chain().setCellTextColor(color, tablePos).run();
			onClose();
		},
		[chain, onClose, tablePos]
	);

	return (
		<div className="blockleaf-color-panel">
			<div
				className="blockleaf-color-panel__title"
				aria-hidden="true"
			>
				{labels.table.cellBackground}
			</div>
			<TokenGroup
				label={labels.table.cellBackground}
				options={backgroundOptions}
				current={background}
				onPick={pickBackground}
				onEscape={onClose}
				autoFocus={autoFocus}
				className="blockleaf-color-panel__group"
			/>
			<div
				className="blockleaf-color-panel__title"
				aria-hidden="true"
			>
				{labels.table.cellTextColor}
			</div>
			<TokenGroup
				label={labels.table.cellTextColor}
				options={textOptions}
				current={text}
				onPick={pickText}
				onEscape={onClose}
				className="blockleaf-color-panel__group"
			/>
		</div>
	);
};

/** The cell menu's colour button, where the cell colour commands are loaded. */
export const cellColorPanel = (labels: ResolvedLabels): BubbleMenuPanel => ({
	id: 'cell-color',
	dropdown: true,
	label: () => labels.table.cellColor,
	icon: CellColorIcon,
	isActive: (editor) =>
		sharedCellAttribute(editor.state, 'backgroundColor') !== null ||
		sharedCellAttribute(editor.state, 'textColor') !== null,
	isAvailable: (editor) => 'setCellTextColor' in editor.commands,
	component: CellColorPanel
});
