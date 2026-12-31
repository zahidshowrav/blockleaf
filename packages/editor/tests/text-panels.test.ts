import { describe, expect, it } from 'vitest';

import { createBubbleMenuExtension } from '../src/ui/bubble-menu/index.js';
import { createTextPanels } from '../src/ui/bubble-menu/text-panels.js';
import { createCaptionMenu } from '../src/ui/caption/index.js';
import { createImageMenuExtension } from '../src/ui/image/index.js';
import { createMediaMenu } from '../src/ui/media/index.js';
import { createCellMenuExtension } from '../src/ui/table-controls/index.js';

/** The menus a wrapper extension builds in `addExtensions`. */
const inner = (extension: ReturnType<typeof createMediaMenu>) =>
	(
		extension.config.addExtensions as unknown as (this: {
			options: unknown;
		}) => { options: { textPanels?: unknown } }[]
	).call({ options: extension.options });

describe('the font and colour panels', () => {
	it('are in the toolbars that format text', () => {
		expect(createBubbleMenuExtension().options.textPanels).toBe(
			createTextPanels
		);
		expect(createCellMenuExtension().options.textPanels).toBe(
			createTextPanels
		);
	});

	it('are not in the image, media and caption toolbars', () => {
		expect(createImageMenuExtension().options.textPanels).toBeUndefined();
		expect(inner(createMediaMenu())[0]?.options.textPanels).toBeUndefined();
		expect(
			inner(createCaptionMenu() as never)[0]?.options.textPanels
		).toBeUndefined();
	});
});
