import { useCallback } from 'react';

import { ColorGroup } from './color-group.js';
import type { BubbleMenuPanelProps } from './types.js';
import { HIGHLIGHT_MARK, TEXT_COLOR_MARK } from '../../core/constants.js';
import { defaultLabels } from '../../core/labels.js';
import { colorOptions } from '../text-style-options.js';

/**
 * The colour panel: text colour and background colour,
 * each a radio group of its own.
 * Picking applies the colour and closes. The background group is left out
 * where there is no highlight mark — the minimal preset.
 */
export const ColorPanel = ({
	editor,
	labels = defaultLabels,
	onClose
}: BubbleMenuPanelProps) => {
	const hasText =
		TEXT_COLOR_MARK in editor.schema.marks &&
		colorOptions(editor, 'text', labels).length > 0;
	const hasBackground = HIGHLIGHT_MARK in editor.schema.marks;
	const currentText =
		(editor.getAttributes(TEXT_COLOR_MARK).color as string | undefined) ??
		null;
	const currentBackground =
		(editor.getAttributes(HIGHLIGHT_MARK).color as string | undefined) ??
		null;

	const pickText = useCallback(
		(color: string | null) => {
			const chain = editor.chain().focus();
			if (color) chain.setTextColor(color).run();
			else chain.unsetTextColor().run();
			onClose();
		},
		[editor, onClose]
	);

	const pickBackground = useCallback(
		(color: string | null) => {
			const chain = editor.chain().focus();
			if (color) chain.setHighlight({ color }).run();
			else chain.unsetHighlight().run();
			onClose();
		},
		[editor, onClose]
	);

	return (
		<div className="blockleaf-color-panel">
			{hasText ? (
				<ColorGroup
					editor={editor}
					labels={labels}
					label={labels.textColor.text}
					kind="text"
					current={currentText}
					onPick={pickText}
					onEscape={onClose}
					autoFocus
				/>
			) : null}
			{hasBackground ? (
				<ColorGroup
					editor={editor}
					labels={labels}
					label={labels.textColor.background}
					kind="highlight"
					current={currentBackground}
					onPick={pickBackground}
					onEscape={onClose}
					autoFocus={!hasText}
				/>
			) : null}
		</div>
	);
};
