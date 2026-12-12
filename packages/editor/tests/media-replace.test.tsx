import { fireEvent, render, screen } from '@testing-library/react';
import { Editor, type JSONContent } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';

import { createExtensions } from '../src/core/extensions.js';
import { replaceMediaLink } from '../src/core/media-link.js';
import { createUploadExtension } from '../src/core/upload-extension.js';
import { createEmbeds } from '../src/embeds.js';
import {
	ATTACHMENT_NODE,
	AUDIO_NODE,
	VIDEO_NODE,
	createMedia
} from '../src/media.js';
import { createReplacePanel } from '../src/ui/media/panels.js';

const editors: Editor[] = [];

afterEach(() => {
	while (editors.length) editors.pop()?.destroy();
});

const open = (content: JSONContent[], upload = false) => {
	const editor = new Editor({
		extensions: [
			...createExtensions('standard'),
			...createMedia({ mediaMenu: false, captionMenu: false }),
			...createEmbeds({ mediaMenu: false, captionMenu: false }),
			...(upload
				? [
						createUploadExtension({
							adapter: {
								upload: (file) =>
									Promise.resolve({
										id: file.name,
										src: `/uploads/${file.name}`
									})
							}
						})
					]
				: [])
		],
		content: { type: 'doc', content }
	});
	editors.push(editor);
	return editor;
};

/** Selects the first block of this type, wherever it is. */
const select = (editor: Editor, type: string) => {
	let at = -1;
	editor.state.doc.descendants((node, pos) => {
		if (at === -1 && node.type.name === type) at = pos;
	});
	editor.view.dispatch(
		editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, at))
	);
};

const blocks = (editor: Editor) => {
	const found: JSONContent[] = [];
	const walk = (node: JSONContent) => {
		if (node.attrs && 'src' in node.attrs) found.push(node);
		node.content?.forEach(walk);
	};
	walk(editor.getJSON());
	return found;
};

const video: JSONContent = {
	type: VIDEO_NODE,
	attrs: { src: 'https://cdn.test/a.mp4', width: 480, align: 'center' }
};

const captioned = (block: JSONContent): JSONContent => ({
	type: 'figure',
	content: [
		block,
		{ type: 'caption', content: [{ type: 'text', text: 'Launch day' }] }
	]
});

describe('replacing a block from an address', () => {
	it('puts a new file into a video, keeping its size, alignment and caption', () => {
		const editor = open([captioned(video)]);
		select(editor, VIDEO_NODE);
		expect(replaceMediaLink(editor, 'https://cdn.test/b.webm')).toBeNull();
		expect(blocks(editor)).toEqual([
			expect.objectContaining({
				type: VIDEO_NODE,
				attrs: expect.objectContaining({
					src: 'https://cdn.test/b.webm',
					width: 480,
					align: 'center'
				})
			})
		]);
		expect(editor.getText()).toContain('Launch day');
	});

	it('turns a video into an embed for a video page, in its figure', () => {
		const editor = open([captioned(video)]);
		select(editor, VIDEO_NODE);
		expect(
			replaceMediaLink(editor, 'https://youtu.be/dQw4w9WgXcQ')
		).toBeNull();
		expect(blocks(editor)).toEqual([
			expect.objectContaining({
				type: 'embed',
				attrs: expect.objectContaining({
					src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
					width: 480,
					align: 'center'
				})
			})
		]);
		expect(editor.getText()).toContain('Launch day');
		expect(editor.state.selection).toBeInstanceOf(NodeSelection);
	});

	it('refuses a page for an image or a file, and an address that is not https', () => {
		const editor = open([
			{
				type: 'image',
				attrs: { src: 'https://cdn.test/a.png', alt: 'A' }
			}
		]);
		select(editor, 'image');
		expect(replaceMediaLink(editor, 'https://youtu.be/dQw4w9WgXcQ')).toBe(
			'notAFile'
		);
		expect(replaceMediaLink(editor, 'http://cdn.test/b.png')).toBe(
			'invalid'
		);
		expect(replaceMediaLink(editor, 'https://cdn.test/b.png')).toBeNull();
		expect(blocks(editor)[0]?.attrs).toMatchObject({
			src: 'https://cdn.test/b.png',
			alt: 'A'
		});
	});

	it("names a file after its new address, and keeps an audio clip's title", () => {
		const editor = open([
			{
				type: ATTACHMENT_NODE,
				attrs: { src: '/a.pdf', name: 'a.pdf', size: 10, mime: 'x' }
			},
			{ type: AUDIO_NODE, attrs: { src: '/a.mp3', title: 'Interview' } }
		]);
		select(editor, ATTACHMENT_NODE);
		replaceMediaLink(editor, 'https://cdn.test/report%202.pdf');
		select(editor, AUDIO_NODE);
		replaceMediaLink(editor, 'https://cdn.test/b.mp3');
		const [file, audio] = blocks(editor);
		expect(file?.attrs).toMatchObject({
			name: 'report 2.pdf',
			size: null,
			mime: null
		});
		expect(audio?.attrs).toMatchObject({
			src: 'https://cdn.test/b.mp3',
			title: 'Interview'
		});
	});

	it('moves an embed to another page, and drops a height a video does not take', () => {
		const editor = open([
			{
				type: 'embed',
				attrs: {
					src: 'https://codepen.io/someone/embed/abcDEF1',
					width: 600,
					height: 700
				}
			}
		]);
		select(editor, 'embed');
		expect(
			replaceMediaLink(editor, 'https://vimeo.com/76979871')
		).toBeNull();
		expect(blocks(editor)[0]?.attrs).toMatchObject({
			src: 'https://player.vimeo.com/video/76979871',
			width: 600,
			height: null
		});
	});

	it('turns an embed into a file block for a link to a file', () => {
		const editor = open([
			{
				type: 'embed',
				attrs: { src: 'https://player.vimeo.com/video/1', width: 600 }
			}
		]);
		select(editor, 'embed');
		expect(replaceMediaLink(editor, 'https://cdn.test/a.pdf')).toBeNull();
		expect(blocks(editor)[0]).toMatchObject({
			type: ATTACHMENT_NODE,
			attrs: { src: 'https://cdn.test/a.pdf', name: 'a.pdf', width: 600 }
		});
		select(editor, ATTACHMENT_NODE);
		expect(replaceMediaLink(editor, 'http://example.com/a.pdf')).toBe(
			'invalid'
		);
	});
});

