import { fireEvent, render, screen } from '@testing-library/react';
import { Editor, type Extensions } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FEATURE, standardWithout } from './preset.js';
import { defaultLabels, resolveLabels } from '../src/core/labels.js';
import {
	fileNameOf,
	insertMediaLink,
	mediaKindOf
} from '../src/core/media-link.js';
import { createUploadExtension } from '../src/core/upload-extension.js';
import { createEmbeds } from '../src/embeds.js';
import { createMedia } from '../src/media.js';
import { defaultSlashCommands } from '../src/ui/slash-menu/registry.js';

const editors: Editor[] = [];

afterEach(() => {
	while (editors.length) editors.pop()?.destroy();
});

const blocks = (): Extensions => [
	...createMedia({ mediaMenu: false, captionMenu: false }),
	...createEmbeds({ mediaMenu: false, captionMenu: false, resize: false })
];

const upload = () =>
	createUploadExtension({
		adapter: {
			upload: async () => ({ id: 'a', src: 'https://cdn.test/a.png' })
		}
	});

/** An editor holding one line, `/<typed>`, as the slash menu leaves it. */
const open = (typed: string, extra: Extensions = blocks()) => {
	const editor = new Editor({
		extensions: [
			...standardWithout(
				...FEATURE.media,
				...FEATURE.embeds,
				...FEATURE.resize
			),
			...extra
		],
		content: {
			type: 'doc',
			content: [
				{
					type: 'paragraph',
					content: [{ type: 'text', text: `/${typed}` }]
				}
			]
		}
	});
	editors.push(editor);
	return { editor, range: { from: 1, to: typed.length + 2 } };
};

const item = (id: string) => {
	const found = defaultSlashCommands.find((command) => command.id === id);
	if (!found?.picker) throw new Error(`no picker on ${id}`);
	return found.picker;
};

const types = (editor: Editor) =>
	(editor.getJSON().content ?? []).map((node) => node.type);

describe('media links', () => {
	it.each([
		['https://cdn.test/photo.PNG', 'image'],
		['https://cdn.test/a/b.jpeg?size=2', 'image'],
		['https://cdn.test/talk.mp4', 'video'],
		['https://cdn.test/talk.webm#t=3', 'video'],
		['https://cdn.test/song.mp3', 'audio'],
		['https://cdn.test/report.pdf', 'file'],
		['https://cdn.test/data.xlsx', 'file']
	])('reads %s as %s by its ending', (url, kind) => {
		expect(mediaKindOf(url)).toBe(kind);
	});

	it.each([
		'http://cdn.test/photo.png',
		'/uploads/photo.png',
		'javascript:alert(1)//.png',
		'https://cdn.test/page.html',
		'https://cdn.test/photo',
		'https://cdn.test/',
		'not a url'
	])('does not read %s as a media file', (url) => {
		expect(mediaKindOf(url)).toBeNull();
	});

	it('names a file after the last part of its path', () => {
		expect(fileNameOf('https://cdn.test/a/Q3%20report.pdf?x=1')).toBe(
			'Q3 report.pdf'
		);
		expect(fileNameOf('https://cdn.test/')).toBe('cdn.test');
	});

	it('puts an address into each kind of block, and only https', () => {
		const { editor } = open('');
		expect(insertMediaLink(editor, 'image', 'https://cdn.test/a.png')).toBe(
			true
		);
		expect(insertMediaLink(editor, 'video', 'https://cdn.test/a.mp4')).toBe(
			true
		);
		expect(insertMediaLink(editor, 'audio', 'https://cdn.test/a.mp3')).toBe(
			true
		);
		expect(insertMediaLink(editor, 'file', 'https://cdn.test/a.pdf')).toBe(
			true
		);
		expect(insertMediaLink(editor, 'image', 'http://cdn.test/a.png')).toBe(
			false
		);
		expect(insertMediaLink(editor, 'image', '/a.png')).toBe(false);
		const json = JSON.stringify(editor.getJSON());
		expect(json).toContain('"name":"a.pdf"');
		for (const type of ['image', 'video', 'audio', 'attachment']) {
			expect(types(editor)).toContain(type);
		}
	});

	it('refuses a kind the editor has no block for', () => {
		const { editor } = open('', []);
		expect(insertMediaLink(editor, 'video', 'https://cdn.test/a.mp4')).toBe(
			false
		);
	});
});

