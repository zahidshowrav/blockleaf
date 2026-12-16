# @blockleaf/editor

## 0.11.0

### Minor Changes

- bcea22e: Background colour for text: the `highlight` mark's `color` now takes a colour token. Stored hex, `rgb()` and `hsl()` values still render; any other value is no longer written into `style`.
- 520c078: Block background colour: a paragraph, heading, quote, list or toggle takes a colour token in `backgroundColor`, from the block menu's new Background group or `setBlockBackground`. In every preset; new in schema version 2.
- b2c721f: The caption button is now two: **Add caption** and **Remove caption**, one shown at a time, in the image, media and table menus. The labels `actions['toggle-caption']` become `actions['add-caption']` and `actions['remove-caption']` in `image`, `media` and `table`, and `createToggleCaptionAction` becomes `createCaptionToggleActions`.
- 6167d57: A caption toolbar, from `@blockleaf/editor/media`, with caption alignment and Remove caption. New: `createToggleCaptionAction(title)` and `labels.caption`.
- c0f5fd2: The cell menu's Cell color and Align open as dropdowns below the menu, which stays on screen; a bubble menu panel opens this way with `dropdown: true`. A double-click on an empty table cell no longer takes focus out of the editor, and a table's keyboard focus ring now hugs the table.
- 7c71c1b: The cell menu no longer offers "Delete table"; a table is deleted from its block menu. The `delete-table` label is removed from `table.actions`.
- 1556218: Columns: `/columns` now asks how many to insert, two to six, in place of the two- and three-column items. A hovered column can add a column before or after it, or delete it, with the new `insertColumnBefore` and `insertColumnAfter` commands, and the editor shows a faint line between columns.
- 0a54393: Columns: a hovered column's bar can now move the column before or after its neighbour, with the new `moveColumnBefore` and `moveColumnAfter` commands. The labels are `labels.columns.moveBefore` and `labels.columns.moveAfter`.
- 42d47f3: Add `@blockleaf/editor/layout`: `withLayout()` adds `columns` and `column` blocks, two to six side by side, with resizable widths stored as a share of the row. New in schema version 2; `./validate` checks them.
- f2b96b6: Text styles, the table of contents, emoji, media, embeds and columns are now in the editor by default: the `standard` preset has their blocks and marks, and `BlockleafEditor` adds the media toolbar, the caption toolbar and the emoji picker, each with a prop to turn it off (`mediaMenu`, `captionMenu`, `emoji`). Their exports are on `@blockleaf/editor` too; the old subpaths still work. The stored schema does not change.
- 8479f86: The schema and `./validate` know `mathInline` and `mathBlock`, new in schema version 2, and the slash menu has a Math item that shows when `@blockleaf/math` is loaded. Strings are under `labels.math`.
- 2e43733: `BlockleafEditor` takes `theme: 'light' | 'dark'`, which keeps the editor and every menu it opens in that theme whatever the system's. The bubble toolbars and the slash, mention and emoji menus now follow the editor's theme, which they did not before.
- 63c1fa8: Embeds other than video players can now be made taller or shorter: a handle on the bottom edge, `Alt`+`Shift`+`↑`/`↓`, or `setMediaHeight`. They store an optional `height` attribute.
- e34b442: Embeds now take Google Docs, Sheets, Slides and Maps, Miro, SoundCloud, Twitch and DrawSQL links, and public GitHub repositories and files, which open in StackBlitz. New options: `hosts` on `withEmbeds` and `embedHosts` on the renderer, for the sites a Twitch player may play on.
- 9cf95d6: Embeds: StackBlitz projects, CodeSandbox sandboxes, JSFiddle fiddles and Figma designs, boards and prototypes can now be embedded. New frame labels: `embeds.frame.stackblitz`, `codesandbox`, `jsfiddle` and `figma`.
- 2e43733: The embed's slash menu item and its **Replace embed** button now have the same Upload and Embed tabs as the media blocks; an uploaded picture, video or audio file takes the embed's place. New label: `mediaPicker.uploadButton.embed`.
- 0ad1a1d: Embeds, from the new `@blockleaf/editor/embeds` subpath: YouTube, Vimeo, Loom, Spotify and CodePen in a frame, by pasting a link or with `/embed`. Only player addresses from that list are stored; new in schema version 2.
- 3ea0131: Emoji: `withEmoji` adds an `/emoji` slash menu item that opens a searchable grid of every emoji in Unicode's groups, also exported as `EmojiPicker` from `@blockleaf/editor/emoji`. New labels: `blockTypes.emoji`, `slashMenu.descriptions.emoji`, and `emoji.search`, `emoji.searchPlaceholder`, `emoji.results` and `emoji.groups`.
- f4b8327: Emoji, from the new `@blockleaf/editor/emoji` subpath: type `:` to pick one. Emoji are inserted as plain text, so nothing new is stored.
- 1d745fb: A file block is now a card with a download button at its end, beside the file size. A click on the card no longer downloads the file. New label: `media.download`.
- b810f8e: Font family, from `@blockleaf/editor/text-style`: a new `fontFamily` mark with `setFontFamily` / `unsetFontFamily`. New in schema version 2.
- 8ac43bd: Font size, from `@blockleaf/editor/text-style`: a new `fontSize` mark with `setFontSize` / `unsetFontSize`. New in schema version 2.
- 0f5095c: Images can take a caption, with `toggleCaption()` and `setCaptionAlign()`. Stored as a `figure`, like a captioned table; new in schema version 2.
- 2e43733: A link preview card resizes and aligns like a file, with `width` and `align` in schema version 2, and has a **Change link** button. New: the `setLinkPreviewUrl(url)` command and the labels `embeds.previewChange` and `embeds.previewTab`.
- f413487: Link preview cards, from `@blockleaf/editor/embeds`: `/preview` turns an `https:` link into a card with its title, description, site name and picture, which your `fetchLinkPreview` supplies. New in schema version 2.
- 5a05f62: Video, audio and file blocks, from `@blockleaf/editor/media`. Uploads go to the block for the file's type, and the default `uploadAccept` grows to match. Sources must be `https:` or relative; new in schema version 2.
- 1d745fb: Audio and file blocks can now be resized, aligned and set to full width, like video. They store optional `width` and `align` attributes.
- 06ae5a0: The slash menu's Image, Video, Audio and File items open a popup with an Upload tab and an Embed tab, which shows a file from an `https://` link. Without an upload adapter the items show with only the Embed tab. `/embed` turns a link to an image, video, audio clip or file into that block. New: `insertMediaLink`, `mediaKindOf`, `fileNameOf` and `MEDIA_KINDS` from `@blockleaf/editor/media`, and the `mediaPicker` labels.
- c0dbf13: The image and media toolbars have a Replace button that opens the same Upload and Embed tabs, keeping the block's size, alignment and caption. Files and audio clips have a Rename button. `openUploadPicker` and `uploadFiles` take `{ replace: true }`.
- a173335: Resize images and videos, and set them to full width, from `@blockleaf/editor/media`. New commands `setMediaWidth(width)` and `toggleMediaFullWidth()`; new in schema version 2.
- 10a117b: Mentions, from the new `@blockleaf/editor/mentions` subpath: `withMentions(extensions, { items })` inserts a `mention` node on `@`. `SCHEMA_VERSION` is now `2`: stored documents do not change, but an older editor opens a version 2 document read-only. Upgrade `@blockleaf/renderer` before the editor.
- ca715f2: Right-to-left text: each block now reads in the direction of its own first letter, so Arabic or Hebrew mixed with English needs nothing from the host. A new `dir` prop turns the whole editor, and `textDirection`, `syncBlockDirection` and `BlockDirection` are exported. Nothing new is stored.
- 897531e: Subscript and superscript, from the new `@blockleaf/editor/text-style` subpath, through `withTextStyle(extensions)`. New in schema version 2.
- 8c7bff2: A table's block menu offers "Equal column widths" once any column has a width of its own.
- 257fd53: A table's block menu no longer offers "Turn into", and now holds Add caption and Remove caption. The row and column menus drop the caption and Delete table entries; delete a table from its block menu. The `add-caption` and `remove-caption` labels moved from `table.actions` to `blockMenu.actions`.
- a469ef7: Table cells can be aligned. The cell menu's Align panel sets the text left, center or right (`setCellTextAlign`, written as each paragraph's `textAlign`) and the content top, middle or bottom (`setCellVerticalAlign`, stored as `verticalAlign` on the cell, schema version 2). The renderer draws both.
- e880022: Table cells take a background colour, stored as a token in `backgroundColor` on `tableCell` and `tableHeader` (schema version 2). The cell menu has a Cell color palette, and `setCellBackground` sets it from code. `Alt+F10` moves focus into the toolbar; in a table it selects the caret's cell and opens the cell menu. The renderer draws the colour.
- 4c61680: Table cells can have a text colour: the cell colour menu now has a Background and a Text color section, stored as `textColor` on `tableCell` and `tableHeader` (schema version 2) and set with `setCellTextColor`. The row and column menus open their colour and alignment submenus beside the menu, which stays open, and a table's block menu offers the same two entries for the whole table. Every cell command takes an optional table position; block actions take a `panel`, and panels take `autoFocus` and `refocus`.
- 94b0ebf: Tables in the `standard` preset now resize their columns by mouse, touch or `Alt`+`Shift`+`←`/`→`, and gain the `setColumnWidth` command. As in a spreadsheet, only the resized column changes and the table grows or shrinks. Widths go in the existing `colwidth` field, so the schema does not change. The renderer now reads a stored `0` as no width, and makes a table whose columns all have a width exactly that wide, as the editor does.
- 82d0e85: Add a row or column from a table's edge: strips along the bottom and end side add one in a click, and the corner adds both. Adds the `addRowAtEnd` and `addColumnAtEnd` commands and the `addRow`, `addColumn` and `addRowAndColumn` table labels. The schema does not change.
- 228b636: "Equal column widths" in a table's column menu takes every stored width away, so the columns share the table's width again. Adds the `equalColumnWidths` command. A column whose width is removed, by this or by undoing a resize, is now drawn at its new width straight away. This holds for every table, wherever the caret is.
- 8f88972: A table's row and column menus now start with **Cell color** and **Align**, which colour or align the whole row or column from the menu itself. The cell menu now offers bold, italic, underline and strikethrough. `createCellActions` takes the bubble menu labels as a second argument, and the bubble menu takes an `offset`.
- 14db800: "Header row" and "Header column" in the table menus now show a check mark while on, and are announced as checkbox items. A table action takes an optional `isActive`. The header labels drop the word "Toggle".
- 860391b: Move a table row or column by dragging its handle, or from the row and column menus by keyboard. Adds the `moveRowTo` and `moveColumnTo` commands, the `TableCommands` extension and `tableCaret()`. The schema does not change.
- 9dd7ece: Table of contents block, from the new `@blockleaf/editor/toc` subpath, plus `useTableOfContents`, `getTableOfContents` and `goToHeading`. New in schema version 2.
- b496bc1: A table is now as wide as its columns, each one without a stored width at `--bl-table-column-width` (160px), and scrolls once it is wider than the page. Tables saved before this release draw narrower than they did. **Full width** in the table's block menu, or `setTableWidth('full')`, stores `width: "full"` on the table to fill the page; the renderer draws both.
- acbe2a0: Text alignment for paragraphs and headings, with `setTextAlign` / `unsetTextAlign` from `withTextStyle`. New in schema version 2; `onChange` now leaves out attributes whose value is `undefined`.
- 9cc3941: Text colour, from `@blockleaf/editor/text-style`: a new `textColor` mark with `setTextColor` / `unsetTextColor`. New in schema version 2.
- 280a25f: Word and character count, from `@blockleaf/editor/toc`: `<TextCount />`, `useTextCount()` and `countText(doc)`. Nothing is stored; `BlockleafEditor`'s children can now use Tiptap's `useCurrentEditor()`.

