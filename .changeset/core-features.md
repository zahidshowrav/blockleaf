---
'@blockleaf/editor': minor
---

Text styles, the table of contents, emoji, media, embeds and columns are now in the editor by default: the `standard` preset has their blocks and marks, and `BlockleafEditor` adds the media toolbar, the caption toolbar and the emoji picker, each with a prop to turn it off (`mediaMenu`, `captionMenu`, `emoji`). Their exports are on `@blockleaf/editor` too; the old subpaths still work. The stored schema does not change.
