import type { SVGProps } from 'react';

export type IconProps = SVGProps<SVGSVGElement>;

export const TextIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<path d="M4 7V4h16v3M9 20h6M12 4v16" />
	</svg>
);

export const Heading1Icon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<path d="M4 12h8M4 18V6M12 18V6M17 12l3-2v8" />
	</svg>
);

export const Heading2Icon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<path d="M4 12h8M4 18V6M12 18V6M21 18h-4c0-4 4-3 4-6 0-1.5-1-2.5-2.5-2.5-1.2 0-2 .7-2.3 1.7" />
	</svg>
);

export const Heading3Icon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<path d="M4 12h8M4 18V6M12 18V6M17.5 10.5c.7-.7 1.7-1 2.5-.5 1 .6 1 2 0 2.5M17.5 15.5c.7.7 1.7 1 2.5.5 1-.6 1-2 0-2.5" />
	</svg>
);

export const BulletListIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<line
			x1="8"
			y1="6"
			x2="21"
			y2="6"
		/>
		<line
			x1="8"
			y1="12"
			x2="21"
			y2="12"
		/>
		<line
			x1="8"
			y1="18"
			x2="21"
			y2="18"
		/>
		<line
			x1="3"
			y1="6"
			x2="3.01"
			y2="6"
		/>
		<line
			x1="3"
			y1="12"
			x2="3.01"
			y2="12"
		/>
		<line
			x1="3"
			y1="18"
			x2="3.01"
			y2="18"
		/>
	</svg>
);

export const OrderedListIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<line
			x1="10"
			y1="6"
			x2="21"
			y2="6"
		/>
		<line
			x1="10"
			y1="12"
			x2="21"
			y2="12"
		/>
		<line
			x1="10"
			y1="18"
			x2="21"
			y2="18"
		/>
		<path d="M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />
	</svg>
);

export const TaskListIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<rect
			x="3"
			y="5"
			width="6"
			height="6"
			rx="1"
		/>
		<path d="m5 8 1 1 2-2M13 6h8M13 12h8M13 18h8M3 15h6M3 19h6" />
	</svg>
);

export const QuoteIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<path d="M3 21c3 0 7-1 7-8V5c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v6c0 1.1.9 2 2 2 0 4-2 6-3 6m12 0c3 0 7-1 7-8V5c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v6c0 1.1.9 2 2 2 0 4-2 6-3 6" />
	</svg>
);

export const CodeIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<polyline points="16 18 22 12 16 6" />
		<polyline points="8 6 2 12 8 18" />
	</svg>
);

export const CalloutIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4" />
	</svg>
);

export const DividerIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<line
			x1="3"
			y1="12"
			x2="21"
			y2="12"
		/>
	</svg>
);

export const TableIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<rect
			width="18"
			height="18"
			x="3"
			y="3"
			rx="2"
		/>
		<path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
	</svg>
);

export const ImageIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<rect
			width="18"
			height="18"
			x="3"
			y="3"
			rx="2"
		/>
		<circle
			cx="9"
			cy="9"
			r="2"
		/>
		<path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21" />
	</svg>
);

export const TableOfContentsIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<path d="M4 6h16M8 12h12M8 18h12" />
	</svg>
);

export const ToggleIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<polyline points="4 7 8 11 4 15" />
		<path d="M12 9h8M12 15h8" />
	</svg>
);

const mediaIcon = (path: string) => {
	const Icon = (props: IconProps) => (
		<svg
			viewBox="0 0 24 24"
			width="16"
			height="16"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			{...props}
		>
			<path d={path} />
		</svg>
	);
	return Icon;
};

/** A film frame with a play triangle. */
export const VideoIcon = /* @__PURE__ */ mediaIcon(
	'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM10 9v6l5-3z'
);

/** A note. */
export const AudioIcon = /* @__PURE__ */ mediaIcon(
	'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
);

/** A frame around a play button: another site's player. */
export const EmbedIcon = /* @__PURE__ */ mediaIcon(
	'M3 5h18v14H3zM3 9h18M10 12.5v4l3.5-2z'
);

/** A card with a picture beside two lines of text. */
export const LinkPreviewIcon = /* @__PURE__ */ mediaIcon(
	'M3 6h18v12H3zM14 6v12M6 10h5M6 14h3'
);

/** A page with a folded corner. */
export const FileIcon = /* @__PURE__ */ mediaIcon(
	'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5'
);

/** A frame split down the middle: blocks side by side. */
export const ColumnsIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<rect
			x="3"
			y="4"
			width="18"
			height="16"
			rx="2"
		/>
		<path d="M12 4v16" />
	</svg>
);

export const MathIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<path d="M18 5H6l6 7-6 7h12" />
	</svg>
);

/** A smiling face: the emoji picker. */
export const EmojiIcon = (props: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		{...props}
	>
		<circle
			cx="12"
			cy="12"
			r="9"
		/>
		<path d="M8 14s1.5 2 4 2 4-2 4-2" />
		<path d="M9 9h.01" />
		<path d="M15 9h.01" />
	</svg>
);
