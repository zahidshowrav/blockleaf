/**
 * The sites an embed may show, and the only addresses its frame may load.
 *
 * An `<iframe>` runs another site's page inside yours, so an embed's `src`
 * is held to a fixed list in the schema, as a link's `href` is. A stored
 * `src` is the provider's own player address, never the page someone
 * pasted: the editor turns a pasted page into a player address once, on the
 * way in, and everything after that only checks it against this list.
 *
 * Each pattern matches a whole address, `https:` only, on the provider's
 * player host, with an id of the shape that provider uses.
 */
export const EMBED_PROVIDERS = {
	youtube:
		/^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}(\?start=\d+)?$/,
	vimeo: /^https:\/\/player\.vimeo\.com\/video\/\d+(\?h=[\da-f]+)?$/,
	loom: /^https:\/\/www\.loom\.com\/embed\/[\da-f]{32}$/,
	spotify:
		/^https:\/\/open\.spotify\.com\/embed\/(track|album|playlist|episode|show)\/[A-Za-z\d]{22}$/,
	codepen:
		/^https:\/\/codepen\.io\/((team\/)?[\w-]+\/embed\/[A-Za-z\d]+|editor\/[\w-]+\/embed\/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/,
	stackblitz:
		/^https:\/\/stackblitz\.com\/(edit\/[\w-]+\?embed=1|github\/[\w.-]+\/[\w.-]+(\/tree\/[\w.-]+)?\?embed=1&ctl=1&view=editor)(&file=[\w./-]+)?$/,
	codesandbox: /^https:\/\/codesandbox\.io\/embed\/[\w-]+$/,
	jsfiddle: /^https:\/\/jsfiddle\.net\/([\w-]+\/)?[A-Za-z\d]+\/embedded\/$/,
	figma: /^https:\/\/embed\.figma\.com\/(design|board|proto)\/[A-Za-z\d]+\?(node-id=\d+-\d+&)?embed-host=blockleaf$/,
	googledocs:
		/^https:\/\/docs\.google\.com\/document\/d\/([\w-]{25,}\/preview|e\/2PACX-[\w-]+\/pub\?embedded=true)$/,
	googlesheets:
		/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]{25,}\/preview(#gid=\d+)?|e\/2PACX-[\w-]+\/pubhtml\?(gid=\d+&single=true&)?widget=true&headers=false)$/,
	googleslides:
		/^https:\/\/docs\.google\.com\/presentation\/d\/(e\/2PACX-[\w-]+|[\w-]{25,})\/embed\?start=false&loop=false&delayms=3000$/,
	miro: /^https:\/\/miro\.com\/app\/live-embed\/[\w-]+=\/$/,
	soundcloud:
		/^https:\/\/w\.soundcloud\.com\/player\/\?url=https%3A%2F%2F(soundcloud\.com(%2F[\w-]+){2,4}|api\.soundcloud\.com%2F(tracks|playlists)%2F\d+)$/,
	googlemaps:
		/^https:\/\/www\.google\.com\/maps\/embed\?(origin=mfe&)?pb=[\w!.%+,:-]+$/,
	twitch: /^https:\/\/(player\.twitch\.tv\/\?(channel=\w{1,25}|video=v\d+)|clips\.twitch\.tv\/embed\?clip=[\w-]+)$/,
	drawsql: /^https:\/\/drawsql\.app\/teams\/[\w-]+\/diagrams\/[\w-]+\/embed$/
} as const;

export type EmbedProvider = keyof typeof EMBED_PROVIDERS;

/**
 * Video players, drawn in their video's shape. Every other provider shows
 * a page of a set height, which can be made taller or shorter.
 */
const SHAPED_PROVIDERS: ReadonlySet<string> = new Set([
	'youtube',
	'vimeo',
	'loom',
	'twitch',
	'googleslides'
]);

/**
 * The address a frame loads, from the stored player address. A Twitch
 * player only plays on the sites its address names, as `parent`, so the
 * names of the sites showing it are added here and never stored: the same
 * document is shown on more than one site.
 */
