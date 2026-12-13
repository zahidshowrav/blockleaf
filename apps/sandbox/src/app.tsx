import { useCallback, useRef, useState } from 'react';

import { SCHEMA_VERSION, type BlockleafDocument } from '@blockleaf/editor';

import {
	DEVICES,
	DeviceFrame,
	FramedApp,
	framedPane,
	type Device
} from './device-frame.js';
import { initialDocument } from './documents.js';
import { EditorPane, RendererPane } from './panes.js';
import { params } from './params.js';
import { initialTheme, usePageTheme, type Theme } from './theme.js';

/**
 * Not a demo — a workbench. It exists so extension work has a fast reload loop
 * without booting the docs site. The polished demo lives in apps/docs (M4).
 *
 * Three tabs, one shown at a time: the editor, the stored document, and the
 * document through `@blockleaf/renderer`. Every tab stays mounted and the
 * others are `hidden`, so the e2e suite can read the document while it types.
 */

type Tab = 'editor' | 'document' | 'renderer';

const TABS: { id: Tab; label: string }[] = [
	{ id: 'editor', label: 'Editor' },
	{ id: 'document', label: 'Document' },
	{ id: 'renderer', label: 'Renderer' }
];

/**
 * `?all`, `?rtl` and `?theme` survive a reload, so each switch is written
 * back to the address.
 */
const remember = (name: 'all' | 'rtl', on: boolean) => {
	const next = new URL(window.location.href);
	if (on) next.searchParams.set(name, '');
	else next.searchParams.delete(name);
	window.history.replaceState(null, '', next);
};

const rememberTheme = (theme: Theme) => {
	const next = new URL(window.location.href);
	next.searchParams.set('theme', theme);
	window.history.replaceState(null, '', next);
};

const Workbench = () => {
	const [doc, setDoc] = useState<BlockleafDocument>(initialDocument);
	const [dirty, setDirty] = useState(false);
	const [uploadError, setUploadError] = useState<string | null>(null);
	const [tab, setTab] = useState<Tab>('editor');
	const [all, setAll] = useState(() => params.has('all'));
	const [rtl, setRtl] = useState(() => params.has('rtl'));
	const dir = rtl ? 'rtl' : undefined;
	const [theme, setTheme] = useState<Theme>(initialTheme);
	usePageTheme(theme);
	// `null` is the full width of the window.
	const [device, setDevice] = useState<Device | null>(null);

	// The document as of the last keystroke. `onChange` waits for typing to
	// pause, and a new editor opened before then would miss the last words.
	const latest = useRef(doc);

	const onChange = useCallback((next: BlockleafDocument) => {
		latest.current = next;
		setDoc(next);
		setDirty(false);
	}, []);
	const onTyping = useCallback((next: BlockleafDocument) => {
		latest.current = next;
		setDirty(true);
	}, []);

	const toggleAll = () => {
		setDoc(latest.current);
		remember('all', !all);
		setAll(!all);
	};

	const toggleRtl = () => {
		setDoc(latest.current);
		remember('rtl', !rtl);
		setRtl(!rtl);
	};

	// The editor keeps its document: only its `data-theme` changes.
	const toggleTheme = () => {
		const next = theme === 'dark' ? 'light' : 'dark';
		rememberTheme(next);
		setTheme(next);
	};

	const pickDevice = (next: Device | null) => {
		setDoc(latest.current);
		setDevice(next);
	};

	const previewable = tab === 'editor' || tab === 'renderer';

	return (
		<main className="sandbox">
			<header className="sandbox__bar">
				<div className="sandbox__title">
					<img
						src="/favicon.png"
						alt=""
						width="22"
						height="22"
					/>
					<h1>Blockleaf sandbox</h1>
					<span className="sandbox__status">
						schema v{SCHEMA_VERSION} ·{' '}
						{dirty ? 'typing…' : 'settled'}
					</span>
					{uploadError ? (
						<span
							className="sandbox__upload-error"
							role="alert"
						>
							{uploadError}
						</span>
					) : null}
				</div>

				<div className="sandbox__controls">
					<div
						role="tablist"
						aria-label="View"
						className="sandbox__tabs"
					>
						{TABS.map(({ id, label }) => (
							<button
								key={id}
								type="button"
								role="tab"
								id={`sandbox-tab-${id}`}
								aria-selected={tab === id}
								aria-controls={`sandbox-panel-${id}`}
								className="sandbox__tab"
								onClick={() => setTab(id)}
							>
								{label}
							</button>
						))}
					</div>

					<div className="sandbox__options">
						{previewable && (
							<div
								role="group"
								aria-label="Device"
								className="sandbox__devices"
							>
								{[null, ...DEVICES].map((each) => (
									<button
										key={each?.id ?? 'full'}
										type="button"
										aria-pressed={device?.id === each?.id}
										className="sandbox__device-button"
										title={
											each
												? `${each.width} × ${each.height}`
												: 'The full width of the window'
										}
										onClick={() => pickDevice(each)}
									>
										{each?.label ?? 'Full'}
									</button>
								))}
							</div>
						)}

						<label className="sandbox__switch">
							<input
								type="checkbox"
								role="switch"
								checked={all}
								onChange={toggleAll}
							/>
							All features
						</label>

						<label className="sandbox__switch">
							<input
								type="checkbox"
								role="switch"
								checked={rtl}
								onChange={toggleRtl}
							/>
							Right to left
						</label>

						<label className="sandbox__switch">
							<input
								type="checkbox"
								role="switch"
								checked={theme === 'dark'}
								onChange={toggleTheme}
							/>
							Dark mode
						</label>
					</div>
				</div>
			</header>

			<section
				role="tabpanel"
				id="sandbox-panel-editor"
				aria-labelledby="sandbox-tab-editor"
				className="sandbox__pane"
				hidden={tab !== 'editor'}
			>
				{device ? (
					tab === 'editor' && (
						<DeviceFrame
							pane="editor"
							device={device}
							all={all}
							dir={dir}
							theme={theme}
							doc={doc}
							onChange={onChange}
						/>
					)
				) : (
					<EditorPane
						// A new set of extensions is a new editor, opened on
						// the document as it stands.
						key={String(all)}
						doc={doc}
						all={all}
						dir={dir}
						theme={theme}
						onChange={onChange}
						onTyping={onTyping}
						onUploadError={setUploadError}
					/>
				)}
			</section>

			{/*
			 * `?json=0` leaves it out. Re-stringifying a long document on
			 * every change is the workbench's own cost, and it swamps the
			 * editor's when something is being measured.
			 */}
			{params.get('json') === '0' ? null : (
				<pre
					role="tabpanel"
					id="sandbox-panel-document"
					aria-labelledby="sandbox-tab-document"
					className="sandbox__pane sandbox__json"
					hidden={tab !== 'document'}
				>
					{JSON.stringify(doc, null, 2)}
				</pre>
			)}

			<section
				role="tabpanel"
				id="sandbox-panel-renderer"
				aria-labelledby="sandbox-tab-renderer"
				className="sandbox__pane"
				hidden={tab !== 'renderer'}
			>
				{tab === 'renderer' &&
					(device ? (
						<DeviceFrame
							pane="renderer"
							device={device}
							all={all}
							dir={dir}
							theme={theme}
							doc={doc}
							onChange={onChange}
						/>
					) : (
						<RendererPane
							doc={doc}
							dir={dir}
							theme={theme}
						/>
					))}
			</section>
		</main>
	);
};

export const App = () => {
	const pane = framedPane();
	return pane ? <FramedApp pane={pane} /> : <Workbench />;
};
