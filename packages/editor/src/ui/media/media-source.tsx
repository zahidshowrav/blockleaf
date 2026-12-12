import {
	useEffect,
	useId,
	useRef,
	useState,
	type FormEvent,
	type KeyboardEvent as ReactKeyboardEvent
} from 'react';

type Tab = 'upload' | 'embed';

export type MediaSourceProps = {
	/** Names the tab list. */
	name: string;
	/** The two tabs' names. */
	uploadTab: string;
	embedTab: string;
	/** The Upload tab's button. Absent, there is no Upload tab. */
	uploadButton?: string;
	onUpload: () => void;
	/** The address field's accessible name and placeholder. */
	address: string;
	placeholder: string;
	/** The Embed tab's button. */
	submit: string;
	/** A line under the address field saying what it takes. Optional. */
	help?: string;
	/** The tab it opens on, where there are both. Upload by default. */
	startOn?: Tab;
	/**
	 * Takes the typed address. Returns why it was refused, which is shown
	 * under the field, or `null` once it is in place.
	 */
	onSubmit: (url: string) => string | null;
	onCancel: () => void;
};

/**
 * Where a file comes from: an Upload tab, whose button opens the device's
 * file picker, and an Embed tab, which takes an address. Shared by the slash
 * menu's pickers, which add a block, and the toolbar's Replace panel, which
 * puts a new file or address into one.
 */
export const MediaSource = ({
	name,
	uploadTab,
	embedTab,
	uploadButton,
	onUpload,
	address,
	placeholder,
	submit,
	help,
	startOn = 'upload',
	onSubmit,
	onCancel
}: MediaSourceProps) => {
	const tabs: Tab[] = uploadButton ? ['upload', 'embed'] : ['embed'];
	const [tab, setTab] = useState<Tab>(
		tabs.includes(startOn) ? startOn : tabs[0]!
	);
	const [value, setValue] = useState('');
	const [error, setError] = useState<string | null>(null);
	const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement>>>({});
	const uploadRef = useRef<HTMLButtonElement>(null);
	const input = useRef<HTMLInputElement>(null);
	const id = useId();

	// Whether the open panel's control takes the focus: on open, and after a
	// click on a tab. The arrow keys keep it on the tabs.
	const focusPanel = useRef(true);

	useEffect(() => {
		if (!focusPanel.current) return;
		focusPanel.current = false;
		(tab === 'upload' ? uploadRef : input).current?.focus();
	}, [tab]);

	const send = (event: FormEvent) => {
		event.preventDefault();
		setError(onSubmit(value.trim()));
	};

	// Arrow keys, Home and End move between the tabs, as in any tab list;
	// the tab moved to opens.
	const onTabKeyDown = (event: ReactKeyboardEvent) => {
		const at = tabs.indexOf(tab);
		const rtl =
			event.currentTarget.ownerDocument.defaultView?.getComputedStyle(
				event.currentTarget
			).direction === 'rtl';
		const step =
			event.key === 'ArrowRight'
				? rtl
					? -1
					: 1
				: event.key === 'ArrowLeft'
					? rtl
						? 1
						: -1
					: 0;
		let next: number | null = null;
		if (step) next = (at + step + tabs.length) % tabs.length;
		else if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = tabs.length - 1;
		if (next === null) return;
		event.preventDefault();
		focusPanel.current = false;
		const target = tabs[next]!;
		setTab(target);
		tabRefs.current[target]?.focus();
	};

	const tabId = (entry: Tab) => `${id}-${entry}-tab`;
	const panelId = (entry: Tab) => `${id}-${entry}-panel`;

	return (
		<div
			className="blockleaf-media-picker"
			onKeyDown={(event) => {
				if (event.key === 'Escape') {
					event.preventDefault();
					event.stopPropagation();
					onCancel();
				}
			}}
		>
			<div
				className="blockleaf-media-picker__tabs"
				role="tablist"
				aria-label={name}
			>
				{tabs.map((entry) => (
					<button
						key={entry}
						ref={(element) => {
							if (element) tabRefs.current[entry] = element;
						}}
						id={tabId(entry)}
						type="button"
						role="tab"
						className="blockleaf-media-picker__tab"
						aria-selected={tab === entry}
						aria-controls={panelId(entry)}
						tabIndex={tab === entry ? 0 : -1}
						onClick={() => {
							focusPanel.current = true;
							setTab(entry);
							if (tab === entry) {
								focusPanel.current = false;
								(entry === 'upload'
									? uploadRef
									: input
								).current?.focus();
							}
						}}
						onKeyDown={onTabKeyDown}
					>
						{entry === 'upload' ? uploadTab : embedTab}
					</button>
				))}
			</div>

			{tab === 'upload' ? (
				<div
					id={panelId('upload')}
					role="tabpanel"
					aria-labelledby={tabId('upload')}
					className="blockleaf-media-picker__panel"
				>
					<button
						ref={uploadRef}
						type="button"
						className="blockleaf-media-picker__button blockleaf-media-picker__button--wide"
						onClick={onUpload}
					>
						{uploadButton}
					</button>
				</div>
			) : (
				<div
					id={panelId('embed')}
					role="tabpanel"
					aria-labelledby={tabId('embed')}
				>
					<form
						className="blockleaf-media-picker__panel"
						// The message below says what is wrong, in the
						// editor's own words, rather than the browser's.
						noValidate
						onSubmit={send}
					>
						<input
							ref={input}
							className="blockleaf-url-picker__input blockleaf-media-picker__input"
							type="url"
							inputMode="url"
							value={value}
							placeholder={placeholder}
							aria-label={address}
							aria-invalid={error !== null || undefined}
							aria-describedby={
								[
									error ? `${id}-error` : '',
									help ? `${id}-help` : ''
								]
									.filter(Boolean)
									.join(' ') || undefined
							}
							onChange={(event) => {
								setValue(event.target.value);
								setError(null);
							}}
						/>
						<button
							type="submit"
							className="blockleaf-media-picker__button"
						>
							{submit}
						</button>
						{error ? (
							<p
								id={`${id}-error`}
								className="blockleaf-url-picker__error"
								role="alert"
							>
								{error}
							</p>
						) : null}
						{help ? (
							<p
								id={`${id}-help`}
								className="blockleaf-url-picker__help"
							>
								{help}
							</p>
						) : null}
					</form>
				</div>
			)}
		</div>
	);
};
