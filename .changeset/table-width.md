---
'@blockleaf/editor': minor
'@blockleaf/renderer': minor
---

A table is now as wide as its columns, each one without a stored width at `--bl-table-column-width` (160px), and scrolls once it is wider than the page. Tables saved before this release draw narrower than they did. **Full width** in the table's block menu, or `setTableWidth('full')`, stores `width: "full"` on the table to fill the page; the renderer draws both.
