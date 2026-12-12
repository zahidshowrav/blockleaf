---
'@blockleaf/editor': minor
'@blockleaf/renderer': minor
---

Table cells take a background colour, stored as a token in `backgroundColor` on `tableCell` and `tableHeader` (schema version 2). The cell menu has a Cell color palette, and `setCellBackground` sets it from code. `Alt+F10` moves focus into the toolbar; in a table it selects the caret's cell and opens the cell menu. The renderer draws the colour.
