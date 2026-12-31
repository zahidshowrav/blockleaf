import { Extension, type Editor } from '@tiptap/core';

import { FONT_SIZES } from '../core/constants.js';
import { readFontSize } from '../core/marks/font-size.js';

/** A list that replaces the built-in one, or a function that changes it. */
export type OptionList<Option> =
	readonly Option[] | ((defaults: Option[]) => readonly Option[]);

/**
 * What the text style menus offer. Taking an option away only hides it: a
 * document that already uses it still shows it.
 */
export type TextStyleOptions = {
	/** The sizes to pick from, in pixels. Any size can still be typed. */
	fontSizes?: OptionList<number>;
};

const resolve = <Option>(
	list: OptionList<Option> | undefined,
	defaults: Option[]
): readonly Option[] =>
	typeof list === 'function' ? list(defaults) : (list ?? defaults);

const NAME = 'textStyleOptions';

/**
 * Holds the menus' options, so every menu that offers a text style reads
 * the same ones from the editor.
 */
export const TextStyleOptionsExtension =
	/* @__PURE__ */ Extension.create<TextStyleOptions>({
		name: NAME,
		addStorage() {
			return this.options;
		}
	});

const optionsOf = (editor: Editor): TextStyleOptions =>
	(editor.storage as unknown as Record<string, TextStyleOptions | undefined>)[
		NAME
	] ?? {};

/** The sizes to offer. One the document could not store is left out. */
export const fontSizeOptions = (editor: Editor): number[] =>
	resolve(optionsOf(editor).fontSizes, [...FONT_SIZES]).filter(readFontSize);
