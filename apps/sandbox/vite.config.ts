import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

import { linkPreviewServer } from './link-preview-server.js';

export default defineConfig({
	plugins: [react(), linkPreviewServer()],
	resolve: {
		alias: [
			{
				// The stylesheet from source, not `dist/`: an edit shows at
				// once, and a build that wipes `dist/` cannot leave the dev
				// server holding an old copy.
				find: /^@blockleaf\/editor\/styles\.css$/,
				replacement: fileURLToPath(
					new URL(
						'../../packages/editor/src/styles/blockleaf.css',
						import.meta.url
					)
				)
			}
		]
	},
	server: { port: 5180 }
});
