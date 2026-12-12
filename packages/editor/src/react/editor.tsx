import { EditorContent, EditorContext } from '@tiptap/react';
import { useEffect, useLayoutEffect, useMemo, type ReactNode } from 'react';

import {
	useBlockleafEditor,
	type UseBlockleafEditorOptions
} from './use-blockleaf-editor.js';
import {
	EDITOR_CLASS_NAME,
	syncBlockDirection,
	type TextDirection
} from '../core/index.js';

// `useLayoutEffect` warns when rendered on a server, where nothing is drawn.
const useBeforePaint =
	typeof window === 'undefined' ? useEffect : useLayoutEffect;

export type BlockleafEditorProps = UseBlockleafEditorOptions & {
	className?: string;
	/**
	 * The document's direction: `'rtl'` for a right-to-left language such
	 * as Arabic or Hebrew. Left out, the editor takes the page's direction.
	 * Each block still follows its own first letter, so a line in another
	 * script reads the right way without this.
	 */
	dir?: TextDirection;
	/**
	 * `'light'` or `'dark'` keeps the editor and its menus in that theme,
	 * whatever the operating system's. Left out, they follow the system.
	 */
	theme?: 'light' | 'dark';
	/** Rendered before the editor is ready, so layout does not jump. */
	fallback?: ReactNode;
	/**
	 * Rendered after the document, inside the editor's box. Tiptap's
	 * `useCurrentEditor()` reaches the editor from here, so a word count or
	 * an outline needs no prop.
	 */
	children?: ReactNode;
};

export const BlockleafEditor = ({
	className,
	dir,
	theme,
	fallback = null,
	children,
	...options
}: BlockleafEditorProps) => {
	const editor = useBlockleafEditor(options);
	const context = useMemo(() => ({ editor }), [editor]);

	// Before the first paint, and whenever `dir` changes: each block's own
	// direction is compared with the editor's.
	useBeforePaint(() => {
		if (editor && !editor.isDestroyed) syncBlockDirection(editor.view);
	}, [editor, dir]);

	if (!editor) return <>{fallback}</>;

	return (
		<div
			dir={dir}
			data-theme={theme}
			className={
				className
					? `${EDITOR_CLASS_NAME} ${className}`
					: EDITOR_CLASS_NAME
			}
		>
			<EditorContent editor={editor} />
			<EditorContext.Provider value={context}>
				{children}
			</EditorContext.Provider>
		</div>
	);
};
