import { fireEvent, render, screen } from '@testing-library/react';
import { Editor, type JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BLOCK_BACKGROUND_TYPES, TEXT_COLORS } from '../src/core/constants.js';
import { createExtensions } from '../src/core/extensions.js';
import { resolveLabels } from '../src/core/labels.js';
import { ColorPanel } from '../src/ui/bubble-menu/color-panel.js';
import { createTextPanels } from '../src/ui/bubble-menu/text-panels.js';
import { createBlockActions } from '../src/ui/drag-handle/actions.js';
import { CellColorPanel } from '../src/ui/table-controls/cell-color-panel.js';
import {
	TextStyleOptionsExtension,
	type TextStyleOptions
} from '../src/ui/text-style-options.js';
import { safeValidateDocument } from '../src/validate.js';

const editors: Editor[] = [];

afterEach(() => {
	while (editors.length) editors.pop()?.destroy();
});

const open = (
	content: JSONContent[] | string,
	preset: 'minimal' | 'standard' = 'standard'
) => {
	const editor = new Editor({
		extensions: createExtensions(preset),
		content:
			typeof content === 'string' ? content : { type: 'doc', content }
	});
	editors.push(editor);
	return editor;
};

const paragraph = (text: string, attrs?: Record<string, unknown>) => ({
	type: 'paragraph',
	...(attrs ? { attrs } : {}),
	content: [{ type: 'text', text }]
});

/** The blocks as they would be stored: as JSON text, where `undefined` goes. */
const blocks = (editor: Editor) =>
	(JSON.parse(JSON.stringify(editor.getJSON())) as JSONContent).content ?? [];

describe('the backgroundColor attribute', () => {
	it('is in every preset', () => {
		for (const preset of ['minimal', 'standard'] as const) {
			const editor = open(
				[paragraph('Note', { backgroundColor: 'yellow' })],
				preset
			);
			expect(blocks(editor)[0]?.attrs?.backgroundColor).toBe('yellow');
		}
	});

	it('stores nothing for a block with no colour', () => {
		const editor = open([paragraph('Plain')]);
		expect(blocks(editor)[0]?.attrs).not.toHaveProperty('backgroundColor');
		expect(JSON.stringify(editor.getJSON())).not.toContain(
			'backgroundColor'
		);
	});

	it('round-trips through its own HTML as a token and a palette colour', () => {
		const html = open([
			{
				type: 'heading',
				attrs: {
					level: 2,
					backgroundColor: 'blue',
					textAlign: 'center'
				},
				content: [{ type: 'text', text: 'Title' }]
			}
		]).getHTML();
		expect(html).toContain('data-background="blue"');
		expect(html).toContain('background-color: var(--bl-highlight-blue)');
		expect(html).toContain('text-align: center');
		expect(blocks(open(html))[0]?.attrs).toMatchObject({
			backgroundColor: 'blue',
			textAlign: 'center'
		});
	});

	it('never writes a value that is not a token into style', () => {
		const editor = open([
			paragraph('x', { backgroundColor: 'red); color: red' }),
			paragraph('y', { backgroundColor: '#ff0000' })
		]);
		const html = editor.getHTML();
		expect(html).not.toContain('background-color');
		expect(html).not.toContain('#ff0000');
		const pasted = open(
			'<p data-background="red;x:url(evil)">a</p><p data-background="green">b</p>'
		);
		expect(
			blocks(pasted).map((block) => block.attrs?.backgroundColor)
		).toEqual([undefined, 'green']);
	});

	it('is kept on every text block type', () => {
		const editor = open([
			{
				type: 'blockquote',
				attrs: { backgroundColor: 'gray' },
				content: [paragraph('q')]
			},
			{
				type: 'bulletList',
				attrs: { backgroundColor: 'green' },
				content: [{ type: 'listItem', content: [paragraph('a')] }]
			},
			{
				type: 'details',
				attrs: { open: true, backgroundColor: 'pink' },
				content: [paragraph('t'), paragraph('b')]
			}
		]);
		expect(
			blocks(editor).map((block) => block.attrs?.backgroundColor)
		).toEqual(['gray', 'green', 'pink']);
		expect(BLOCK_BACKGROUND_TYPES).not.toContain('callout');
	});
});

