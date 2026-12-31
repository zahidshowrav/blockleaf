import { useMemo } from 'react';

import { TokenGroup, type TokenGroupProps } from './token-group.js';
import type { BubbleMenuPanelProps } from './types.js';
import { defaultLabels } from '../../core/labels.js';
import { colorOptions, type ColorKind } from '../text-style-options.js';

type ColorGroupProps = Pick<BubbleMenuPanelProps, 'editor' | 'labels'> &
	Omit<TokenGroupProps, 'options' | 'className'> & { kind: ColorKind };

/**
 * One palette, as a radio group: "Default" and each colour the editor
 * offers, shown on a letter. Every menu that picks a colour is built of
 * these. Nothing where a host offers no colours of the kind.
 */
export const ColorGroup = ({
	editor,
	labels = defaultLabels,
	kind,
	...group
}: ColorGroupProps) => {
	const options = useMemo(() => {
		// A menu can sit on `document.body`, outside the editor whose
		// properties hold the colours, so each is read from the editor.
		const styles = getComputedStyle(editor.view.dom);
		return colorOptions(editor, kind, labels).map(({ value, name }) => {
			const property = `--bl-${kind}-${value}`;
			const color =
				styles.getPropertyValue(property) || `var(${property})`;
			return {
				value,
				name,
				content: (
					<span
						aria-hidden="true"
						className={
							kind === 'highlight'
								? 'blockleaf-color-panel__background'
								: undefined
						}
						style={
							kind === 'highlight'
								? { background: color }
								: { color }
						}
					>
						A
					</span>
				)
			};
		});
	}, [editor, kind, labels]);

	if (options.length === 0) return null;
	return (
		<TokenGroup
			{...group}
			options={[
				{ value: null, name: labels.textColor.none, content: 'A' },
				...options
			]}
			className="blockleaf-color-panel__group"
		/>
	);
};
