import { ColorPanel } from './color-panel.js';
import { FontPanel } from './font-panel.js';
import { FontIcon, TextColorIcon } from './icons.js';
import type { BubbleMenuPanel } from './types.js';
import {
	FONT_FAMILY_MARK,
	FONT_SIZE_MARK,
	HIGHLIGHT_MARK,
	TEXT_COLOR_MARK
} from '../../core/constants.js';
import { type ResolvedLabels } from '../../core/labels.js';
import { hasColors } from '../text-style-options.js';

/**
 * The font and colour panels, for a toolbar that formats text. Each is
 * offered only where its marks are in the schema. The image, media and
 * caption toolbars do not have them: they act on a block, not on text.
 */
export const createTextPanels = (labels: ResolvedLabels): BubbleMenuPanel[] => [
	{
		id: 'font',
		label: () => labels.font.button,
		icon: FontIcon,
		isActive: (editor) =>
			editor.isActive(FONT_FAMILY_MARK) ||
			editor.isActive(FONT_SIZE_MARK),
		isAvailable: (editor) =>
			FONT_FAMILY_MARK in editor.schema.marks ||
			FONT_SIZE_MARK in editor.schema.marks,
		component: FontPanel
	},
	{
		id: 'color',
		label: () => labels.textColor.button,
		icon: TextColorIcon,
		isActive: (editor) =>
			editor.isActive(TEXT_COLOR_MARK) ||
			Boolean(editor.getAttributes(HIGHLIGHT_MARK).color),
		isAvailable: (editor) =>
			TEXT_COLOR_MARK in editor.schema.marks && hasColors(editor),
		component: ColorPanel
	}
];