describe('setBlockBackground', () => {
	it('colours the block at a position, and takes the colour off', () => {
		const editor = open([paragraph('one'), paragraph('two')]);
		const second = editor.state.doc.child(0).nodeSize;
		expect(editor.commands.setBlockBackground('yellow', second)).toBe(true);
		expect(blocks(editor)[1]?.attrs?.backgroundColor).toBe('yellow');
		expect(blocks(editor)[0]?.attrs?.backgroundColor).toBeUndefined();
		editor.commands.setBlockBackground(null, second);
		expect(blocks(editor)[1]?.attrs).not.toHaveProperty('backgroundColor');
	});

	it('colours every top-level block the selection touches, a list whole', () => {
		const editor = open([
			paragraph('one'),
			{
				type: 'bulletList',
				content: [{ type: 'listItem', content: [paragraph('a')] }]
			}
		]);
		editor.commands.setTextSelection({
			from: 1,
			to: editor.state.doc.content.size - 1
		});
		expect(editor.commands.setBlockBackground('purple')).toBe(true);
		const [first, list] = blocks(editor);
		expect(first?.attrs?.backgroundColor).toBe('purple');
		expect(list?.attrs?.backgroundColor).toBe('purple');
		expect(
			list?.content?.[0]?.content?.[0]?.attrs?.backgroundColor
		).toBeUndefined();
	});

	it('refuses a value that is not a token, and a block that takes none', () => {
		const editor = open([
			paragraph('x'),
			{
				type: 'callout',
				attrs: { emoji: '💡', tone: 'info' },
				content: [paragraph('c')]
			}
		]);
		expect(editor.commands.setBlockBackground('Not A Token', 0)).toBe(
			false
		);
		const callout = editor.state.doc.child(0).nodeSize;
		expect(editor.commands.setBlockBackground('red', callout)).toBe(false);
	});

	it('is one undo step', () => {
		const editor = open([paragraph('x')]);
		editor.commands.setBlockBackground('red', 0);
		editor.commands.undo();
		expect(blocks(editor)[0]?.attrs).not.toHaveProperty('backgroundColor');
	});
});

describe('the block menu', () => {
	const background = createBlockActions().find(
		(action) => action.id === 'background'
	);

	const openPanel = (editor: Editor, labels = resolveLabels()) => {
		const Panel = background!.panel!;
		const onClose = vi.fn();
		const view = render(
			<Panel
				editor={editor}
				labels={labels}
				pos={0}
				onClose={onClose}
			/>
		);
		return { onClose, unmount: view.unmount };
	};

	const names = () =>
		screen
			.getAllByRole('radio')
			.map((radio) => radio.getAttribute('aria-label'));

	it('has one Background entry, for a text block only', () => {
		const editor = open([
			paragraph('x'),
			{ type: 'codeBlock', content: [{ type: 'text', text: 'code' }] }
		]);
		const code = editor.state.doc.child(0).nodeSize;
		expect(background?.title).toBe('Background');
		expect(background?.isAvailable?.(editor, 0)).toBe(true);
		expect(background?.isAvailable?.(editor, code)).toBe(false);
	});

	it('opens the palette, with the current colour checked', () => {
		const editor = open([paragraph('x', { backgroundColor: 'yellow' })]);
		openPanel(
			editor,
			resolveLabels({ textColor: { colors: { yellow: 'Jaune' } } })
		);
		expect(names()).toHaveLength(TEXT_COLORS.length + 1);
		expect(
			screen
				.getByRole('radio', { checked: true })
				.getAttribute('aria-label')
		).toBe('Jaune');
	});

	it('colours the block, and Default takes the colour off', () => {
		const editor = open([paragraph('x')]);
		const first = openPanel(editor);
		fireEvent.click(screen.getByRole('radio', { name: 'Strong teal' }));
		expect(blocks(editor)[0]?.attrs?.backgroundColor).toBe('teal-strong');
		expect(first.onClose).toHaveBeenCalled();
		first.unmount();

		openPanel(editor);
		fireEvent.click(screen.getByRole('radio', { name: 'Default' }));
		expect(blocks(editor)[0]?.attrs).not.toHaveProperty('backgroundColor');
	});
});

