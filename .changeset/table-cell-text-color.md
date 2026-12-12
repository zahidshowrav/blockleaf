---
'@blockleaf/editor': minor
---

Table cells can have a text colour: the cell colour menu now has a Background and a Text color section, stored as `textColor` on `tableCell` and `tableHeader` (schema version 2) and set with `setCellTextColor`. The row and column menus open their colour and alignment submenus beside the menu, which stays open, and a table's block menu offers the same two entries for the whole table. Every cell command takes an optional table position; block actions take a `panel`, and panels take `autoFocus` and `refocus`.