### Patch Changes

- d5b86a2: Embeds: CodePen links to a team's pen, a full-page or details view, and CodePen 2.0 editor links now embed. A 2.0 pen shows its code beside the preview.
- d819b69: The drag handle now shows on hover when `--bl-content-padding` gives the content a left gutter wider than 24px.
- 4728541: The `/embed` field is wider and has a line under it listing the sites and files it takes. New label: `embeds.help`; the `embeds.placeholder` and `embeds.unsupported` defaults are shorter.
- 656a89d: A resized embed now keeps its new width after you let go of the handle, instead of going back to the full width of the page.
- f721b50: The block handle now shows beside images, videos, audio clips, files and embeds on hover, as it does beside text blocks.
- 175d600: A new embed starts 640px wide instead of filling the line. A caption under an image, video or embed is now as wide as the block above it, so an aligned caption lines up under it.
- a3a6aed: In the Upload and Embed popup, a YouTube, Vimeo, Loom or Spotify link under Video or Audio now becomes an embed, and under Image or File it gets a message. New label: `mediaPicker.notAFile`.
- dd548dd: Pasting into selected table cells no longer gives the repeated cells the same block ids.
- 09aa85e: A click on an unselected video or audio player now selects its block, as for an embed, so it can be resized and aligned again. Before, the player's controls took the click.
- c112d81: Doc comments in the type files no longer mention internal tracking ids.
- 2ae581a: A table's row and column handles and its add-row and add-column strips now follow the table while a column is dragged wider or narrower.
- 49661a1: A table's row and column menus now close when you click anywhere outside them.
- 6890423: A toolbar panel that shrinks, such as the Replace panel switching to its Upload tab, now stays on the same side of the block instead of jumping above it.
- 7de5728: The block menu offers "Turn into" only on text blocks: a paragraph, heading, list, quote or code block. Media, tables, dividers, callouts, toggles and column layouts no longer show it.

