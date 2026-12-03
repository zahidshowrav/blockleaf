import {
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
	type KeyboardEvent as ReactKeyboardEvent
} from 'react';

import type { EmojiItemsFn } from './types.js';
import { useEmojiSections, type EmojiSection } from './use-emoji-sections.js';
import { type EmojiItem } from '../../core/emoji/search.js';
import { defaultLabels, type ResolvedLabels } from '../../core/labels.js';

/** Emoji in each row of the grid. The stylesheet draws the same number. */
export const EMOJI_PICKER_COLUMNS = 9;

export interface EmojiPickerProps {
	/** Called with the emoji picked, by click, Enter or Tab. */
	onPick: (item: EmojiItem) => void;
	/** Called on Escape. */
	onCancel: () => void;
	/** The resolved label set. */
	labels?: ResolvedLabels;
	/**
	 * Where the emoji come from. Defaults to the built-in list, shown in
	 * Unicode's groups. A host's own list is shown as one section.
	 */
	items?: EmojiItemsFn;
}

interface Layout {
	/** Every emoji shown, in order. */
	flat: EmojiItem[];
	/** Each row of the grid, as indexes into `flat`. */
	rows: number[][];
	/** The row each index of `flat` is in. */
	rowOf: number[];
}

/** Rows break at every section, so a group starts on its own line. */
const layOut = (sections: EmojiSection[]): Layout => {
	const flat: EmojiItem[] = [];
	const rows: number[][] = [];
	const rowOf: number[] = [];
	for (const section of sections) {
		section.items.forEach((item, index) => {
			if (index % EMOJI_PICKER_COLUMNS === 0) rows.push([]);
			rowOf.push(rows.length - 1);
			rows[rows.length - 1]!.push(flat.length);
			flat.push(item);
		});
	}
	return { flat, rows, rowOf };
};

/** The index one row up or down, in the same column or the row's last. */
const verticalMove = (layout: Layout, from: number, by: -1 | 1) => {
	const row = layout.rowOf[from];
	if (row === undefined) return from;
	const target = layout.rows[row + by];
	if (!target) return from;
	const column = layout.rows[row]!.indexOf(from);
	return target[Math.min(column, target.length - 1)]!;
};

/**
 * The `/emoji` picker: a search field over a grid of emoji in Unicode's
 * groups, and a line naming the one under the pointer or the arrow keys.
 *
 * The field keeps the focus: typing searches, by name or keyword, and
 * `:tada` works as well as `tada`. The arrow keys move through the grid,
 * Enter picks, and Escape goes back.
 */
export const EmojiPicker = ({
	onPick,
	onCancel,
	labels = defaultLabels,
	items
}: EmojiPickerProps) => {
	const [value, setValue] = useState('');
	const [active, setActive] = useState(0);
	const sections = useEmojiSections(value, labels, items);
	const layout = useMemo(() => layOut(sections ?? []), [sections]);
	const field = useRef<HTMLInputElement>(null);
	const list = useRef<HTMLDivElement>(null);
	const id = useId();
	const optionId = (index: number) => `${id}-emoji-${index}`;
	const current = layout.flat[active];

	// Grouped together per project conventions.
	useEffect(() => {
		field.current?.focus();
	}, []);
	useEffect(() => {
		list.current
			?.querySelector(`[id="${id}-emoji-${active}"]`)
			?.scrollIntoView({ block: 'nearest' });
	}, [active, id, sections]);

	const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
		const last = layout.flat.length - 1;
		// The grid runs right to left in a right-to-left page.
		const rtl =
			event.currentTarget.ownerDocument.defaultView?.getComputedStyle(
				event.currentTarget
			).direction === 'rtl';
		let next: number;
		switch (event.key) {
			case 'ArrowRight':
				next = Math.min(active + (rtl ? -1 : 1), last);
				break;
			case 'ArrowLeft':
				next = Math.min(active + (rtl ? 1 : -1), last);
				break;
			case 'ArrowDown':
				next = verticalMove(layout, active, 1);
				break;
			case 'ArrowUp':
				next = verticalMove(layout, active, -1);
				break;
			case 'Enter':
			case 'Tab':
				if (!current) return;
				event.preventDefault();
				onPick(current);
				return;
			case 'Escape':
				event.preventDefault();
				onCancel();
				return;
			default:
				return;
		}
		event.preventDefault();
		setActive(Math.max(0, next));
	};

	let index = 0;
	return (
		<div className="blockleaf-emoji-picker">
			<input
				ref={field}
				className="blockleaf-emoji-picker__search"
				type="search"
				role="combobox"
				aria-expanded="true"
				aria-autocomplete="list"
				aria-controls={`${id}-list`}
				aria-activedescendant={current ? optionId(active) : undefined}
				aria-label={labels.emoji.search}
				placeholder={labels.emoji.searchPlaceholder}
				autoComplete="off"
				spellCheck={false}
				value={value}
				onChange={(event) => {
					setValue(event.target.value);
					// A new search starts on its best match.
					setActive(0);
				}}
				onKeyDown={onKeyDown}
			/>

			<div
				ref={list}
				id={`${id}-list`}
				role="listbox"
				aria-label={labels.emoji.menu}
				className="blockleaf-emoji-picker__list"
			>
				{sections?.map((section) => (
					<div
						key={section.id}
						role="group"
						aria-labelledby={`${id}-${section.id}`}
					>
						<div
							id={`${id}-${section.id}`}
							className="blockleaf-emoji-picker__heading"
							role="presentation"
						>
							{section.title}
						</div>
						<div
							className="blockleaf-emoji-picker__grid"
							role="presentation"
						>
							{section.items.map((item) => {
								const at = index++;
								return (
									<div
										key={item.emoji}
										id={optionId(at)}
										role="option"
										aria-selected={at === active}
										aria-label={item.name}
										className="blockleaf-emoji-picker__emoji"
										// The field keeps the focus.
										onMouseDown={(event) =>
											event.preventDefault()
										}
										onMouseEnter={() => setActive(at)}
										onClick={() => onPick(item)}
									>
										{item.emoji}
									</div>
								);
							})}
						</div>
					</div>
				))}
			</div>

			{sections === null || layout.flat.length === 0 ? (
				<p
					className="blockleaf-emoji-picker__status"
					role="status"
				>
					{sections === null
						? labels.emoji.loading
						: labels.emoji.empty}
				</p>
			) : (
				<p
					className="blockleaf-emoji-picker__footer"
					aria-hidden="true"
				>
					<span className="blockleaf-emoji-picker__preview">
						{current?.emoji}
					</span>
					<span className="blockleaf-emoji-picker__name">
						{current?.name}
					</span>
				</p>
			)}
		</div>
	);
};
