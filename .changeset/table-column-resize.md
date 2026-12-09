---
'@blockleaf/editor': minor
'@blockleaf/renderer': patch
---

Add `@blockleaf/editor/table`: `withTableResize()` resizes a table column by mouse, touch or `Alt`+`Shift`+`←`/`→`, and adds the `setColumnWidth` command. As in a spreadsheet, only the resized column changes and the table grows or shrinks. Widths go in the existing `colwidth` field, so the schema does not change. The renderer now reads a stored `0` as no width, and makes a table whose columns all have a width exactly that wide, as the editor does.