export const embedFrameSrc = (src: string, hosts: readonly string[]): string =>
	embedProviderOf(src) === 'twitch'
		? src +
			hosts
				.filter((host) => /^[\w.-]+$/.test(host))
				.map((host) => `&parent=${host}`)
				.join('')
		: src;

/** The shortest and tallest a stored embed height may be, in pixels. */
export const MIN_EMBED_HEIGHT = 120;
export const MAX_EMBED_HEIGHT = 2000;

/**
 * A stored embed height: whole pixels, kept between 120 and 2000, or
 * `null` for anything that is not a positive number.
 */
export const readEmbedHeight = (value: unknown): number | null =>
	typeof value === 'number' && Number.isFinite(value) && value > 0
		? Math.round(
				Math.min(Math.max(value, MIN_EMBED_HEIGHT), MAX_EMBED_HEIGHT)
			)
		: null;

/**
 * The provider a player address belongs to, or `null` when it is not on the
 * list. Every stored or rendered `src` goes through this.
 */
export const embedProviderOf = (src: string): EmbedProvider | null => {
	for (const [provider, pattern] of Object.entries(EMBED_PROVIDERS)) {
		if (pattern.test(src)) return provider as EmbedProvider;
	}
	return null;
};

/** Whether an embed's height may be changed: not for a video player. */
export const embedHasFreeHeight = (src: unknown): boolean => {
	const provider = typeof src === 'string' ? embedProviderOf(src) : null;
	return provider !== null && !SHAPED_PROVIDERS.has(provider);
};

/** A player address that is on the list, or `null`. */
export const sanitizeEmbedSrc = (src: string): string | null => {
	const trimmed = src.trim();
	return embedProviderOf(trimmed) ? trimmed : null;
};

/** `90`, `1m30s` or `1h2m3s`, as YouTube writes a start time, in seconds. */
const seconds = (value: string | null): number => {
	if (!value) return 0;
	if (/^\d+$/.test(value)) return Number(value);
	const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value);
	if (!match) return 0;
	const [, h = '0', m = '0', s = '0'] = match;
	return Number(h) * 3600 + Number(m) * 60 + Number(s);
};

const youtube = (url: URL, host: string, path: string[]): string | null => {
	let id: string | null = null;
	if (host === 'youtu.be') id = path[0] ?? null;
	else if (path[0] === 'watch') id = url.searchParams.get('v');
	else if (['embed', 'shorts', 'live', 'v'].includes(path[0] ?? ''))
		id = path[1] ?? null;
	if (!id) return null;
	const start = seconds(
		url.searchParams.get('t') ?? url.searchParams.get('start')
	);
	return `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ''}`;
};

const vimeo = (url: URL, host: string, path: string[]): string | null => {
	// `player.vimeo.com/video/1?h=abc`, `vimeo.com/1`, or an unlisted
	// `vimeo.com/1/abc`, whose second part is the key the player needs.
	const [first, second] =
		host === 'player.vimeo.com' && path[0] === 'video'
			? [path[1], url.searchParams.get('h')]
			: [path[0], path[1] ?? url.searchParams.get('h')];
	if (!first || !/^\d+$/.test(first)) return null;
	return `https://player.vimeo.com/video/${first}${second ? `?h=${second}` : ''}`;
};

/** The ways CodePen shows one pen: its page, full screen, details, or embedded. */
const PEN_VIEWS = new Set(['pen', 'full', 'details', 'embed']);

/** A CodePen 2.0 pen's id: a UUID, in lower case. */
const PEN_2_ID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

const codepen = (path: string[]): string | null => {
	// A pen in CodePen 2.0's editor: `editor/<user>/pen/<id>`, sometimes
	// with a short hash after the id. Its embed is
	// `editor/<user>/embed/<id>`, which shows the code beside the preview.
	// A 2.0 id under a classic `<user>/embed/` path is the same pen.
	const editor = path[0] === 'editor' ? path.slice(1) : path;
	const [user, view, id] = editor;
	if (user && view && PEN_VIEWS.has(view) && id && PEN_2_ID.test(id)) {
		return `https://codepen.io/editor/${user}/embed/${id.toLowerCase()}`;
	}
	if (path[0] === 'editor') return null;
	// A team's pen has `team/<name>` where a person's has `<user>`.
	const owner = path[0] === 'team' ? `team/${path[1] ?? ''}` : path[0];
	let rest = path.slice(path[0] === 'team' ? 2 : 1);
	// The embed's own `embed/preview/<slug>`, which starts on the result.
	if (rest[0] === 'embed' && rest[1] === 'preview')
		rest = ['embed', rest[2] ?? ''];
	const [classicView, slug] = rest;
	return owner && classicView && PEN_VIEWS.has(classicView) && slug
		? `https://codepen.io/${owner}/embed/${slug}`
		: null;
};

