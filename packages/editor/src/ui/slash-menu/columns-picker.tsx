import {
	forwardRef,
	useImperativeHandle,
	useState,
	type KeyboardEvent as ReactKeyboardEvent
} from 'react';

import type { SlashMenuRef, SlashPickerProps } from './types.js';
import { defaultLabels } from '../../core/labels.js';
// Types only: the command comes with the columns block.
import type {} from '../../core/nodes/columns.js';

/**
 * The fewest and most columns a row holds. Repeated rather than imported,
 * so the slash menu works in an editor that leaves the columns block out.
 */
const MIN_COLUMNS = 2;
const MAX_COLUMNS = 6;
const DEFAULT_COLUMNS = 2;

const counts = Array.from(
	{ length: MAX_COLUMNS - MIN_COLUMNS + 1 },
	(_, index) => index + MIN_COLUMNS
);

const clamp = (count: number) =>
	Math.min(Math.max(count, MIN_COLUMNS), MAX_COLUMNS);

/**
 * How many columns to insert, two to six, chosen by pointer or by arrow
 * key. It starts on two. The row is built by `insertColumns`; the picker
 * only chooses the number.
 */
export const ColumnsPicker = /* @__PURE__ */ forwardRef<
	SlashMenuRef,
	SlashPickerProps
>(function ColumnsPicker(
	{ editor, range: commandRange, onCancel, labels = defaultLabels },
	ref
) {
	const [count, setCount] = useState(DEFAULT_COLUMNS);

	const insert = (next: number) => {
		editor
			.chain()
			.focus()
			.deleteRange(commandRange)
			.insertColumns(clamp(next))
			.run();
	};

	const handleKey = (key: string): boolean => {
		switch (key) {
			case 'ArrowRight':
			case 'ArrowDown':
				setCount((current) => clamp(current + 1));
				return true;
			case 'ArrowLeft':
			case 'ArrowUp':
				setCount((current) => clamp(current - 1));
				return true;
			case 'Enter':
				insert(count);
				return true;
			case 'Escape':
			case 'Backspace':
				onCancel();
				return true;
			default:
				if (/^[2-6]$/.test(key)) {
					insert(Number(key));
					return true;
				}
				return false;
		}
	};

	useImperativeHandle(ref, () => ({
		onKeyDown: ({ event }) => handleKey(event.key)
	}));

	return (
		<div
			className="blockleaf-columns-picker"
			role="application"
			aria-label={labels.slashMenu.columnCount}
			onKeyDown={(event: ReactKeyboardEvent<HTMLDivElement>) => {
				if (handleKey(event.key)) {
					event.preventDefault();
				}
			}}
		>
			<div
				className="blockleaf-columns-picker__options"
				role="presentation"
			>
				{counts.map((option) => (
					<button
						key={option}
						type="button"
						tabIndex={-1}
						data-count={option}
						data-selected={option === count}
						aria-label={labels.slashMenu.columnCountSummary(option)}
						className="blockleaf-columns-picker__option"
						onMouseEnter={() => setCount(option)}
						onClick={() => insert(option)}
					>
						<span
							className="blockleaf-columns-picker__preview"
							aria-hidden="true"
						>
							{Array.from({ length: option }, (_, index) => (
								<span key={index} />
							))}
						</span>
						{option}
					</button>
				))}
			</div>

			<p
				className="blockleaf-columns-picker__label"
				aria-live="polite"
			>
				{labels.slashMenu.columnCountSummary(count)}
			</p>
		</div>
	);
});