describe('the colours a host sets', () => {
	const withOptions = (options: TextStyleOptions) => {
		const editor = new Editor({
			extensions: [
				...createExtensions('standard'),
				TextStyleOptionsExtension.configure(options)
			],
			content: { type: 'doc', content: [paragraph('one')] }
		});
		editors.push(editor);
		return editor;
	};

	const options: TextStyleOptions = {
		textColors: [{ value: 'brand', name: 'Brand' }],
		backgroundColors: (colors) => [
			...colors.filter(({ value }) => value === 'red'),
			{ value: 'sand', name: 'Sand' }
		]
	};

	const group = (name: string) =>
		[
			...screen
				.getByRole('radiogroup', { name })
				.querySelectorAll('[role="radio"]')
		].map((radio) => radio.getAttribute('aria-label'));

	it('are the same in the toolbar, the cell menu and the block menu', () => {
		const editor = withOptions(options);
		const props = {
			editor,
			labels: resolveLabels(),
			onClose: vi.fn()
		};
		const toolbar = render(<ColorPanel {...props} />);
		expect(group('Text')).toEqual(['Default', 'Brand']);
		expect(group('Background')).toEqual(['Default', 'Red', 'Sand']);
		toolbar.unmount();

		const cell = render(<CellColorPanel {...props} />);
		expect(group('Text color')).toEqual(['Default', 'Brand']);
		expect(group('Background')).toEqual(['Default', 'Red', 'Sand']);
		cell.unmount();

		const Block = createBlockActions().find(
			(action) => action.id === 'background'
		)!.panel!;
		render(
			<Block
				{...props}
				pos={0}
			/>
		);
		expect(group('Background')).toEqual(['Default', 'Red', 'Sand']);
	});

	it('hide a group, and the entries that would be empty, when there are none', () => {
		const some = withOptions({ textColors: [] });
		render(
			<ColorPanel
				editor={some}
				labels={resolveLabels()}
				onClose={vi.fn()}
			/>
		);
		expect(screen.getAllByRole('radiogroup')).toHaveLength(1);
		// The first group left takes the focus.
		expect(document.activeElement).toBe(
			screen.getByRole('radio', { name: 'Default' })
		);

		const none = withOptions({ textColors: [], backgroundColors: [] });
		const color = createTextPanels(resolveLabels()).find(
			(panel) => panel.id === 'color'
		);
		expect(color?.isAvailable?.(some)).toBe(true);
		expect(color?.isAvailable?.(none)).toBe(false);
		expect(
			createBlockActions()
				.find((action) => action.id === 'background')
				?.isAvailable?.(none, 0)
		).toBe(false);
	});
});

describe('stored documents', () => {
	const doc = (attrs: Record<string, unknown>) => ({
		type: 'doc',
		attrs: { schemaVersion: 2 },
		content: [{ type: 'paragraph', attrs }]
	});

	it('accept a token and refuse anything else', () => {
		expect(
			safeValidateDocument(doc({ backgroundColor: 'yellow' })).success
		).toBe(true);
		expect(safeValidateDocument(doc({})).success).toBe(true);
		expect(
			safeValidateDocument(doc({ backgroundColor: 'red; color: red' }))
				.success
		).toBe(false);
	});
});
