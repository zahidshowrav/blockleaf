/**
 * The strings the renderer puts into its output.
 *
 * They name what a screen reader would otherwise announce as nothing: the
 * box a wide table scrolls inside, a table of contents, the players and
 * frames. The editor has a full
 * label set; a renderer that hard-coded English while the editor
 * did not would be the odd one out.
 */
export interface RendererLabels {
	/** Accessible name of the box a wide table scrolls inside. */
	tableScrollRegion: string;
	/** Accessible name of a table of contents. */
	tableOfContents: string;
	/** Accessible name of a video player. */
	video: string;
	/** Accessible name of an audio player with no title. */
	audio: string;
	/** A file's size as shown on its block, from a byte count. */
	fileSize: (bytes: number) => string;
	/** Accessible name of a file block: its name and size, if known. */
	file: (name: string, size: string) => string;
	/** A file's download button, from what `file` returns. */
	download: (file: string) => string;
	/** Accessible name of an embed's frame, from its provider. */
	embed: (provider: string) => string;
}

const EMBED_NAMES: Record<string, string> = {
	youtube: 'YouTube video',
	vimeo: 'Vimeo video',
	loom: 'Loom video',
	spotify: 'Spotify player',
	codepen: 'CodePen pen',
	stackblitz: 'StackBlitz project',
	codesandbox: 'CodeSandbox sandbox',
	jsfiddle: 'JSFiddle fiddle',
	figma: 'Figma file',
	googledocs: 'Google Docs document',
	googlesheets: 'Google Sheets spreadsheet',
	googleslides: 'Google Slides presentation',
	miro: 'Miro board',
	soundcloud: 'SoundCloud player',
	googlemaps: 'Google Maps map',
	twitch: 'Twitch player',
	drawsql: 'DrawSQL diagram'
};

/**
 * A file size as people read it: `812 B`, `14 KB`, `1.5 MB`. The editor's
 * rule, so the two write the same text for the same file.
 */
const fileSize = (bytes: number): string => {
	const units = ['B', 'KB', 'MB', 'GB', 'TB'];
	let value = bytes;
	let unit = 0;
	while (value >= 1024 && unit < 4) {
		value /= 1024;
		unit += 1;
	}
	return `${unit === 0 || value >= 10 ? Math.round(value) : Math.round(value * 10) / 10} ${units[unit]}`;
};

export const defaultRendererLabels: RendererLabels = {
	tableScrollRegion: 'Table, scrollable',
	tableOfContents: 'Table of contents',
	video: 'Video',
	audio: 'Audio',
	fileSize,
	file: (name, size) => (size ? `${name}, ${size}` : name),
	download: (file) => `Download ${file}`,
	embed: (provider) => EMBED_NAMES[provider] ?? provider
};

export const resolveRendererLabels = (
	labels?: Partial<RendererLabels>
): RendererLabels => ({ ...defaultRendererLabels, ...labels });
