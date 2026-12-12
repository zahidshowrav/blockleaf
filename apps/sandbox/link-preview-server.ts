import { lookup } from 'node:dns/promises';
import { type IncomingMessage, type ServerResponse } from 'node:http';
import { BlockList, isIP } from 'node:net';
import { type Plugin } from 'vite';

/**
 * A dev-server endpoint that fetches a page and reads its title,
 * description, picture and site name, as a host's server would for the
 * link preview card. It runs in Node, never in the browser bundle.
 *
 * It fetches addresses people type, so it only goes to public `https:`
 * hosts: every hop is resolved and checked before it is fetched.
 */

type Preview = {
	title: string | null;
	description: string | null;
	image: string | null;
	siteName: string | null;
};

const ROUTE = '/api/link-preview';
const TIMEOUT_MS = 5000;
const MAX_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;
const USER_AGENT =
	'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

// Addresses a fetch must never reach: this machine, private networks,
// link-local (cloud metadata lives there), multicast and reserved space.
// Two lists: Node checks an IPv4 address against IPv6 rules as its
// IPv4-mapped form, so `::ffff:0:0/96` would block every IPv4 address.
const blockedV4 = new BlockList();
const blockedV6 = new BlockList();
for (const [network, prefix] of [
	['0.0.0.0', 8],
	['10.0.0.0', 8],
	['100.64.0.0', 10],
	['127.0.0.0', 8],
	['169.254.0.0', 16],
	['172.16.0.0', 12],
	['192.0.0.0', 24],
	['192.168.0.0', 16],
	['198.18.0.0', 15],
	['224.0.0.0', 4],
	['240.0.0.0', 4]
] as const) {
	blockedV4.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [
	['::', 128],
	['::1', 128],
	['::ffff:0:0', 96],
	['64:ff9b::', 96],
	['2002::', 16],
	['fc00::', 7],
	['fe80::', 10],
	['ff00::', 8]
] as const) {
	blockedV6.addSubnet(network, prefix, 'ipv6');
}

const isBlocked = (address: string): boolean => {
	const family = isIP(address);
	if (family === 4) return blockedV4.check(address, 'ipv4');
	if (family === 6) return blockedV6.check(address, 'ipv6');
	return true;
};

/** Throws unless the address is `https:` on the usual port, to public hosts only. */
const assertSafe = async (url: URL): Promise<void> => {
	if (url.protocol !== 'https:') throw new Error('https only');
	if (url.username || url.password) throw new Error('no credentials');
	if (url.port && url.port !== '443') throw new Error('port 443 only');
	const host = url.hostname.replace(/^\[|\]$/g, '');
	const addresses = await lookup(host, { all: true, verbatim: true });
	if (
		addresses.length === 0 ||
		addresses.some(({ address }) => isBlocked(address))
	) {
		throw new Error('address not allowed');
	}
};

/** Fetches, following at most a few redirects and checking each hop. */
const fetchPage = async (start: URL, signal: AbortSignal) => {
	let url = start;
	for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
		await assertSafe(url);
		const response = await fetch(url, {
			redirect: 'manual',
			signal,
			headers: {
				'User-Agent': USER_AGENT,
				Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
				'Accept-Language': 'en'
			}
		});
		const location = response.headers.get('location');
		if (response.status >= 300 && response.status < 400 && location) {
			await response.body?.cancel();
			url = new URL(location, url);
			continue;
		}
		return { response, url };
	}
	throw new Error('too many redirects');
};

/** Reads at most `MAX_BYTES` of the body, then stops. */
const readCapped = async (response: Response): Promise<Uint8Array> => {
	const reader = response.body?.getReader();
	if (!reader) return new Uint8Array();
	const chunks: Uint8Array[] = [];
	let size = 0;
	while (size < MAX_BYTES) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value);
		size += value.byteLength;
	}
	await reader.cancel().catch(() => undefined);
	const bytes = new Uint8Array(Math.min(size, MAX_BYTES));
	let offset = 0;
	for (const chunk of chunks) {
		const part = chunk.subarray(0, bytes.length - offset);
		bytes.set(part, offset);
		offset += part.length;
		if (offset >= bytes.length) break;
	}
	return bytes;
};

