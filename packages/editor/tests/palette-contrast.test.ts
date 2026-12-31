import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { TEXT_COLORS } from '../src/core/constants.js';

const css = readFileSync('src/styles/blockleaf.css', 'utf8');

/** The hex values each rule that sets the property gives it, in file order. */
const values = (property: string) =>
	[...css.matchAll(new RegExp(`${property}: (#[0-9a-f]{6});`, 'g'))].map(
		(match) => match[1]!
	);

const luminance = (hex: string) => {
	const [r, g, b] = [1, 3, 5]
		.map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
		.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

const contrast = (a: string, b: string) => {
	const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
	return (light! + 0.05) / (dark! + 0.05);
};

// The light theme, the system's dark one, `data-theme="dark"`, and print.
const THEMES = [
	{ background: '#ffffff', text: '#1f2328' },
	{ background: '#0d1117', text: '#e6edf3' },
	{ background: '#0d1117', text: '#e6edf3' },
	{ background: '#ffffff', text: '#1f2328' }
];

describe('the colour palette', () => {
	it.each(TEXT_COLORS)('%s reads in every theme', (token) => {
		const text = values(`--bl-text-${token}`);
		const highlight = values(`--bl-highlight-${token}`);
		expect(text).toHaveLength(THEMES.length);
		expect(highlight).toHaveLength(THEMES.length);

		THEMES.forEach((theme, index) => {
			expect(
				contrast(text[index]!, theme.background)
			).toBeGreaterThanOrEqual(token.endsWith('-strong') ? 7 : 4.5);
			expect(
				contrast(highlight[index]!, theme.text)
			).toBeGreaterThanOrEqual(4.5);
		});
	});
});