## 0.10.0

### Minor Changes

- 2299442: A print stylesheet, so Save as PDF gives a clean document. Dark theme now applies on screen only.
- c6149b6: A toggle block, from **Toggle** in the slash menu, stored as the existing `details` node. `SCHEMA_VERSION` stays `1`; new exports `Details`, `DETAILS_NODE` and `DetailsLabels`.

## 0.9.0

### Minor Changes

- f3b8165: Pasting a long document is much faster: five thousand blocks now take under two seconds, down from 20. New `PastedBlockIds` extension and `isPasteTransaction` export; stored documents do not change.

## 0.8.0

### Minor Changes

- 80bd590: A table can have a caption, with `toggleTableCaption()`. Stored as new `figure` and `caption` nodes; `SCHEMA_VERSION` stays `1`.

## 0.7.0

### Minor Changes

- f55edd9: New `migrate()` brings a stored document up to the current `SCHEMA_VERSION`. Call it before `setContent()`, server-side validation and rendering; the stored shape does not change.

## 0.6.0

### Minor Changes

- 4344313: A document written by a newer editor now opens read-only too. `incompatibleDocument` accepts `'throw'`, and `IncompatibleDocumentError` is exported.
- b332a3c: A document the editor cannot read now opens read-only instead of empty, so a save cannot overwrite it; `incompatibleDocument: 'discard'` opts out. Tiptap's content check is now on by default, so `setContent` can throw.
- cc7933e: An unknown node or mark now opens as a placeholder and is kept exactly as stored, instead of locking the document. New `UnknownContent`, `wrapUnknownContent` and `unwrapUnknownContent`.
- f46ac4a: The validator now accepts node and mark types it does not define, and returns them unchanged. New `UnrecognisedNode` and `UnrecognisedMark` types; a walker needs a `default` branch.