describe('replacing a block from an upload', () => {
	const settle = async () => {
		await new Promise((resolve) => setTimeout(resolve, 0));
		await new Promise((resolve) => setTimeout(resolve, 0));
	};

	it('puts the file into the selected block rather than beside it', async () => {
		const editor = open([captioned(video), { type: 'paragraph' }], true);
		select(editor, VIDEO_NODE);
		editor.commands.uploadFiles(
			[
				new File(['x'], 'b.mp4', { type: 'video/mp4' }),
				new File(['y'], 'c.mp4', { type: 'video/mp4' })
			],
			undefined,
			{ replace: true }
		);
		await settle();
		expect(blocks(editor)).toEqual([
			expect.objectContaining({
				type: VIDEO_NODE,
				attrs: expect.objectContaining({
					src: '/uploads/b.mp4',
					width: 480,
					align: 'center'
				})
			})
		]);
		expect(editor.getText()).toContain('Launch day');
	});

	it('keeps a file block a file block, whatever the new file is', async () => {
		const editor = open(
			[
				{
					type: ATTACHMENT_NODE,
					attrs: { src: '/a.pdf', name: 'a.pdf', align: 'right' }
				}
			],
			true
		);
		select(editor, ATTACHMENT_NODE);
		editor.commands.uploadFiles(
			[new File(['xy'], 'photo.png', { type: 'image/png' })],
			undefined,
			{ replace: true }
		);
		await settle();
		expect(blocks(editor)).toEqual([
			expect.objectContaining({
				type: ATTACHMENT_NODE,
				attrs: expect.objectContaining({
					src: '/uploads/photo.png',
					name: 'photo.png',
					size: 2,
					mime: 'image/png',
					align: 'right'
				})
			})
		]);
	});

	it('swaps an embed for the uploaded file, keeping its size, alignment and caption', async () => {
		const editor = open(
			[
				captioned({
					type: 'embed',
					attrs: {
						src: 'https://player.vimeo.com/video/1',
						width: 600,
						align: 'center'
					}
				})
			],
			true
		);
		select(editor, 'embed');
		editor.commands.uploadFiles(
			[new File(['x'], 'talk.mp4', { type: 'video/mp4' })],
			undefined,
			{ replace: true }
		);
		await settle();
		expect(blocks(editor)).toEqual([
			expect.objectContaining({
				type: VIDEO_NODE,
				attrs: expect.objectContaining({
					src: '/uploads/talk.mp4',
					width: 600,
					align: 'center'
				})
			})
		]);
		expect(editor.getText()).toContain('Launch day');
		expect(editor.state.selection).toBeInstanceOf(NodeSelection);
	});
});

describe('the Replace panel', () => {
	const Panel = createReplacePanel().component;

	it('offers an embed the same Upload and Embed tabs', () => {
		const editor = open(
			[
				{
					type: 'embed',
					attrs: { src: 'https://player.vimeo.com/video/1' }
				}
			],
			true
		);
		select(editor, 'embed');
		render(
			<Panel
				editor={editor}
				onClose={() => {}}
			/>
		);
		const tabs = screen.getAllByRole('tab');
		expect(tabs.map((tab) => tab.textContent)).toEqual(['Upload', 'Embed']);
		expect(document.activeElement).toBe(screen.getByRole('textbox'));
		fireEvent.click(screen.getByRole('tab', { name: 'Upload' }));
		expect(
			screen.getByRole('button', { name: 'Upload media' })
		).toBeTruthy();
		expect(createReplacePanel().label(editor)).toBe('Replace embed');
	});

	it('changes the link of a link preview', () => {
		const editor = open([
			{
				type: 'linkPreview',
				attrs: {
					url: 'https://example.com/a',
					title: 'A',
					width: 400,
					align: 'right'
				}
			}
		]);
		select(editor, 'linkPreview');
		let closed = false;
		render(
			<Panel
				editor={editor}
				onClose={() => {
					closed = true;
				}}
			/>
		);
		expect(createReplacePanel().label(editor)).toBe('Change link');
		expect(
			screen.getAllByRole('tab').map((tab) => tab.textContent)
		).toEqual(['Link']);
		const field = screen.getByRole('textbox', {
			name: 'Link preview address'
		});
		fireEvent.change(field, { target: { value: 'http://example.com/b' } });
		fireEvent.submit(field.closest('form')!);
		expect(screen.getByRole('alert')).toBeTruthy();
		expect(closed).toBe(false);

		fireEvent.change(field, { target: { value: 'https://example.com/b' } });
		fireEvent.submit(field.closest('form')!);
		expect(closed).toBe(true);
		const card = editor.getJSON().content?.[0];
		expect(card?.attrs).toMatchObject({
			url: 'https://example.com/b',
			title: null,
			width: 400,
			align: 'right'
		});
	});
});
