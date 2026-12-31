import { fireEvent, render, screen } from '@testing-library/react';
import { Editor, type JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FEATURE, standardWithout } from './preset.js';
import { createExtensions } from '../src/core/extensions.js';
import { defaultLabels } from '../src/core/labels.js';
import { SCHEMA_VERSION } from '../src/core/schema.js';
import { FONT_SIZES, FontSize, withTextStyle } from '../src/text-style.js';
import { FontPanel } from '../src/ui/bubble-menu/font-panel.js';
import { TextStyleOptionsExtension } from '../src/ui/text-style-options.js';
import { validateDocument } from '../src/validate.js';

let editor: Editor | null = null;

const open = (
	content: string,
	extensions = withTextStyle(createExtensions('standard'))
) => {
	editor = new Editor({ extensions, content });
	return editor;
};

afterEach(() => {
	editor?.destroy();
	editor = null;
});

const runs = (instance: Editor): JSONContent[] =>
	(instance.getJSON().content?.[0]?.content ?? []) as JSONContent[];

const selectTwo = (instance: Editor) =>
	instance.commands.setTextSelection({ from: 5, to: 8 });

describe('font size (PA-11)', () => {
	describe('stored shape (F18, F26)', () => {
		it('stores a number, on a mark of its own', () => {
			const instance = open('<p>one two three</p>');
			selectTwo(instance);
			instance.commands.setFontSize(14);

			expect(runs(instance)[1]).toEqual({
				type: 'text',
				text: 'two',
				marks: [{ type: 'fontSize', attrs: { size: 14 } }]
			});
		});

		it('writes the size in pixels, and reads it back', () => {
			const first = open('<p>one two three</p>');
			selectTwo(first);
			first.commands.setFontSize(10.5);
			const html = first.getHTML();
			first.destroy();

			expect(html).toContain(
				'<span data-font-size="10.5" style="font-size: 10.5px;">two</span>'
			);
			expect(runs(open(html))[1]?.marks).toEqual([
				{ type: 'fontSize', attrs: { size: 10.5 } }
			]);
		});

		it('refuses a size out of range, and leaves a pasted length as plain text', () => {
			const instance = open(
				'<p><span style="font-size: 18px">a</span> <span data-font-size="18px">b</span> <span data-font-size="999">c</span></p>'
			);

			expect(runs(instance)).toEqual([{ type: 'text', text: 'a b c' }]);
			instance.commands.selectAll();
			for (const size of [0, -4, 401, Number.NaN, Infinity]) {
				expect(instance.commands.setFontSize(size)).toBe(false);
			}
		});

		it('validates any number in range, and refuses CSS text', () => {
			const doc = (size: unknown) => ({
				type: 'doc',
				attrs: { schemaVersion: SCHEMA_VERSION },
				content: [
					{
						type: 'paragraph',
						content: [
							{
								type: 'text',
								text: 'x',
								marks: [{ type: 'fontSize', attrs: { size } }]
							}
						]
					}
				]
			});

			for (const size of [...FONT_SIZES, 1, 13, 10.5, 400]) {
				expect(() => validateDocument(doc(size))).not.toThrow();
			}
			for (const size of ['14px', '14', 'lg', 0, 401]) {
				expect(() => validateDocument(doc(size))).toThrow();
			}
		});
	});

	describe('font panel', () => {
		it('adds a size group after the family, each a tab stop of its own', () => {
			const instance = open('<p>one two three</p>');
			selectTwo(instance);
			instance.commands.setFontSize(12);
			render(
				<FontPanel
					editor={instance}
					labels={defaultLabels}
					onClose={vi.fn()}
				/>
			);

			const groups = screen.getAllByRole('radiogroup');
			expect(
				groups.map((group) => group.getAttribute('aria-label'))
			).toEqual(['Typeface', 'Size']);
			const size = screen.getByRole('radiogroup', { name: 'Size' });
			expect(
				[...size.querySelectorAll('[role="radio"]')].map((radio) =>
					radio.getAttribute('aria-label')
				)
			).toEqual(['Default', ...FONT_SIZES.map(String)]);
			expect(
				screen
					.getByRole('radio', { name: '12' })
					.getAttribute('tabindex')
			).toBe('0');
			// Focus starts in the family group, not here.
			expect(
				screen.getByRole('radio', { name: 'Default', checked: true })
			).toBe(document.activeElement);
		});

		it('applies a size and closes', () => {
			const instance = open('<p>one two three</p>');
			selectTwo(instance);
			const onClose = vi.fn();
			render(
				<FontPanel
					editor={instance}
					labels={defaultLabels}
					onClose={onClose}
				/>
			);

			fireEvent.click(screen.getByRole('radio', { name: '18' }));
			expect(runs(instance)[1]?.marks).toEqual([
				{ type: 'fontSize', attrs: { size: 18 } }
			]);
			expect(onClose).toHaveBeenCalled();
		});

		const field = () =>
			screen.getByRole<HTMLInputElement>('spinbutton', {
				name: 'Custom size'
			});

		const type = (value: string) => {
			fireEvent.change(field(), { target: { value } });
			fireEvent.submit(field().form!);
		};

		it('takes any size typed into the field, and an empty one takes it off', () => {
			const instance = open('<p>one two three</p>');
			selectTwo(instance);
			const onClose = vi.fn();
			const panel = (
				<FontPanel
					editor={instance}
					labels={defaultLabels}
					onClose={onClose}
				/>
			);
			const view = render(panel);
			type('13');
			expect(runs(instance)[1]?.marks).toEqual([
				{ type: 'fontSize', attrs: { size: 13 } }
			]);
			expect(onClose).toHaveBeenCalledTimes(1);
			view.unmount();

			// A size that is not in the list shows in the field.
			render(panel);
			expect(field().value).toBe('13');
			type('');
			expect(runs(instance)).toEqual([
				{ type: 'text', text: 'one two three' }
			]);
		});

		it('marks a size out of range as invalid and stays open', () => {
			const instance = open('<p>one two three</p>');
			selectTwo(instance);
			const onClose = vi.fn();
			render(
				<FontPanel
					editor={instance}
					labels={defaultLabels}
					onClose={onClose}
				/>
			);
			type('500');
			expect(field().getAttribute('aria-invalid')).toBe('true');
			expect(onClose).not.toHaveBeenCalled();
			expect(runs(instance)).toHaveLength(1);
		});

		it.each([
			['a list', [13, 15], ['13', '15']],
			[
				'a function of the defaults',
				(sizes: number[]) => [...sizes.filter((size) => size < 10), 13],
				['8', '9', '13']
			],
			['a list with a size no document can store', [0, 20], ['20']]
		])('offers the sizes a host sets with %s', (_, fontSizes, expected) => {
			const instance = open('<p>one two three</p>', [
				...createExtensions('standard'),
				TextStyleOptionsExtension.configure({ fontSizes })
			]);
			selectTwo(instance);
			render(
				<FontPanel
					editor={instance}
					labels={defaultLabels}
					onClose={vi.fn()}
				/>
			);
			const group = screen.getByRole('radiogroup', { name: 'Size' });
			expect(
				[...group.querySelectorAll('[role="radio"]')].map((radio) =>
					radio.getAttribute('aria-label')
				)
			).toEqual(['Default', ...expected]);
		});

		it('shows only the size group, focused, when only the size mark is loaded', () => {
			const instance = open('<p>one two three</p>', [
				...standardWithout(...FEATURE.textStyle),
				FontSize
			]);
			selectTwo(instance);
			render(
				<FontPanel
					editor={instance}
					labels={defaultLabels}
					onClose={vi.fn()}
				/>
			);

			expect(screen.getAllByRole('radiogroup')).toHaveLength(1);
			expect(document.activeElement).toBe(
				screen.getByRole('radio', { name: 'Default' })
			);
		});
	});
});
