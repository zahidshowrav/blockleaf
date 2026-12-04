---
'@blockleaf/editor': minor
---

Right-to-left text: each block now reads in the direction of its own first letter, so Arabic or Hebrew mixed with English needs nothing from the host. A new `dir` prop turns the whole editor, and `textDirection`, `syncBlockDirection` and `BlockDirection` are exported. Nothing new is stored.
