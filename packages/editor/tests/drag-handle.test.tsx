import { fireEvent, render, screen, within } from '@testing-library/react';
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createExtensions } from '../src/core/index.js';
import {
	BlockMenu,
	createDragHandleExtension,
	defaultBlockActions,
	resolveBlockActions,
	type BlockAction
} from '../src/ui/index.js';

const editors: Editor[] = [];
const createEditor = (content: string) => {
	const editor = new Editor({
		extensions: createExtensions('standard'),
		content
	});
	editors.push(editor);
	return editor;
};

afterEach(() => {
	while (editors.length) {
		editors.pop()?.destroy();
	}
});

/** Position before the nth top-level block. */
const blockPos = (editor: Editor, index: number) => {
	let pos = 0;
	editor.state.doc.forEach((node, offset, i) => {
		if (i === index) pos = offset;
	});
	return pos;
};

const textOf = (editor: Editor) =>
	editor.state.doc.content.content.map((node) => node.textContent);

describe('Block actions (CH-03)', () => {
	it('ships turn-into entries, the alignments, the backgrounds and the four block operations', () => {
		const ids = defaultBlockActions.map((a) => a.id);
		expect(ids).toEqual([
			'turn-paragraph',
			'turn-heading-1',
			'turn-heading-2',
			'turn-heading-3',
			'turn-bullet-list',
			'turn-ordered-list',
			'turn-task-list',
			'turn-blockquote',
			'turn-code-block',
			'align-left',
			'align-center',
			'align-right',
			'align-justify',
			'background-none',
			'background-gray',
			'background-brown',
			'background-orange',
			'background-yellow',
			'background-green',
			'background-blue',
			'background-purple',
			'background-pink',
			'background-red',
			'move-up',
			'move-down',
			'duplicate',
			'add-caption',
			'remove-caption',
			'cell-color',
			'cell-align',
			'equal-column-widths',
			'full-width',
			'fit-width',
			'delete'
		]);
	});

	it('turns a paragraph into a heading and reports it as current', () => {
		const editor = createEditor('<p>One</p>');
		const pos = blockPos(editor, 0);
		const toHeading = defaultBlockActions.find(
			(a) => a.id === 'turn-heading-2'
		);

		expect(toHeading?.isActive?.(editor, pos)).toBe(false);
		toHeading?.run(editor, pos);

		expect(editor.state.doc.firstChild?.type.name).toBe('heading');
		expect(editor.state.doc.firstChild?.attrs.level).toBe(2);
		expect(toHeading?.isActive?.(editor, blockPos(editor, 0))).toBe(true);
	});

	it('moves a block up and down without losing content', () => {
		const editor = createEditor('<p>A</p><p>B</p><p>C</p>');
		const moveUp = defaultBlockActions.find((a) => a.id === 'move-up');
		const moveDown = defaultBlockActions.find((a) => a.id === 'move-down');

		moveUp?.run(editor, blockPos(editor, 2));
		expect(textOf(editor)).toEqual(['A', 'C', 'B']);

		moveDown?.run(editor, blockPos(editor, 0));
		expect(textOf(editor)).toEqual(['C', 'A', 'B']);
	});

	it('refuses to move the first block up or the last block down', () => {
		const editor = createEditor('<p>A</p><p>B</p>');
		const moveUp = defaultBlockActions.find((a) => a.id === 'move-up');
		const moveDown = defaultBlockActions.find((a) => a.id === 'move-down');

		expect(moveUp?.isAvailable?.(editor, blockPos(editor, 0))).toBe(false);
		expect(moveDown?.isAvailable?.(editor, blockPos(editor, 1))).toBe(
			false
		);
		expect(moveUp?.isAvailable?.(editor, blockPos(editor, 1))).toBe(true);
		expect(moveDown?.isAvailable?.(editor, blockPos(editor, 0))).toBe(true);
	});

	it('duplicates a block directly below itself', () => {
		const editor = createEditor('<p>A</p><p>B</p>');
		defaultBlockActions
			.find((a) => a.id === 'duplicate')
			?.run(editor, blockPos(editor, 0));

		expect(textOf(editor)).toEqual(['A', 'A', 'B']);
	});

	it('deletes a block', () => {
		const editor = createEditor('<p>A</p><p>B</p><p>C</p>');
		defaultBlockActions
			.find((a) => a.id === 'delete')
			?.run(editor, blockPos(editor, 1));

		expect(textOf(editor)).toEqual(['A', 'C']);
	});

	it('moves a table as one block, not cell by cell', () => {
		const editor = createEditor('<p>A</p><p>B</p>');
		editor.commands.setTextSelection(blockPos(editor, 1) + 1);
		editor.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: true });

		const tableIndex = editor.state.doc.content.content.findIndex(
			(node) => node.type.name === 'table'
		);
		expect(tableIndex).toBeGreaterThan(-1);

		const before = editor.state.doc.childCount;
		defaultBlockActions
			.find((a) => a.id === 'move-up')
			?.run(editor, blockPos(editor, tableIndex));

		expect(editor.state.doc.childCount).toBe(before);
		expect(
			editor.state.doc.content.content[tableIndex - 1]?.type.name
		).toBe('table');
	});

	describe('on a table', () => {
		const tableEditor = () => {
			const editor = createEditor('<p>A</p>');
			editor.commands.insertTable({
				rows: 2,
				cols: 2,
				withHeaderRow: true
			});
			return editor;
		};
		const find = (id: string) =>
			defaultBlockActions.find((action) => action.id === id);
		const shown = (editor: Editor, pos: number) =>
			defaultBlockActions
				.filter((action) => action.isAvailable?.(editor, pos) !== false)
				.map((action) => action.id);
		const tableIndex = (editor: Editor, name: string) =>
			editor.state.doc.content.content.findIndex(
				(node) => node.type.name === name
			);

		it('offers no Turn into entries, with or without a caption', () => {
			const editor = tableEditor();
			const pos = blockPos(editor, tableIndex(editor, 'table'));
			expect(
				shown(editor, pos).filter((id) => id.startsWith('turn-'))
			).toEqual([]);

			find('add-caption')?.run(editor, pos);
			const figure = blockPos(editor, tableIndex(editor, 'figure'));
			expect(
				shown(editor, figure).filter((id) => id.startsWith('turn-'))
			).toEqual([]);
		});

		it('adds a caption, then offers to remove it', () => {
			const editor = tableEditor();
			const pos = blockPos(editor, tableIndex(editor, 'table'));
			expect(shown(editor, pos)).toContain('add-caption');
			expect(shown(editor, pos)).not.toContain('remove-caption');

			find('add-caption')?.run(editor, pos);
			const index = tableIndex(editor, 'figure');
			expect(index).toBeGreaterThan(-1);
			// The caret waits in the new caption.
			expect(editor.state.selection.$from.parent.type.name).toBe(
				'caption'
			);

			const figure = blockPos(editor, index);
			expect(shown(editor, figure)).toContain('remove-caption');
			expect(shown(editor, figure)).not.toContain('add-caption');

			find('remove-caption')?.run(editor, figure);
			expect(tableIndex(editor, 'figure')).toBe(-1);
			expect(tableIndex(editor, 'table')).toBeGreaterThan(-1);
		});

		it('makes the columns equal again, with or without a caption', () => {
			const editor = tableEditor();
			const pos = blockPos(editor, tableIndex(editor, 'table'));
			expect(shown(editor, pos)).not.toContain('equal-column-widths');

			const widths = (name: string) => {
				const node = editor.state.doc.child(tableIndex(editor, name));
				const table = name === 'table' ? node : node.firstChild!;
				return table.firstChild!.firstChild!.attrs.colwidth as unknown;
			};
			editor.commands.command(({ tr }) => {
				tr.setNodeAttribute(pos + 2, 'colwidth', [200]);
				return true;
			});
			expect(widths('table')).toEqual([200]);
			expect(shown(editor, pos)).toContain('equal-column-widths');

			find('add-caption')?.run(editor, pos);
			const figure = blockPos(editor, tableIndex(editor, 'figure'));
			expect(shown(editor, figure)).toContain('equal-column-widths');
			find('equal-column-widths')?.run(editor, figure);
			expect(widths('figure')).toBeNull();
			expect(shown(editor, figure)).not.toContain('equal-column-widths');
		});

		it('offers no caption entries on a paragraph', () => {
			const editor = tableEditor();
			const ids = shown(
				editor,
				blockPos(editor, tableIndex(editor, 'paragraph'))
			);
			expect(ids).not.toContain('add-caption');
			expect(ids).not.toContain('remove-caption');
			expect(ids).toContain('turn-heading-1');
		});
	});

	it('offers Turn into on text blocks only', () => {
		const editor = createEditor(
			'<p>A</p><hr><blockquote><p>B</p></blockquote><img src="https://cdn.test/a.png">'
		);
		const turnIds = (index: number) =>
			defaultBlockActions
				.filter(
					(action) =>
						action.id.startsWith('turn-') &&
						action.isAvailable?.(
							editor,
							blockPos(editor, index)
						) !== false
				)
				.map((action) => action.id);

		expect(turnIds(0)).toContain('turn-heading-1');
		expect(turnIds(1)).toEqual([]);
		expect(turnIds(2)).toContain('turn-paragraph');
		const image = editor.state.doc.content.content.findIndex(
			(node) => node.type.name === 'image'
		);
		expect(image).toBeGreaterThan(-1);
		expect(turnIds(image)).toEqual([]);
	});

	it('resolves custom actions from an array or a function', () => {
		const custom: BlockAction = {
			id: 'custom',
			title: 'Custom',
			group: 'Actions',
			run: vi.fn()
		};

		expect(resolveBlockActions([custom])).toEqual([custom]);
		expect(resolveBlockActions()).toBe(defaultBlockActions);
		expect(
			resolveBlockActions((defaults) => [...defaults, custom]).at(-1)
		).toBe(custom);
	});
});

