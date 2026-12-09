---
'@blockleaf/editor': minor
'@blockleaf/renderer': patch
---

Tables in the `standard` preset now resize their columns by mouse, touch or `Alt`+`Shift`+`←`/`→`, and gain the `setColumnWidth` command. As in a spreadsheet, only the resized column changes and the table grows or shrinks. Widths go in the existing `colwidth` field, so the schema does not change. The renderer now reads a stored `0` as no width, and makes a table whose columns all have a width exactly that wide, as the editor does.