const decodeBody = (bytes: Uint8Array, contentType: string): string => {
	const charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
	try {
		return new TextDecoder(charset ?? 'utf-8').decode(bytes);
	} catch {
		return new TextDecoder('utf-8').decode(bytes);
	}
};

const NAMED: Record<string, string> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' '
};

const decodeEntities = (text: string): string =>
	text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, entity: string) => {
		if (entity[0] === '#') {
			const code =
				entity[1] === 'x' || entity[1] === 'X'
					? parseInt(entity.slice(2), 16)
					: parseInt(entity.slice(1), 10);
			return code > 0 && code <= 0x10ffff
				? String.fromCodePoint(code)
				: whole;
		}
		return NAMED[entity.toLowerCase()] ?? whole;
	});

const tidy = (value: string | undefined, max: number): string | null => {
	if (!value) return null;
	const text = decodeEntities(value).replace(/\s+/g, ' ').trim();
	return text ? text.slice(0, max) : null;
};

/** Each `<meta>` tag's `property` or `name`, lowercased, to its `content`. */
const readMeta = (html: string): Map<string, string> => {
	const meta = new Map<string, string>();
	for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
		const attributes = new Map<string, string>();
		for (const match of tag.matchAll(
			/([^\s=/<>"']+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g
		)) {
			attributes.set(
				(match[1] ?? '').toLowerCase(),
				match[2] ?? match[3] ?? match[4] ?? ''
			);
		}
		const key = (
			attributes.get('property') ?? attributes.get('name')
		)?.toLowerCase();
		const content = attributes.get('content');
		if (key && content !== undefined && !meta.has(key)) {
			meta.set(key, content);
		}
	}
	return meta;
};

const toHttpsUrl = (value: string | null, base: URL): string | null => {
	if (!value) return null;
	try {
		const url = new URL(value, base);
		return url.protocol === 'https:' ? url.href : null;
	} catch {
		return null;
	}
};

export const parsePreview = (html: string, base: URL): Preview => {
	const meta = readMeta(html);
	const first = (...keys: string[]) =>
		keys.map((key) => meta.get(key)).find((value) => value?.trim());
	const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
	return {
		title: tidy(first('og:title', 'twitter:title') ?? title, 300),
		description: tidy(
			first('og:description', 'twitter:description', 'description'),
			1000
		),
		image: toHttpsUrl(
			tidy(
				first(
					'og:image:secure_url',
					'og:image',
					'og:image:url',
					'twitter:image',
					'twitter:image:src'
				),
				2048
			),
			base
		),
		siteName: tidy(first('og:site_name'), 200)
	};
};

const send = (res: ServerResponse, status: number, body: Preview | null) => {
	res.statusCode = status;
	res.setHeader('Content-Type', 'application/json; charset=utf-8');
	res.setHeader('Cache-Control', 'no-store');
	res.end(JSON.stringify(body));
};

const handle = async (req: IncomingMessage, res: ServerResponse) => {
	if (req.method !== 'GET') return send(res, 405, null);
	const target = new URL(req.url ?? '/', 'http://localhost').searchParams.get(
		'url'
	);
	let url: URL;
	try {
		url = new URL(target ?? '');
		await assertSafe(url);
	} catch {
		return send(res, 400, null);
	}
	try {
		const { response, url: finalUrl } = await fetchPage(
			url,
			AbortSignal.timeout(TIMEOUT_MS)
		);
		const contentType = response.headers.get('content-type') ?? '';
		if (!response.ok || !/text\/html/i.test(contentType)) {
			await response.body?.cancel();
			return send(res, 502, null);
		}
		const html = decodeBody(await readCapped(response), contentType);
		return send(res, 200, parsePreview(html, finalUrl));
	} catch {
		return send(res, 502, null);
	}
};

/** Serves `GET /api/link-preview?url=…` from the dev and preview servers. */
export const linkPreviewServer = (): Plugin => ({
	name: 'sandbox-link-preview',
	configureServer(server) {
		server.middlewares.use(ROUTE, (req, res) => void handle(req, res));
	},
	configurePreviewServer(server) {
		server.middlewares.use(ROUTE, (req, res) => void handle(req, res));
	}
});