### Patch Changes

- 729dae6: Autofocus no longer throws on Android, iOS and desktop Safari.

## 0.5.1

### Patch Changes

- 1c8c989: Styles the scrollable table box that `@blockleaf/renderer` outputs (`.blockleaf-table-scroll`).

## 0.5.0

### Minor Changes

- e5df470: A long document with no block ids opens much faster: ten thousand blocks in about two seconds, down from 137. New `withBlockIds` export, and `onChange` no longer serialises the document on every keystroke.

## 0.4.0

### Minor Changes

- 38dc0d1: Tables work better with screen readers and narrow screens: header cells get `scope`, the caret's cell is announced, and a wide table scrolls in its own region. Nothing stored changes; new labels under `table`.

## 0.3.0

### Minor Changes

- 27fffcc: Translate every string the editor shows through a single `labels` prop. The default registries are now functions of a label set, such as `createSlashCommands`.
- 1605175: The block menu now works on touch screens, and touch targets grow to 44px on a coarse pointer.

## 0.2.0

### Minor Changes

- e2a4dd6: An uploaded image always gets alt text: `UploadResult` takes `alt`, and falls back to the file name. An empty string is kept, marking the image decorative.

### Patch Changes

- da5329e: The block menu is now in the tab order, so a keyboard user can scroll it.

## 0.1.2

### Patch Changes

