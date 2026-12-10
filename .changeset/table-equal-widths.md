---
'@blockleaf/editor': minor
---

"Equal column widths" in a table's column menu takes every stored width away, so the columns share the table's width again. Adds the `equalColumnWidths` command. A column whose width is removed, by this or by undoing a resize, is now drawn at its new width straight away. This holds for every table, wherever the caret is.