describe('Block menu', () => {
	/**
	 * The menu used to render inside the handle. Any ancestor with
	 * `overflow: auto` — which is how most hosts size an editor — clipped it,
	 * and because an absolutely positioned descendant still counts towards a
	 * scroll container's `scrollHeight`, opening it grew the scrollbar.
	 */
	it('renders outside the editor, on the body', () => {
		const editor = createEditor('<p>A</p><p>B</p>');
		const { container } = render(
			<BlockMenu
				editor={editor}
				actions={defaultBlockActions}
				pos={blockPos(editor, 1)}
				onClose={vi.fn()}
			/>
		);

		const menu = screen.getByRole('menu', { name: 'Block actions' });
		expect(container.contains(menu)).toBe(false);
		expect(menu.parentElement).toBe(document.body);
	});

	it('formats every cell of a table from a submenu, leaving the menu open', () => {
		const editor = createEditor(
			'<p>A</p><table><tr><td><p>1</p></td><td><p>2</p></td></tr><tr><td><p>3</p></td><td><p>4</p></td></tr></table>'
		);
		const onClose = vi.fn();
		render(
			<BlockMenu
				editor={editor}
				actions={defaultBlockActions}
				pos={blockPos(editor, 1)}
				onClose={onClose}
			/>
		);

		const entry = screen.getByRole('menuitem', { name: 'Cell color' });
		expect(entry.getAttribute('aria-haspopup')).toBe('dialog');
		fireEvent.click(entry);
		const submenu = screen.getByRole('dialog', { name: 'Cell color' });
		fireEvent.click(
			within(
				within(submenu).getByRole('radiogroup', { name: 'Text color' })
			).getByRole('radio', { name: 'Purple' })
		);
		fireEvent.click(screen.getByRole('menuitem', { name: 'Align' }));
		fireEvent.click(screen.getByRole('radio', { name: 'Middle' }));

		const attrs: unknown[] = [];
		editor.state.doc.descendants((node) => {
			if (node.type.name === 'tableCell') {
				attrs.push([node.attrs.textColor, node.attrs.verticalAlign]);
			}
		});
		expect(attrs).toEqual(Array(4).fill(['purple', 'middle']));
		expect(
			screen.getByRole('menu', { name: 'Block actions' })
		).toBeDefined();
		expect(onClose).not.toHaveBeenCalled();
	});

	it('offers no cell formatting for a block that is not a table', () => {
		const editor = createEditor('<p>A</p>');
		render(
			<BlockMenu
				editor={editor}
				actions={defaultBlockActions}
				pos={blockPos(editor, 0)}
				onClose={vi.fn()}
			/>
		);
		expect(
			screen.queryByRole('menuitem', { name: 'Cell color' })
		).toBeNull();
	});

	it('closes when something outside it is pressed', () => {
		const editor = createEditor('<p>A</p><p>B</p>');
		const onClose = vi.fn();
		render(
			<BlockMenu
				editor={editor}
				actions={defaultBlockActions}
				pos={blockPos(editor, 1)}
				onClose={onClose}
			/>
		);

		fireEvent.pointerDown(screen.getByRole('menuitem', { name: 'Delete' }));
		expect(onClose).not.toHaveBeenCalled();

		fireEvent.pointerDown(document.body);
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it('renders a labelled menu grouped into Turn into and Actions', () => {
		const editor = createEditor('<p>A</p><p>B</p>');
		render(
			<BlockMenu
				editor={editor}
				actions={defaultBlockActions}
				pos={blockPos(editor, 1)}
				onClose={vi.fn()}
			/>
		);

		expect(
			screen.getByRole('menu', { name: 'Block actions' })
		).toBeDefined();
		expect(screen.getByRole('group', { name: 'Turn into' })).toBeDefined();
		expect(screen.getByRole('group', { name: 'Actions' })).toBeDefined();
	});

	it('hides an entry that cannot apply to this block', () => {
		const editor = createEditor('<p>A</p><p>B</p>');
		render(
			<BlockMenu
				editor={editor}
				actions={defaultBlockActions}
				pos={blockPos(editor, 0)}
				onClose={vi.fn()}
			/>
		);

		expect(screen.queryByRole('menuitem', { name: 'Move up' })).toBeNull();
		expect(
			screen.getByRole('menuitem', { name: 'Move down' })
		).toBeDefined();
	});

	it('marks the current block type with aria-current', () => {
		const editor = createEditor('<h1>Title</h1>');
		render(
			<BlockMenu
				editor={editor}
				actions={defaultBlockActions}
				pos={blockPos(editor, 0)}
				onClose={vi.fn()}
			/>
		);

		expect(
			screen
				.getByRole('menuitem', { name: 'Heading 1' })
				.getAttribute('aria-current')
		).toBe('true');
		expect(
			screen
				.getByRole('menuitem', { name: 'Text' })
				.getAttribute('aria-current')
		).toBeNull();
	});

	it('runs an entry on click and closes', () => {
		const editor = createEditor('<p>A</p><p>B</p>');
		const onClose = vi.fn();
		render(
			<BlockMenu
				editor={editor}
				actions={defaultBlockActions}
				pos={blockPos(editor, 1)}
				onClose={onClose}
			/>
		);

		fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
		expect(textOf(editor)).toEqual(['A']);
		expect(onClose).toHaveBeenCalled();
	});

	it('navigates with the arrow keys and runs on Enter', () => {
		const editor = createEditor('<p>A</p>');
		const onClose = vi.fn();
		render(
			<BlockMenu
				editor={editor}
				actions={defaultBlockActions}
				pos={blockPos(editor, 0)}
				onClose={onClose}
			/>
		);

		const menu = screen.getByRole('menu');
		expect(
			screen
				.getByRole('menuitem', { name: 'Text' })
				.getAttribute('data-active')
		).toBe('true');

		fireEvent.keyDown(menu, { key: 'ArrowDown' });
		expect(
			screen
				.getByRole('menuitem', { name: 'Heading 1' })
				.getAttribute('data-active')
		).toBe('true');

		fireEvent.keyDown(menu, { key: 'Enter' });
		expect(editor.state.doc.firstChild?.type.name).toBe('heading');
		expect(onClose).toHaveBeenCalled();
	});

	it('Escape closes without running anything', () => {
		const editor = createEditor('<p>A</p>');
		const onClose = vi.fn();
		render(
			<BlockMenu
				editor={editor}
				actions={defaultBlockActions}
				pos={blockPos(editor, 0)}
				onClose={onClose}
			/>
		);

		fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
		expect(onClose).toHaveBeenCalled();
		expect(editor.state.doc.firstChild?.type.name).toBe('paragraph');
	});
});

describe('Drag handle extension wiring', () => {
	it('registers under the dragHandle name', () => {
		expect(createDragHandleExtension().name).toBe('dragHandle');
	});

	it('mounts and tears down inside a real editor', () => {
		const editor = new Editor({
			extensions: [
				...createExtensions('standard'),
				createDragHandleExtension()
			],
			content: '<p>Hello</p>'
		});

		expect(
			editor.extensionManager.extensions.some(
				(ext) => ext.name === 'dragHandle'
			)
		).toBe(true);
		expect(() => editor.destroy()).not.toThrow();
	});
});

/**
 * The handle is positioned by the plugin against `.blockleaf-editor`. Nothing
 * asserted that before, and it had never worked: the offsets were written to
 * the `ReactRenderer` wrapper, which is `position: static`, so the handle sat
 * at the end of the content flow for every block.
 */
describe('Drag handle placement', () => {
	const hosts: HTMLElement[] = [];
	const realElementsFromPoint = document.elementsFromPoint;

	afterEach(() => {
		document.elementsFromPoint = realElementsFromPoint;
		while (hosts.length) hosts.pop()?.remove();
	});

	const rect = (left: number, top: number) =>
		({
			left,
			top,
			right: left,
			bottom: top,
			width: 0,
			height: 0,
			x: left,
			y: top,
			toJSON: () => ({})
		}) as DOMRect;

	/** Hovers a block whose left edge sits `gutter` px inside the editor. */
	const hoverWithGutter = (gutter: number) => {
		const host = document.createElement('div');
		host.className = 'blockleaf-editor';
		document.body.appendChild(host);
		hosts.push(host);

		const editor = new Editor({
			element: host,
			extensions: [
				...createExtensions('standard'),
				createDragHandleExtension()
			],
			content: '<p>Hello</p>'
		});
		editors.push(editor);

		const block = host.querySelector('p');
		if (!block) throw new Error('the paragraph did not render');

		host.getBoundingClientRect = () => rect(0, 0);
		editor.view.dom.getBoundingClientRect = () => rect(gutter, 0);
		block.getBoundingClientRect = () => rect(gutter, 40);
		document.elementsFromPoint = () => [block];

		fireEvent.mouseMove(host, { clientY: 40 });

		return host.querySelector<HTMLElement>(
			'.blockleaf-block-handle-anchor'
		);
	};

	it('positions the element the stylesheet makes absolute', () => {
		const anchor = hoverWithGutter(100);

		expect(anchor).not.toBeNull();
		expect(anchor?.style.top).toBe('40px');
	});

	it('sits in the gutter, clear of the block', () => {
		// 100px gutter, 46px fallback handle width, 4px gap.
		expect(hoverWithGutter(100)?.style.left).toBe('50px');
	});

	it('clamps into the content rather than outside a clipping ancestor', () => {
		// --bl-content-padding is 0 by default, so there is routinely no room.
		// Overlapping the text beats being clipped away by `overflow: auto`.
		expect(hoverWithGutter(16)?.style.left).toBe('0px');
	});
});
