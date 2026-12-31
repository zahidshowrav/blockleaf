import { useState, type FormEvent } from 'react';

import type { BubbleMenuPanelProps } from './types.js';
import {
	FONT_SIZE_MARK,
	MAX_FONT_SIZE,
	MIN_FONT_SIZE
} from '../../core/constants.js';
import { defaultLabels } from '../../core/labels.js';
import { readFontSize } from '../../core/marks/font-size.js';

/** The size the selected text is drawn at, for text with no size of its own. */
const drawnSize = ({ view, state }: BubbleMenuPanelProps['editor']) => {
	const { node } = view.domAtPos(state.selection.from);
	const element = node instanceof Element ? node : node.parentElement;
	const size =
		element && Number.parseFloat(getComputedStyle(element).fontSize);
	return size ? String(Math.round(size * 10) / 10) : undefined;
};

/** Takes any size. Enter applies it, and an empty field takes the size off. */
export const FontSizeField = ({
	editor,
	labels = defaultLabels,
	onClose
}: BubbleMenuPanelProps) => {
	const [value, setValue] = useState(() =>
		String(editor.getAttributes(FONT_SIZE_MARK).size ?? '')
	);
	const [placeholder] = useState(() => drawnSize(editor));
	const [rejected, setRejected] = useState(false);

	const apply = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		// Text the browser cannot read as a number reaches `value` as empty.
		const unreadable =
			event.currentTarget.querySelector('input')?.validity.badInput;
		const size = readFontSize(Number(value));
		if (unreadable || (value && !size)) {
			setRejected(true);
			return;
		}
		const chain = editor.chain().focus();
		if (size) chain.setFontSize(size).run();
		else chain.unsetFontSize().run();
		onClose();
	};

	return (
		<form
			noValidate
			onSubmit={apply}
		>
			<input
				type="number"
				inputMode="decimal"
				min={MIN_FONT_SIZE}
				max={MAX_FONT_SIZE}
				className="blockleaf-bubble-menu__panel-input blockleaf-font-panel__custom"
				aria-label={labels.font.customSize}
				aria-invalid={rejected}
				placeholder={placeholder}
				value={value}
				onChange={(event) => {
					setValue(event.target.value);
					setRejected(false);
				}}
				onKeyDown={(event) => {
					if (event.key !== 'Escape') return;
					event.preventDefault();
					onClose();
				}}
			/>
		</form>
	);
};
