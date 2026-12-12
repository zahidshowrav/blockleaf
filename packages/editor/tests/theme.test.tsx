import { render } from '@testing-library/react';
import type { Editor } from '@tiptap/core';
import { useCurrentEditor } from '@tiptap/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { BlockleafEditor } from '../src/index.js';

let editor: Editor | null = null;

const Capture = () => {
	const { editor: current } = useCurrentEditor();
	useEffect(() => {
		editor = current;
	}, [current]);
	return null;
};

afterEach(() => {
	editor = null;
});

const wrapper = (container: HTMLElement) =>
	container.querySelector('.blockleaf-editor');

describe('the theme prop', () => {
	it('follows the system when left out', () => {
		const { container } = render(<BlockleafEditor />);
		expect(wrapper(container)?.hasAttribute('data-theme')).toBe(false);
	});

	it('writes the theme on the editor, and changes it without a new editor', () => {
		const { container, rerender } = render(
			<BlockleafEditor theme="dark">
				<Capture />
			</BlockleafEditor>
		);
		expect(wrapper(container)?.getAttribute('data-theme')).toBe('dark');
		const first = editor;

		rerender(
			<BlockleafEditor theme="light">
				<Capture />
			</BlockleafEditor>
		);
		expect(wrapper(container)?.getAttribute('data-theme')).toBe('light');
		expect(editor).toBe(first);
	});
});
