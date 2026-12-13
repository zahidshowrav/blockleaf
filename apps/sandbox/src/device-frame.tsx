import { useEffect, useRef, useState } from 'react';

import type { BlockleafDocument } from '@blockleaf/editor';

import { EditorPane, RendererPane } from './panes.js';
import { params } from './params.js';
import { initialTheme, usePageTheme, type Theme } from './theme.js';

/**
 * The device preview. A `div` of phone width would not do: the stylesheet's
 * breakpoints are media queries, which read the window's width, not the
 * box's. So the pane runs in an iframe of the device's size, as the
 * browser's own device mode does, and the document goes back and forth as
 * messages.
 */

export type FramedPane = 'editor' | 'renderer';

export type Device = {
	id: string;
	label: string;
	width: number;
	height: number;
};

export const DEVICES: Device[] = [
	{ id: 'phone', label: 'Phone', width: 390, height: 844 },
	{ id: 'tablet', label: 'Tablet', width: 768, height: 1024 },
	{ id: 'laptop', label: 'Laptop', width: 1280, height: 800 }
];

const SOURCE = 'blockleaf-sandbox';

type Message =
	| { source: typeof SOURCE; type: 'ready' }
	| { source: typeof SOURCE; type: 'doc'; doc: BlockleafDocument };

const isMessage = (data: unknown): data is Message =>
	typeof data === 'object' &&
	data !== null &&
	(data as { source?: unknown }).source === SOURCE;

const post = (target: Window | null | undefined, message: Message) =>
	target?.postMessage(message, window.location.origin);

/** Which pane this page is, when it is itself inside a device frame. */
export const framedPane = (): FramedPane | null => {
	const frame = params.get('frame');
	return frame === 'editor' || frame === 'renderer' ? frame : null;
};

type DeviceFrameProps = {
	pane: FramedPane;
	device: Device;
	all: boolean;
	dir?: 'rtl';
	theme: Theme;
	doc: BlockleafDocument;
	onChange: (doc: BlockleafDocument) => void;
};

/** The parent's side: the iframe, and the document sent into it. */
export const DeviceFrame = ({
	pane,
	device,
	all,
	dir,
	theme,
	doc,
	onChange
}: DeviceFrameProps) => {
	const frameRef = useRef<HTMLIFrameElement>(null);
	// The latest document, for the frame that asks for it after a reload.
	const docRef = useRef(doc);

	const src = (() => {
		const next = new URLSearchParams(params);
		next.set('frame', pane);
		if (all) next.set('all', '');
		else next.delete('all');
		if (dir) next.set('rtl', '');
		else next.delete('rtl');
		next.set('theme', theme);
		return `${window.location.pathname}?${next.toString()}`;
	})();

	useEffect(() => {
		docRef.current = doc;
	}, [doc]);

	useEffect(() => {
		const onMessage = (event: MessageEvent) => {
			if (event.origin !== window.location.origin) return;
			if (event.source !== frameRef.current?.contentWindow) return;
			if (!isMessage(event.data)) return;
			if (event.data.type === 'ready') {
				post(frameRef.current?.contentWindow, {
					source: SOURCE,
					type: 'doc',
					doc: docRef.current
				});
			} else {
				onChange(event.data.doc);
			}
		};
		window.addEventListener('message', onMessage);
		return () => window.removeEventListener('message', onMessage);
	}, [onChange]);

	// The renderer follows the document. The editor is its source, so it is
	// only sent the document once, when it asks.
	useEffect(() => {
		if (pane !== 'renderer') return;
		post(frameRef.current?.contentWindow, {
			source: SOURCE,
			type: 'doc',
			doc
		});
	}, [pane, doc]);

	return (
		<div className="sandbox__stage">
			<iframe
				ref={frameRef}
				key={src}
				src={src}
				title={`${pane === 'editor' ? 'Editor' : 'Renderer'} on a ${device.label.toLowerCase()}`}
				className="sandbox__device"
				style={{ width: device.width, height: device.height }}
			/>
		</div>
	);
};

/** The framed page's side: waits for the document, then shows one pane. */
export const FramedApp = ({ pane }: { pane: FramedPane }) => {
	const [doc, setDoc] = useState<BlockleafDocument | null>(null);
	const all = params.has('all');
	const dir = params.has('rtl') ? 'rtl' : undefined;
	const theme = initialTheme();
	usePageTheme(theme);

	useEffect(() => {
		const onMessage = (event: MessageEvent) => {
			if (event.origin !== window.location.origin) return;
			if (event.source !== window.parent) return;
			if (!isMessage(event.data) || event.data.type !== 'doc') return;
			setDoc(event.data.doc);
		};
		window.addEventListener('message', onMessage);
		post(window.parent, { source: SOURCE, type: 'ready' });
		return () => window.removeEventListener('message', onMessage);
	}, []);

	if (!doc) return null;

	const send = (next: BlockleafDocument) =>
		post(window.parent, { source: SOURCE, type: 'doc', doc: next });

	return (
		<main className="sandbox sandbox--framed">
			{pane === 'editor' ? (
				<EditorPane
					// Mounted once, with the document it was first sent.
					doc={doc}
					all={all}
					dir={dir}
					theme={theme}
					onChange={send}
					// Every keystroke, so switching back loses nothing.
					onTyping={send}
				/>
			) : (
				<RendererPane
					doc={doc}
					dir={dir}
					theme={theme}
				/>
			)}
		</main>
	);
};