/**
 * A StackBlitz project, `stackblitz.com/edit/<id>`, in its embed view. The
 * file it opens on is kept.
 */
const stackblitz = (url: URL, _host: string, path: string[]): string | null => {
	if (path[0] === 'github') return github(url, '', path.slice(1));
	if (path[0] !== 'edit' || !path[1]) return null;
	const file = url.searchParams.get('file');
	return `https://stackblitz.com/edit/${path[1]}?embed=1${
		file && /^[\w./-]+$/.test(file) ? `&file=${file}` : ''
	}`;
};

/** A sandbox, `codesandbox.io/s/<id>` or `/p/sandbox/<id>`, as its embed. */
const codesandbox = (
	_url: URL,
	_host: string,
	path: string[]
): string | null => {
	const id =
		path[0] === 's' || path[0] === 'embed'
			? path[1]
			: path[0] === 'p' && path[1] === 'sandbox'
				? path[2]
				: undefined;
	return id ? `https://codesandbox.io/embed/${id}` : null;
};

/**
 * A fiddle, `jsfiddle.net/<user>/<id>/` or an anonymous `jsfiddle.net/<id>/`.
 * A version number after the id is dropped: the embed shows the latest.
 */
const jsfiddle = (_url: URL, _host: string, path: string[]): string | null => {
	const at = path.indexOf('embedded');
	let parts = at === -1 ? path : path.slice(0, at);
	if (parts.length > 1 && /^\d+$/.test(parts[parts.length - 1]!)) {
		parts = parts.slice(0, -1);
	}
	if (parts.length < 1 || parts.length > 2) return null;
	return `https://jsfiddle.net/${parts.join('/')}/embedded/`;
};

/** What Figma is told the embedding site is. It asks every embed for one. */
const FIGMA_EMBED_HOST = 'blockleaf';

/**
 * A Figma design, FigJam board or prototype, on Figma's embed host. A
 * prototype keeps the frame it starts on.
 */
const figma = (url: URL, _host: string, path: string[]): string | null => {
	const kind = path[0] === 'file' ? 'design' : path[0];
	if (!kind || !['design', 'board', 'proto'].includes(kind) || !path[1]) {
		return null;
	}
	const node = url.searchParams.get('node-id')?.replace(':', '-');
	return `https://embed.figma.com/${kind}/${path[1]}?${
		node && /^\d+-\d+$/.test(node) ? `node-id=${node}&` : ''
	}embed-host=${FIGMA_EMBED_HOST}`;
};

/**
 * Code from a public GitHub repository. GitHub's own pages cannot be shown
 * in a frame, so the repository opens in StackBlitz's editor, which loads it
 * only when the reader presses its button. A link to one file opens on that
 * file.
 */
const github = (url: URL, _host: string, path: string[]): string | null => {
	const [owner, repo, kind, ref, ...rest] = path;
	if (!owner || !repo) return null;
	const branch = (kind === 'blob' || kind === 'tree') && ref ? ref : null;
	const file =
		kind === 'blob' && rest.length
			? rest.join('/')
			: url.searchParams.get('file');
	return `https://stackblitz.com/github/${owner}/${repo.replace(/\.git$/, '')}${
		branch ? `/tree/${branch}` : ''
	}?embed=1&ctl=1&view=editor${file ? `&file=${file}` : ''}`;
};

const SLIDES_OPTIONS = 'start=false&loop=false&delayms=3000';

/**
 * A Google Doc, Sheet or Slides deck: a link to one shared with anyone who
 * has the link, or the address it was published to the web at. A sheet
 * keeps the tab it was on.
 */
