import { useEffect, useState } from 'react';

import { loadBuiltInEmoji } from './load.js';
import type { EmojiItemsFn } from './types.js';
import { searchEmoji, type EmojiItem } from '../../core/emoji/search.js';
import { type ResolvedLabels } from '../../core/labels.js';

/** A titled run of emoji in the picker's grid. */
export interface EmojiSection {
	id: string;
	title: string;
	items: EmojiItem[];
}

/** The most a search shows. Past this, more letters narrow it better. */
const MAX_RESULTS = 200;

/**
 * What the search field holds, as a search: `:tada` and `:tada:` are the
 * shortcode for `tada`.
 */
export const searchTerm = (value: string): string =>
	value.trim().replace(/^:+/, '').replace(/:+$/, '');

/**
 * The sections the picker shows for a search: every group when the field
 * is empty, or one section of what matched. With a host's own `items`, what
 * it returns, in one section, since it has no groups. `null` while the
 * list loads.
 */
export const useEmojiSections = (
	value: string,
	labels: ResolvedLabels,
	items?: EmojiItemsFn
): EmojiSection[] | null => {
	const [sections, setSections] = useState<EmojiSection[] | null>(null);
	const query = searchTerm(value);

	useEffect(() => {
		let current = true;
		const found = (title: string, list: EmojiItem[]) => [
			{ id: 'results', title, items: list }
		];

		const next: Promise<EmojiSection[]> = items
			? Promise.resolve(items({ query })).then((list) =>
					found(
						query ? labels.emoji.results : labels.emoji.menu,
						list
					)
				)
			: loadBuiltInEmoji().then(({ items: all, groups }) =>
					query
						? found(
								labels.emoji.results,
								searchEmoji(all, query, MAX_RESULTS)
							)
						: groups.map((group) => ({
								id: group.id,
								title: labels.emoji.groups[group.id],
								items: group.items
							}))
				);

		next.then(
			(result) => {
				if (current) setSections(result);
			},
			() => {
				if (current) setSections([]);
			}
		);
		return () => {
			current = false;
		};
	}, [query, items, labels]);

	return sections;
};
