/** The page's query string, read once. Every sandbox flag lives here. */
export const params =
	typeof window === 'undefined'
		? new URLSearchParams()
		: new URLSearchParams(window.location.search);
