import { useMemo } from 'react';

import { BlockleafEditor, TextCount } from '@blockleaf/editor';
import type {
	BlockleafDocument,
	BlockleafLabels,
	UploadFailure
} from '@blockleaf/editor';
import { createMathComponents } from '@blockleaf/math/react';
import { RenderDocument } from '@blockleaf/renderer/react';

import { buildExtensions } from './extensions.js';
import { params } from './params.js';
import type { Theme } from './theme.js';
import { sandboxUpload } from './upload-adapter.js';

/**
 * A deliberately partial translation, reached with `?fr`.
 *
 * Partial because that is the claim worth exercising: anything left out keeps
 * its English default. Defined at module scope because `labels` is in the
 * extension memo's dependencies, so an inline object would rebuild the chrome
 * on every render.
 */
const FRENCH: BlockleafLabels = {
	blockTypes: { 'heading-1': 'Titre 1' },
	slashMenu: { menu: 'Commandes', groups: { headings: 'Titres' } },
	blockMenu: { menu: 'Actions du bloc', handle: 'Actions du bloc' },
	link: { address: 'Adresse du lien' },
	upload: { cancel: 'Annuler' }
};

const labels = params.has('fr') ? FRENCH : undefined;

type EditorPaneProps = {
	/** Read once, when the editor mounts. */
	doc: BlockleafDocument;
	/** The "All features" switch. A change remounts the editor. */
	all: boolean;
	/** The "Right to left" switch. */
	dir?: 'rtl';
	/** The "Dark mode" switch. A change does not remount the editor. */
	theme: Theme;
	onChange: (doc: BlockleafDocument) => void;
	/** On every keystroke, with the document as it stands. */
	onTyping?: (doc: BlockleafDocument) => void;
	onUploadError?: (message: string) => void;
};

export const EditorPane = ({
	doc,
	all,
	dir,
	theme,
	onChange,
	onTyping,
	onUploadError
}: EditorPaneProps) => {
	const extensions = useMemo(() => buildExtensions(all), [all]);

	return (
		<BlockleafEditor
			defaultValue={doc}
			dir={dir}
			theme={theme}
			labels={labels}
			extensions={extensions}
			autofocus
			upload={sandboxUpload}
			onUploadError={(failure: UploadFailure) =>
				onUploadError?.(failure.message)
			}
			onChangeImmediate={
				params.get('immediate') === '0' ? undefined : onTyping
			}
			onChange={onChange}
		>
			{/* The word count footer. */}
			<TextCount />
		</BlockleafEditor>
	);
};

// Once, outside the component, as the math docs ask.
const components = createMathComponents({
	output: params.get('math') === 'html' ? 'html' : 'mathml'
});

/**
 * The stored document through `@blockleaf/renderer`, inside the two wrappers
 * the stylesheet expects, so it can be held up against the editor.
 */
export const RendererPane = ({
	doc,
	dir,
	theme
}: {
	doc: BlockleafDocument;
	dir?: 'rtl';
	theme: Theme;
}) => (
	<article
		className="blockleaf-editor sandbox__rendered"
		dir={dir}
		data-theme={theme}
	>
		<div className="blockleaf-editor__content">
			<RenderDocument
				doc={doc}
				components={components}
				dir={dir}
			/>
		</div>
	</article>
);