describe('the Upload and Embed popup', () => {
	it('opens on Upload, whose button opens the file picker', () => {
		const { editor, range } = open('image', [...blocks(), upload()]);
		// jsdom would otherwise try to open a real dialog.
		const click = vi
			.spyOn(HTMLInputElement.prototype, 'click')
			.mockImplementation(() => {});
		const Picker = item('image');
		render(
			<Picker
				editor={editor}
				range={range}
				onCancel={() => {}}
			/>
		);

		const tabs = screen.getAllByRole('tab');
		expect(tabs.map((tab) => tab.textContent)).toEqual(['Upload', 'Embed']);
		expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
		const button = screen.getByRole('button', { name: 'Upload image' });
		expect(document.activeElement).toBe(button);

		fireEvent.click(button);
		expect(click).toHaveBeenCalled();
		const input =
			document.querySelector<HTMLInputElement>('input[type="file"]');
		expect(input?.accept).toBe('image/*');
		input?.remove();
		click.mockRestore();
		// The `/image` text is gone.
		expect(editor.getText()).toBe('');
	});

	it('embeds an address from the Embed tab', () => {
		const { editor, range } = open('video', [...blocks(), upload()]);
		const Picker = item('video');
		render(
			<Picker
				editor={editor}
				range={range}
				onCancel={() => {}}
			/>
		);

		fireEvent.click(screen.getByRole('tab', { name: 'Embed' }));
		const field = screen.getByRole('textbox', { name: 'Media address' });
		expect(document.activeElement).toBe(field);
		expect(screen.getByPlaceholderText('Enter URL')).toBe(field);

		fireEvent.change(field, { target: { value: 'not a link' } });
		fireEvent.click(screen.getByRole('button', { name: 'Embed video' }));
		expect(screen.getByRole('alert').textContent).toBe(
			defaultLabels.mediaPicker.invalid
		);
		expect(types(editor)).not.toContain('video');

		fireEvent.change(field, {
			target: { value: ' https://cdn.test/clip ' }
		});
		fireEvent.click(screen.getByRole('button', { name: 'Embed video' }));
		const node = editor
			.getJSON()
			.content?.find((child) => child.type === 'video');
		// The address is taken as typed: the tab says what it is.
		expect(node?.attrs?.src).toBe('https://cdn.test/clip');
		expect(editor.getText()).not.toContain('/video');
	});

	it('has only the Embed tab without an upload adapter', () => {
		const { editor, range } = open('file');
		const Picker = item('file');
		render(
			<Picker
				editor={editor}
				range={range}
				onCancel={() => {}}
			/>
		);

		expect(
			screen.getAllByRole('tab').map((tab) => tab.textContent)
		).toEqual(['Embed']);
		expect(document.activeElement).toBe(
			screen.getByRole('textbox', { name: 'Media address' })
		);
	});

	it('moves between the tabs with the arrow keys', () => {
		const { editor, range } = open('audio', [...blocks(), upload()]);
		const Picker = item('audio');
		render(
			<Picker
				editor={editor}
				range={range}
				onCancel={() => {}}
			/>
		);

		const [uploadTab, embedTab] = screen.getAllByRole('tab');
		uploadTab?.focus();
		fireEvent.keyDown(uploadTab!, { key: 'ArrowRight' });
		expect(embedTab?.getAttribute('aria-selected')).toBe('true');
		expect(document.activeElement).toBe(embedTab);
		fireEvent.keyDown(embedTab!, { key: 'Home' });
		expect(uploadTab?.getAttribute('aria-selected')).toBe('true');
	});

	it('goes back on Escape and leaves the text', () => {
		const { editor, range } = open('image');
		const onCancel = vi.fn();
		const Picker = item('image');
		render(
			<Picker
				editor={editor}
				range={range}
				onCancel={onCancel}
			/>
		);

		fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
		expect(onCancel).toHaveBeenCalled();
		expect(editor.getText()).toBe('/image');
	});

	it('takes its words from the label set', () => {
		const { editor, range } = open('image', [...blocks(), upload()]);
		const Picker = item('image');
		const labels = resolveLabels({
			mediaPicker: {
				upload: 'Téléverser',
				uploadButton: { image: 'Choisir' }
			}
		});
		render(
			<Picker
				editor={editor}
				range={range}
				labels={labels}
				onCancel={() => {}}
			/>
		);
		expect(screen.getByRole('tab', { name: 'Téléverser' })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Choisir' })).toBeTruthy();
		expect(labels.mediaPicker.embedButton.video).toBe('Embed video');
	});
});

describe('a video page in the Upload and Embed popup', () => {
	const embedIn = (kind: string, url: string, extra?: Extensions) => {
		const { editor, range } = open(kind, extra);
		const Picker = item(kind);
		render(
			<Picker
				editor={editor}
				range={range}
				onCancel={() => {}}
			/>
		);
		fireEvent.change(screen.getByRole('textbox'), {
			target: { value: url }
		});
		fireEvent.submit(screen.getByRole('textbox').closest('form')!);
		return editor;
	};

	it.each(['video', 'audio'])(
		'plays a YouTube link from /%s as an embed',
		(kind) => {
			const editor = embedIn(kind, 'https://youtu.be/dQw4w9WgXcQ');
			expect(types(editor)).toContain('embed');
			expect(types(editor)).not.toContain(kind);
			expect(editor.getText()).not.toContain(`/${kind}`);
		}
	);

	it.each(['image', 'file'])(
		'says a YouTube link under /%s is a page, not a file',
		(kind) => {
			const editor = embedIn(kind, 'https://youtu.be/dQw4w9WgXcQ');
			expect(screen.getByRole('alert').textContent).toBe(
				defaultLabels.mediaPicker.notAFile
			);
			expect(types(editor)).toEqual(['paragraph']);
		}
	);

	it('takes the link as a file where there is no embed block', () => {
		const editor = embedIn('video', 'https://youtu.be/dQw4w9WgXcQ', [
			...createMedia({ mediaMenu: false, captionMenu: false })
		]);
		expect(types(editor)).toContain('video');
	});
});

describe('/embed with a link to a media file', () => {
	const embed = (url: string, extra?: Extensions) => {
		const { editor, range } = open('embed', extra);
		const Picker = item('embed');
		render(
			<Picker
				editor={editor}
				range={range}
				onCancel={() => {}}
			/>
		);
		fireEvent.change(screen.getByRole('textbox'), {
			target: { value: url }
		});
		fireEvent.submit(screen.getByRole('textbox').closest('form')!);
		return editor;
	};

	it.each([
		['https://cdn.test/a.png', 'image'],
		['https://cdn.test/a.mp4', 'video'],
		['https://cdn.test/a.mp3', 'audio'],
		['https://cdn.test/a.pdf', 'attachment']
	])('makes %s a %s block, not a frame', (url, type) => {
		const editor = embed(url);
		expect(types(editor)).toContain(type);
		expect(types(editor)).not.toContain('embed');
	});

	it('has the same Upload tab, for a picture, video or audio file', () => {
		const { editor, range } = open('embed', [...blocks(), upload()]);
		const click = vi
			.spyOn(HTMLInputElement.prototype, 'click')
			.mockImplementation(() => {});
		const Picker = item('embed');
		render(
			<Picker
				editor={editor}
				range={range}
				onCancel={() => {}}
			/>
		);
		expect(
			screen.getAllByRole('tab').map((tab) => tab.textContent)
		).toEqual(['Upload', 'Embed']);
		// It opens on the address field: an embed is mostly a link.
		expect(document.activeElement).toBe(screen.getByRole('textbox'));
		fireEvent.click(screen.getByRole('tab', { name: 'Upload' }));
		fireEvent.click(screen.getByRole('button', { name: 'Upload media' }));
		const input =
			document.querySelector<HTMLInputElement>('input[type="file"]');
		expect(input?.accept).toBe('image/*,video/*,audio/*');
		input?.remove();
		click.mockRestore();
		expect(editor.getText()).toBe('');
	});

	it('still embeds a player in a frame', () => {
		const editor = embed('https://codepen.io/team/codepen/pen/PNaGbb');
		const node = editor
			.getJSON()
			.content?.find((child) => child.type === 'embed');
		expect(node?.attrs?.src).toBe(
			'https://codepen.io/team/codepen/embed/PNaGbb'
		);
	});

	it('refuses any other page', () => {
		const editor = embed('https://example.com/page.html');
		expect(screen.getByRole('alert')).toBeTruthy();
		expect(types(editor)).toEqual(['paragraph']);
	});

	it('refuses a video link without the media blocks', () => {
		const editor = embed('https://cdn.test/a.mp4', [
			...createEmbeds({
				mediaMenu: false,
				captionMenu: false,
				resize: false
			})
		]);
		expect(screen.getByRole('alert')).toBeTruthy();
		expect(types(editor)).not.toContain('video');
	});
});
