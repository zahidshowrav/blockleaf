import { useCallback } from 'react';

import { CellColorIcon } from './icons.js';
import { defaultLabels, type ResolvedLabels } from '../../core/labels.js';
import { sharedCellAttribute } from '../../core/table-cell-format.js';
import { ColorGroup } from '../bubble-menu/color-group.js';
import type {
	BubbleMenuPanel,
	BubbleMenuPanelProps
} from '../bubble-menu/types.js';
import { colorOptions, hasColors } from '../text-style-options.js';

export type CellPanelProps = BubbleMenuPanelProps & {
	/**
	 * The table whose every cell the panel formats. Without it, the
	 * selected cells.
	 */
	tablePos?: number;
};

/**
 * The cell colour panel: the background, then the text colour, each
 * "Default" and the colours as one radio group. A pick colours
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

	const hasBackground = colorOptions(editor, 'highlight', labels).length > 0;
	const hasText = colorOptions(editor, 'text', labels).length > 0;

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
			{hasBackground ? (
				<>
					<div
						className="blockleaf-color-panel__title"
						aria-hidden="true"
					>
						{labels.table.cellBackground}
					</div>
					<ColorGroup
						editor={editor}
						labels={labels}
						kind="highlight"
						label={labels.table.cellBackground}
						current={background}
						onPick={pickBackground}
						onEscape={onClose}
						autoFocus={autoFocus}
					/>
				</>
			) : null}
			{hasText ? (
				<>
					<div
						className="blockleaf-color-panel__title"
						aria-hidden="true"
					>
						{labels.table.cellTextColor}
					</div>
					<ColorGroup
						editor={editor}
						labels={labels}
						kind="text"
						label={labels.table.cellTextColor}
						current={text}
						onPick={pickText}
						onEscape={onClose}
						autoFocus={autoFocus && !hasBackground}
					/>
				</>
			) : null}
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
	isAvailable: (editor) =>
		'setCellTextColor' in editor.commands && hasColors(editor),
	component: CellColorPanel
});
