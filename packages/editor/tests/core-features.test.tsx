import { render } from '@testing-library/react';
import type { Editor } from '@tiptap/core';
import { useCurrentEditor } from '@tiptap/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { createExtensions } from '../src/core/index.js';
import {
	BlockleafEditor,
	withEmbeds,
	withEmoji,
	withLayout,
	withMedia,
	withTableOfContents,
	withTextStyle
} from '../src/index.js';

/**
 * Text styles, the table of contents, emoji, media, embeds and columns are
 * in the standard preset and the default editor; no subpath to import.
 */

const IN_PRESET = [
	'subscript',
	'superscript',
	'textAlign',
	'textColor',
	'fontFamily',
	'fontSize',
	'tableOfContents',
	'video',
	'audio',
	'attachment',
	'mediaResize',
	'embed',
	'linkPreview',
	'columns',
	'column'
];

const names = (extensions: { name: string }[]) =>
	extensions.map((extension) => extension.name);

let editor: Editor | null = null;

const keep = (instance: Editor | null) => {
	editor = instance;
};

const Capture = () => {
	const { editor: current } = useCurrentEditor();
	useEffect(() => keep(current), [current]);
	return null;
};

afterEach(() => {
	editor = null;
});

describe('the standard preset', () => {
	it('has the blocks and marks that were subpaths', () => {
		const loaded = names(createExtensions('standard'));
		for (const name of IN_PRESET) expect(loaded).toContain(name);
	});

	it('leaves them out of the minimal preset', () => {
		const loaded = names(createExtensions('minimal'));
		for (const name of IN_PRESET) expect(loaded).not.toContain(name);
	});

	// The subpaths stay, and adding one to the preset that already has it
	// changes nothing: each name is in the list once.
	it('takes the old helpers without doubling anything', () => {
		const list = names(
			withLayout(
				withEmbeds(
					withMedia(
						withEmoji(
							withTableOfContents(
								withTextStyle(createExtensions('standard'))
							)
						)
					)
				)
			)
		);
		expect(new Set(list).size).toBe(list.length);
	});
});

describe('the default editor', () => {
	it('adds the media toolbar, the caption toolbar and emoji', () => {
		render(
			<BlockleafEditor>
				<Capture />
			</BlockleafEditor>
		);
		const loaded = names(editor?.extensionManager.extensions ?? []);
		expect(loaded).toContain('mediaMenu');
		expect(loaded).toContain('captionMenu');
		expect(loaded).toContain('blockleafEmoji');
		expect(editor?.schema.nodes.video).toBeDefined();
		expect(editor?.schema.marks.textColor).toBeDefined();
	});

	it('drops each one when turned off', () => {
		render(
			<BlockleafEditor
				mediaMenu={false}
				captionMenu={false}
				emoji={false}
			>
				<Capture />
			</BlockleafEditor>
		);
		const loaded = names(editor?.extensionManager.extensions ?? []);
		expect(loaded).not.toContain('mediaMenu');
		expect(loaded).not.toContain('captionMenu');
		expect(loaded).not.toContain('blockleafEmoji');
	});

	// A host that turned a toolbar off through the helper keeps it off.
	it('adds no toolbar the host turned off through withMedia', () => {
		render(
			<BlockleafEditor
				labels={{ media: { toolbar: 'Médias' } }}
				extensions={withMedia(createExtensions('standard'), {
					mediaMenu: false,
					captionMenu: false
				})}
			>
				<Capture />
			</BlockleafEditor>
		);
		const loaded = names(editor?.extensionManager.extensions ?? []);
		expect(loaded).not.toContain('mediaMenuToolbar');
		expect(loaded).not.toContain('captionMenuToolbar');
	});

	it('keeps a toolbar the host already added, once', () => {
		render(
			<BlockleafEditor
				extensions={withEmoji(withMedia(createExtensions('standard')))}
			>
				<Capture />
			</BlockleafEditor>
		);
		const loaded = names(editor?.extensionManager.extensions ?? []);
		expect(loaded.filter((name) => name === 'mediaMenu')).toHaveLength(1);
		expect(loaded.filter((name) => name === 'blockleafEmoji')).toHaveLength(
			1
		);
	});
});
