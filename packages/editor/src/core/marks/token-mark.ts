import { mergeAttributes, type MarkConfig } from '@tiptap/core';

import { STYLE_TOKEN } from '../constants.js';

/** A stored or pasted token, kept only if it is one. */
export const readStyleToken = (value: unknown): string | undefined =>
	typeof value === 'string' && STYLE_TOKEN.test(value) ? value : undefined;

interface TokenMarkOptions<Value extends string | number> {
	/** The one attribute the mark stores — `color`, `family`, `size`. */
	attribute: string;
	/** The HTML attribute that carries the token — `data-color`. */
	dataAttribute: string;
	/** The stored value, kept only if it is valid. */
	read: (value: unknown) => Value | undefined;
	/** The value in the HTML attribute, which is always text. */
	parse?: (text: string | null) => unknown;
	/** The inline CSS a value resolves to. */
	style: (value: Value) => string;
}

/**
 * The parts every one-value mark shares: one attribute, a `<span>` that
 * carries it in a data attribute and draws it with an inline style, and
 * parsing that keeps only a valid value. Text colour and font family store
 * a token, font size a number; each is this plus its own commands.
 */
export const tokenMarkConfig = <Value extends string | number>({
	attribute,
	dataAttribute,
	read,
	parse = (text) => text,
	style
}: TokenMarkOptions<Value>): Pick<
	MarkConfig,
	'addAttributes' | 'parseHTML' | 'renderHTML'
> => ({
	addAttributes() {
		return {
			[attribute]: {
				default: null,
				parseHTML: (element) =>
					read(parse(element.getAttribute(dataAttribute))) ?? null,
				renderHTML: (attributes) => {
					const value = read(attributes[attribute]);
					return value
						? { [dataAttribute]: value, style: style(value) }
						: {};
				}
			}
		};
	},

	parseHTML() {
		return [
			{
				tag: `span[${dataAttribute}]`,
				getAttrs: (element) =>
					read(parse(element.getAttribute(dataAttribute)))
						? null
						: false
			}
		];
	},

	renderHTML({ HTMLAttributes }) {
		return ['span', mergeAttributes(HTMLAttributes), 0];
	}
});
