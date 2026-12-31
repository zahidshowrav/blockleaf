import { MenuExtension } from './extension.js';
import { createTextPanels } from './text-panels.js';
import type { BubbleMenuOptions } from './types.js';

/** The text toolbar: the shared menu, with the font and colour panels. */
export const BubbleMenuExtension = /* @__PURE__ */ MenuExtension.extend({
	addOptions() {
		return { ...this.parent?.(), textPanels: createTextPanels };
	}
});

export const createBubbleMenuExtension = (options: BubbleMenuOptions = {}) =>
	BubbleMenuExtension.configure(options);
