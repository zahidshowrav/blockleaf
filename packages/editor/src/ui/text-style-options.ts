import { Extension, type Editor } from '@tiptap/core';

import { FONT_FAMILIES, FONT_SIZES, TEXT_COLORS } from '../core/constants.js';
import { defaultLabels, type ResolvedLabels } from '../core/labels.js';
import { readFontSize } from '../core/marks/font-size.js';
import { readStyleToken } from '../core/marks/token-mark.js';

/** A list that replaces the built-in one, or a function that changes it. */
export type OptionList<Option> =
	readonly Option[] | ((defaults: Option[]) => readonly Option[]);

/** A font or a colour in a menu. */
export type StyleOption = {
	/**
	 * The token stored in the document: lower case, a letter first, at most
	 * 32 characters. The stylesheet gives it its look.
	 */
	value: string;
	/** The name shown. Defaults to the built-in name, or to the token. */
	name?: string;
};

/**
 * What the text style menus offer. Taking an option away only hides it: a
 * document that already uses it still shows it.
 */
export type TextStyleOptions = {
	/** The sizes to pick from, in pixels. Any size can still be typed. */
	fontSizes?: OptionList<number>;
	/** The typefaces. Each is drawn with `--bl-font-<value>`. */
	fontFamilies?: OptionList<StyleOption>;
	/** The colours for text. Each is drawn with `--bl-text-<value>`. */
	textColors?: OptionList<StyleOption>;
	/**
	 * The background colours, for text, blocks and table cells. Each is
	 * drawn with `--bl-highlight-<value>`.
	 */
	backgroundColors?: OptionList<StyleOption>;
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

/** Options with their names. One the document could not store is left out. */
const named = (
	list: OptionList<StyleOption> | undefined,
	tokens: readonly string[],
	names: Record<string, string>
): Required<StyleOption>[] =>
	resolve<StyleOption>(
		list,
		tokens.map((value) => ({ value }))
	)
		.filter(({ value }) => readStyleToken(value))
		.map(({ value, name }) => ({
			value,
			name: name ?? names[value] ?? value
		}));

export const fontFamilyOptions = (editor: Editor, labels: ResolvedLabels) =>
	named(optionsOf(editor).fontFamilies, FONT_FAMILIES, labels.font.families);

/** Which palette: the custom properties are `--bl-<kind>-<value>`. */
export type ColorKind = 'text' | 'highlight';

export const colorOptions = (
	editor: Editor,
	kind: ColorKind,
	labels: ResolvedLabels
) => {
	const { textColors, backgroundColors } = optionsOf(editor);
	return named(
		kind === 'text' ? textColors : backgroundColors,
		TEXT_COLORS,
		labels.textColor.colors
	);
};

/** Whether there is any colour to offer, of either kind or of one. */
export const hasColors = (
	editor: Editor,
	kinds: readonly ColorKind[] = ['text', 'highlight']
): boolean =>
	kinds.some((kind) => colorOptions(editor, kind, defaultLabels).length > 0);

/** The sizes to offer. One the document could not store is left out. */
export const fontSizeOptions = (editor: Editor): number[] =>
	resolve(optionsOf(editor).fontSizes, [...FONT_SIZES]).filter(readFontSize);