- c9c8638: A task item's text now lines up with its checkbox.

## 0.1.1

### Patch Changes

- 9faaa12: The upload placeholder no longer rebuilds on every progress tick, so a click on Cancel is not lost.

## 0.1.0

### Minor Changes

- c8a31a2: An Image item in the slash menu, shown only when an `upload` adapter is set. `SlashCommand` gains `isAvailable`.

## 0.0.9

### Patch Changes

- cc50bbd: The block menu is no longer clipped by a scrolling container. It now renders on `document.body`, so style `.blockleaf-block-menu` directly.

## 0.0.8

### Patch Changes

- 7dc27ac: The slash menu's arrow keys now move to the row above or below.

## 0.0.7

### Patch Changes

- 7c1bbcb: The drag handle now appears beside its block. `--bl-handle-gap` is removed.

## 0.0.6

### Patch Changes

- dfbc49d: The chrome no longer throws when an extension it offers, such as highlight or tables, is not loaded.
- f254f17: Task list items render inline, and list markers survive a CSS reset.

## 0.0.5

### Patch Changes

- b6f7882: Add the upload adapter interface: hosts implement `UploadAdapter`, and `isUploadResult` checks what it returns.
- 05657cb: Upload files by drop, paste or `openUploadPicker`, checked for type and size first. New options: `upload`, `uploadAccept`, `uploadMaxBytes` and `onUploadError`.
- 5fa4e4c: Uploads show progress and a Cancel button, and a failed upload offers Retry and Dismiss.
- a114e5d: Image block with alt text and alignment; `src` is sanitised in the schema. Renamed CSS classes: `blockleaf-bubble-menu__link-editor`, `__link-input` and `__link-error` are now `__panel`, `__panel-input` and `__panel-error`.
- c004dfe: Syntax-highlighted code block with a language picker, from the opt-in `@blockleaf/editor/code-block` subpath (`withCodeBlock`). Stored documents do not change.

## 0.0.4

### Patch Changes

- d4ee34a: Slash command menu with full keyboard and accessibility support.
- e44eabb: Selection bubble menu with mark toggles and a link editor.
- 7f1cbc8: Drag handle and block menu.
- 5f8e57e: Placeholder text, and no empty paragraph appended after a heading.
- 5efe7d3: Keyboard-complete, axe-clean chrome. New `label` prop names the editing surface, and new shortcuts open the block and table menus.
- 67a6702: Choosing Table in the slash menu opens a grid-size picker. Slash commands can carry a `picker`.
- b40815c: Row and column handles in tables, each with a menu of structure actions.
- d1f6727: A cell bubble menu for merge, split and structure actions on a cell selection.
- 23952c5: Fix `pnpm dev` leaving the sandbox unable to resolve `@blockleaf/editor`.

## 0.0.3

### Patch Changes

- 8e6a8c8: Export `BlockleafNode` and `BlockleafMark` union types for the schema.
- 32d55f2: Add callout, task list, highlight, underline and sanitised link extensions to the minimal and standard presets.
- c15f81e: Add stable block ids through the UniqueID extension.
- 00b273e: Add Markdown input rules for headings, lists, blockquotes, callouts (`:::`), marks and sanitised links.
- 1243e38: Add keyboard shortcuts for every node and mark.
- f42a550: Sanitise pasted HTML and handle pasted Markdown text.
- c8bb06d: Add a schema snapshot test to catch accidental shape changes.
- e19816e: Export the `TableCellContentNode` type for table cells and headers.
- e0d61c8: Add tables to the standard preset.
- 8e6559d: Add the `insertTable` command, the `Mod-Alt-t` shortcut and the `|||` input rule.
- 880c0a9: Test the table row, column and header commands.
- d350b3b: Test the table cell merge and split commands.
- 550813e: Table cell navigation and list indentation keys work together.
- f05eaf2: Normalise pasted tables from HTML, Google Docs, Word and Markdown, flattening nested tables.
- 011304d: Add a table round-trip test and schema snapshot.
- d9d74ec: Document validation from `@blockleaf/editor/validate`, with zod as an optional peer dependency.
- efbd920: Add a Playwright browser test setup.

## 0.0.2

### Patch Changes

- 46f8c2d: Raise the bundle size ceiling from 130 kB to 160 kB. The schema-only budget stays at 2 kB.
