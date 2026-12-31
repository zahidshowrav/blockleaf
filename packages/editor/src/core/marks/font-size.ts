import { Mark } from '@tiptap/core';

import { tokenMarkConfig } from './token-mark.js';
import { FONT_SIZE_MARK, MAX_FONT_SIZE, MIN_FONT_SIZE } from '../constants.js';

/** A stored or typed size, kept only if it is a number in range. */
export const readFontSize = (value: unknown): number | undefined =>
	typeof value === 'number' &&
	value >= MIN_FONT_SIZE &&
	value <= MAX_FONT_SIZE
		? value
		: undefined;

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		fontSize: {
			/** Sets the selection in a size, in pixels, from 1 to 400. */
			setFontSize: (size: number) => ReturnType;
			/** Takes the size off the selection. */
			unsetFontSize: () => ReturnType;
		};
	}
}

/**
 * Font size: a number of pixels, as in a word processor. A number rather
 * than CSS text, so nothing but a size can reach `style`. A mark of its own.
 */
export const FontSize = /* @__PURE__ */ Mark.create({
	name: FONT_SIZE_MARK,

	...tokenMarkConfig({
		attribute: 'size',
		dataAttribute: 'data-font-size',
		read: readFontSize,
		parse: Number,
		style: (size) => `font-size: ${size}px`
	}),

	addCommands() {
		return {
			setFontSize:
				(size) =>
				({ commands }) =>
					readFontSize(size)
						? commands.setMark(this.name, { size })
						: false,
			unsetFontSize:
				() =>
				({ commands }) =>
					commands.unsetMark(this.name)
		};
	}
});