const google = (url: URL, _host: string, path: string[]): string | null => {
	// `a/<domain>/` for a Workspace file, and `u/<n>/` after the kind for
	// the signed-in account, say nothing about the file itself.
	let parts = path[0] === 'a' ? path.slice(2) : path;
	if (parts[1] === 'u') parts = [parts[0] ?? '', ...parts.slice(3)];
	const [kind, d, first, second] = parts;
	if (d !== 'd' || !first) return null;
	const raw =
		/^gid=(\d+)/.exec(url.hash.slice(1))?.[1] ??
		url.searchParams.get('gid');
	const gid = raw && /^\d+$/.test(raw) ? raw : null;
	const base = `https://docs.google.com/${kind}/d/`;
	if (first === 'e') {
		if (!second) return null;
		if (kind === 'document') return `${base}e/${second}/pub?embedded=true`;
		if (kind === 'spreadsheets') {
			return `${base}e/${second}/pubhtml?${
				gid ? `gid=${gid}&single=true&` : ''
			}widget=true&headers=false`;
		}
		return kind === 'presentation'
			? `${base}e/${second}/embed?${SLIDES_OPTIONS}`
			: null;
	}
	if (kind === 'document') return `${base}${first}/preview`;
	if (kind === 'spreadsheets') {
		return `${base}${first}/preview${gid ? `#gid=${gid}` : ''}`;
	}
	return kind === 'presentation'
		? `${base}${first}/embed?${SLIDES_OPTIONS}`
		: null;
};

/** A SoundCloud track or playlist, in SoundCloud's own player. */
const soundcloud = (url: URL, host: string, path: string[]): string | null => {
	const player = 'https://w.soundcloud.com/player/?url=';
	if (host === 'w.soundcloud.com') {
		let inner: URL;
		try {
			inner = new URL(url.searchParams.get('url') ?? '');
		} catch {
			return null;
		}
		const parts = inner.pathname.split('/').filter(Boolean);
		if (inner.hostname === 'api.soundcloud.com') {
			return `${player}${encodeURIComponent(`https://api.soundcloud.com/${parts.join('/')}`)}`;
		}
		return /^((www|m)\.)?soundcloud\.com$/.test(inner.hostname)
			? soundcloud(inner, 'soundcloud.com', parts)
			: null;
	}
	return path.length >= 2 && path.length <= 4
		? `${player}${encodeURIComponent(`https://soundcloud.com/${path.join('/')}`)}`
		: null;
};

/**
 * A place, a search or a spot on Google Maps, as a map with no API key. A
 * map's own embed code is kept as it is; a link to a place, a search or a
 * point becomes a map of it.
 */
