import type { Editor } from '@tiptap/core';

import type { TableEdges } from './edges.js';
import type { ResolvedLabels } from '../../core/labels.js';

type Edge = 'row' | 'column' | 'both';

export type TableEdgeStripsProps = {
	editor: Editor;
	edges: TableEdges;
	labels: ResolvedLabels;
};

const PlusIcon = () => (
	<svg
		viewBox="0 0 24 24"
		width="12"
		height="12"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		aria-hidden="true"
	>
		<path d="M12 5v14M5 12h14" />
	</svg>
);

/**
 * A strip along the table's bottom adds a row, one down its end side adds
 * a column, and the corner where they meet adds both. One tap, no menu.
 */
export const TableEdgeStrips = ({
	editor,
	edges,
	labels
}: TableEdgeStripsProps) => {
	const end = edges.rtl ? edges.left : edges.left + edges.width;
	const bottom = edges.top + edges.height;

	const add = (edge: Edge) => {
		const chain = editor.chain();
		if (edge !== 'row') chain.addColumnAtEnd(edges.pos);
		if (edge !== 'column') chain.addRowAtEnd(edges.pos);
		chain.run();
	};

	const strip = (edge: Edge, label: string, style: React.CSSProperties) => (
		<button
			type="button"
			className="blockleaf-table-edge"
			data-edge={edge}
			data-rtl={edges.rtl ? '' : undefined}
			data-hovered={edges.hovered ? '' : undefined}
			aria-label={label}
			title={label}
			tabIndex={-1}
			style={style}
			// Keeps the caret, and the focus, where they were.
			onMouseDown={(event) => event.preventDefault()}
			onClick={() => add(edge)}
		>
			<PlusIcon />
		</button>
	);

	return (
		<>
			{strip('column', labels.table.addColumn, {
				left: `${end}px`,
				top: `${edges.top}px`,
				height: `${edges.height}px`
			})}
			{strip('row', labels.table.addRow, {
				left: `${edges.left}px`,
				top: `${bottom}px`,
				width: `${edges.width}px`
			})}
			{strip('both', labels.table.addRowAndColumn, {
				left: `${end}px`,
				top: `${bottom}px`
			})}
		</>
	);
};
