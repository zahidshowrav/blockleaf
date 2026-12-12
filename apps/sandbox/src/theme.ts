import { useEffect } from 'react';

import { params } from './params.js';

export type Theme = 'light' | 'dark';

/**
 * `?theme=light` or `?theme=dark`, written back by the switch so a reload
 * keeps it. Without one, the sandbox starts in the system's theme.
 */
export const initialTheme = (): Theme => {
	const stored = params.get('theme');
	if (stored === 'light' || stored === 'dark') return stored;
	return typeof window !== 'undefined' &&
		window.matchMedia?.('(prefers-color-scheme: dark)').matches
		? 'dark'
		: 'light';
};

/** The sandbox's own page, its bars and scrollbars, in the same theme. */
export const usePageTheme = (theme: Theme) => {
	useEffect(() => {
		document.documentElement.style.colorScheme = theme;
	}, [theme]);
};
