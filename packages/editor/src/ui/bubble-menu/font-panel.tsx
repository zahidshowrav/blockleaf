import { useCallback, useMemo } from 'react';

import { FontSizeField } from './font-size-field.js';
import { TokenGroup, type TokenOption } from './token-group.js';
import type { BubbleMenuPanelProps } from './types.js';
import {
	FONT_FAMILIES,
	FONT_FAMILY_MARK,
	FONT_SIZE_MARK
} from '../../core/constants.js';
import { defaultLabels } from '../../core/labels.js';
import { fontSizeOptions } from '../text-style-options.js';

/**
 * The font panel: the family, each shown in its own face, then the size, a
 * field for any number above a group of common ones. Picking applies it and
 * closes. A part whose mark is not loaded is left out.
 */
export const FontPanel = ({
	editor,
	labels = defaultLabels,
	onClose
}: BubbleMenuPanelProps) => {
	const hasFamily = FONT_FAMILY_MARK in editor.schema.marks;
	const hasSize = FONT_SIZE_MARK in editor.schema.marks;
	const currentFamily =
		(editor.getAttributes(FONT_FAMILY_MARK).family as string | undefined) ??
		null;
	const size = editor.getAttributes(FONT_SIZE_MARK).size as
		number | undefined;

	const familyOptions = useMemo<TokenOption[]>(
		() => [
			{ value: null, name: labels.font.none, content: labels.font.none },
			...FONT_FAMILIES.map((family) => ({
				value: family,
				name: labels.font.families[family],
				content: (
					<span
						style={{
							fontFamily: `var(--bl-font-${family}, inherit)`
						}}
					>
						{labels.font.families[family]}
					</span>
				)
			}))
		],
		[labels]
	);

	const sizeOptions = useMemo<TokenOption[]>(
		() => [
			{ value: null, name: labels.font.none, content: labels.font.none },
			...fontSizeOptions(editor)
				.map(String)
				.map((value) => ({
					value,
					name: value,
					content: value
				}))
		],
		[editor, labels]
	);

	const pickSize = useCallback(
		(size: string | null) => {
			const chain = editor.chain().focus();
			if (size) chain.setFontSize(Number(size)).run();
			else chain.unsetFontSize().run();
			onClose();
		},
		[editor, onClose]
	);

	const pickFamily = useCallback(
		(family: string | null) => {
			const chain = editor.chain().focus();
			if (family) chain.setFontFamily(family).run();
			else chain.unsetFontFamily().run();
			onClose();
		},
		[editor, onClose]
	);

	return (
		<div className="blockleaf-font-panel">
			{hasFamily ? (
				<TokenGroup
					label={labels.font.family}
					options={familyOptions}
					current={currentFamily}
					onPick={pickFamily}
					onEscape={onClose}
					autoFocus
					className="blockleaf-font-panel__group"
				/>
			) : null}
			{hasSize ? (
				<div className="blockleaf-font-panel__size">
					<FontSizeField
						editor={editor}
						labels={labels}
						onClose={onClose}
					/>
					<TokenGroup
						label={labels.font.size}
						options={sizeOptions}
						current={size ? String(size) : null}
						onPick={pickSize}
						onEscape={onClose}
						autoFocus={!hasFamily}
						className="blockleaf-font-panel__group"
					/>
				</div>
			) : null}
		</div>
	);
};