const googleMaps = (url: URL, host: string, path: string[]): string | null => {
	const parts = host === 'maps.google.com' ? ['maps', ...path] : path;
	if (parts[0] !== 'maps') return null;
	const embed = 'https://www.google.com/maps/embed?';
	if (parts[1] === 'embed') {
		const pb = /[?&]pb=([^&]+)/.exec(url.search)?.[1];
		if (!pb) return null;
		return `${embed}${url.searchParams.get('origin') === 'mfe' ? 'origin=mfe&' : ''}pb=${pb}`;
	}
	const at = parts.find((part) => part.startsWith('@'));
	const point = at ? /^@(-?[\d.]+),(-?[\d.]+)(?:,([\d.]+)z)?/.exec(at) : null;
	const named =
		parts[1] === 'place' || parts[1] === 'search' ? parts[2] : undefined;
	const query =
		url.searchParams.get('q') ??
		(named
			? decodeURIComponent(named.replace(/\+/g, ' '))
			: point
				? `${point[1]},${point[2]}`
				: null);
	if (!query) return null;
	const zoom = point?.[3] ? `!6i${Math.round(Number(point[3]))}` : '';
	const text = encodeURIComponent(query).replace(
		/[!'()*~]/g,
		(character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`
	);
	return `${embed}origin=mfe&pb=!1m${zoom ? 3 : 2}!2m1!1s${text}${zoom}`;
};

/** A Twitch channel, video or clip. */
const twitch = (url: URL, host: string, path: string[]): string | null => {
	const player = 'https://player.twitch.tv/?';
	const clip = (slug: string | null | undefined) =>
		slug ? `https://clips.twitch.tv/embed?clip=${slug}` : null;
	if (host === 'player.twitch.tv') {
		const channel = url.searchParams.get('channel');
		const video = url.searchParams.get('video')?.replace(/^v/, '');
		return channel
			? `${player}channel=${channel.toLowerCase()}`
			: video
				? `${player}video=v${video}`
				: null;
	}
	if (host === 'clips.twitch.tv') {
		return clip(
			path[0] === 'embed' ? url.searchParams.get('clip') : path[0]
		);
	}
	if (path[0] === 'videos' && path[1]) return `${player}video=v${path[1]}`;
	if (path[1] === 'clip') return clip(path[2]);
	return path.length === 1 && path[0]
		? `${player}channel=${path[0].toLowerCase()}`
		: null;
};

const HOSTS: Record<
	string,
	(url: URL, host: string, path: string[]) => string | null
> = {
	'youtube.com': youtube,
	'm.youtube.com': youtube,
	'youtu.be': youtube,
	'youtube-nocookie.com': youtube,
	'vimeo.com': vimeo,
	'player.vimeo.com': vimeo,
	'loom.com': (_url, _host, path) =>
		path[0] === 'share' || path[0] === 'embed'
			? `https://www.loom.com/embed/${path[1] ?? ''}`
			: null,
	'open.spotify.com': (_url, _host, path) => {
		// A localised address puts `intl-de` first.
		const parts = path[0]?.startsWith('intl-') ? path.slice(1) : path;
		const [kind, id] = parts[0] === 'embed' ? parts.slice(1) : parts;
		return kind && id
			? `https://open.spotify.com/embed/${kind}/${id}`
			: null;
	},
	'codepen.io': (_url, _host, path) => codepen(path),
	'stackblitz.com': stackblitz,
	'codesandbox.io': codesandbox,
	'jsfiddle.net': jsfiddle,
	'figma.com': figma,
	'embed.figma.com': figma,
	'github.com': github,
	'docs.google.com': google,
	'miro.com': (_url, _host, path) => {
		const id = decodeURIComponent(path[2] ?? '');
		return path[0] === 'app' &&
			(path[1] === 'board' || path[1] === 'live-embed') &&
			id
			? `https://miro.com/app/live-embed/${id}/`
			: null;
	},
	'soundcloud.com': soundcloud,
	'm.soundcloud.com': soundcloud,
	'w.soundcloud.com': soundcloud,
	'google.com': googleMaps,
	'maps.google.com': googleMaps,
	'twitch.tv': twitch,
	'm.twitch.tv': twitch,
	'player.twitch.tv': twitch,
	'clips.twitch.tv': twitch,
	'drawsql.app': (_url, _host, path) =>
		path[0] === 'teams' && path[1] && path[2] === 'diagrams' && path[3]
			? `https://drawsql.app/teams/${path[1]}/diagrams/${path[3]}/embed`
			: null
};

/**
 * The player address for a page someone pasted or typed: a YouTube watch
 * page, a Vimeo video, a Loom share, a Spotify track, album, playlist,
 * episode or show, a CodePen pen, a StackBlitz project, a CodeSandbox
 * sandbox, a JSFiddle fiddle, a Figma design, board or prototype, a Google
 * Doc, Sheet or Slides deck, a Miro board, a SoundCloud track or playlist,
 * a Google Maps place, a Twitch channel, video or clip, a DrawSQL diagram,
 * or a public GitHub repository or file, which opens in StackBlitz. A
 * player address already on the list comes back as it is. Anything else is
 * `null`, and is not embedded.
 */
export const toEmbedSrc = (input: string): string | null => {
	const trimmed = input.trim();
	const own = sanitizeEmbedSrc(trimmed);
	if (own) return own;
	let url: URL;
	try {
		url = new URL(trimmed);
	} catch {
		return null;
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
	const host = url.hostname.replace(/^www\./, '');
	const path = url.pathname.split('/').filter(Boolean);
	const src = HOSTS[host]?.(url, host, path) ?? null;
	return src ? sanitizeEmbedSrc(src) : null;
};
