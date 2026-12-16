# @blockleaf/renderer

## 0.5.0

### Minor Changes

- 63c1fa8: Embeds other than video players can now be made taller or shorter: a handle on the bottom edge, `Alt`+`Shift`+`↑`/`↓`, or `setMediaHeight`. They store an optional `height` attribute.
- e34b442: Embeds now take Google Docs, Sheets, Slides and Maps, Miro, SoundCloud, Twitch and DrawSQL links, and public GitHub repositories and files, which open in StackBlitz. New options: `hosts` on `withEmbeds` and `embedHosts` on the renderer, for the sites a Twitch player may play on.
- 9cf95d6: Embeds: StackBlitz projects, CodeSandbox sandboxes, JSFiddle fiddles and Figma designs, boards and prototypes can now be embedded. New frame labels: `embeds.frame.stackblitz`, `codesandbox`, `jsfiddle` and `figma`.
- 1d745fb: A file block is now a card with a download button at its end, beside the file size. A click on the card no longer downloads the file. New label: `media.download`.
- 1d745fb: Audio and file blocks can now be resized, aligned and set to full width, like video. They store optional `width` and `align` attributes.
- bcea22e: Renders `highlight` colour tokens from schema version 2, through the new `highlightBackground`. `highlightColor` now ignores a value that is neither a token nor a plain colour.
- 520c078: Renders a block's `backgroundColor` from schema version 2, as the editor does.
- 4c61680: Draws a table cell's `textColor` through `--bl-text-<token>`, in both the React and the HTML output.
- 42d47f3: Render `columns` and `column` blocks in React and HTML, with a stored width as the column's `flex-grow`. Markdown writes each column's blocks in turn. Adds the `columnWidth` helper.
- 0ad1a1d: Renders the `embed` block from schema version 2, only for a player address on the provider list. New `embedProviderOf` and `labels.embed`.
- b810f8e: Renders the `fontFamily` mark from schema version 2.
- 8ac43bd: Renders the `fontSize` mark from schema version 2.
- 0f5095c: Renders a captioned image from schema version 2 as `<figure>` with a `<figcaption>`.
- 2e43733: A link preview card is drawn at its stored `width` and `align`, as the editor draws it.
- f413487: Renders the `linkPreview` card from schema version 2, only for an `https:` address.
- 7cc92cd: Add `@blockleaf/renderer/markdown`: `renderToMarkdown(doc)` writes a stored document as GitHub-style Markdown, with the same `components`, `marks`, `labels` and `unknown` options as `renderToHTML`.
- 8479f86: Renders `mathInline` and `mathBlock` from schema version 2 as their LaTeX source, and `toPlainText` includes it. `mathAttributes` is exported. `@blockleaf/math` draws the formulas instead.
- 5a05f62: Renders the `video`, `audio` and `attachment` blocks from schema version 2. Sources go through the new `sanitizeMediaSrc`, and an unsafe one renders nothing.
- a173335: Renders `width: "full"` on an image or video, from schema version 2.
- 10a117b: Renders the `mention` node from schema version 2. `toPlainText` reads a mention as `@label`.
- 897531e: Renders the `subscript` and `superscript` marks from schema version 2.
- 9dd7ece: Renders the `tableOfContents` block from schema version 2, and gives headings an `id` in a document that has one. New `tableOfContents(doc)`, and every node renderer now receives `root`.
- acbe2a0: Renders `textAlign` on paragraphs and headings from schema version 2.
- 9cc3941: Renders the `textColor` mark from schema version 2.
- ca715f2: Right-to-left text: a block whose text reads the other way from the text around it gets a `dir` attribute. `RenderDocument` and `renderToHTML` take a new `dir` option for the page's direction, and `textDirection` and `blockDirection` are exported.
- a469ef7: Table cells can be aligned. The cell menu's Align panel sets the text left, center or right (`setCellTextAlign`, written as each paragraph's `textAlign`) and the content top, middle or bottom (`setCellVerticalAlign`, stored as `verticalAlign` on the cell, schema version 2). The renderer draws both.
- e880022: Table cells take a background colour, stored as a token in `backgroundColor` on `tableCell` and `tableHeader` (schema version 2). The cell menu has a Cell color palette, and `setCellBackground` sets it from code. `Alt+F10` moves focus into the toolbar; in a table it selects the caret's cell and opens the cell menu. The renderer draws the colour.
- b496bc1: A table is now as wide as its columns, each one without a stored width at `--bl-table-column-width` (160px), and scrolls once it is wider than the page. Tables saved before this release draw narrower than they did. **Full width** in the table's block menu, or `setTableWidth('full')`, stores `width: "full"` on the table to fill the page; the renderer draws both.

### Patch Changes

- d5b86a2: Embeds: CodePen links to a team's pen, a full-page or details view, and CodePen 2.0 editor links now embed. A 2.0 pen shows its code beside the preview.
- c112d81: Doc comments in the type files no longer mention internal tracking ids.
- 94b0ebf: Tables in the `standard` preset now resize their columns by mouse, touch or `Alt`+`Shift`+`←`/`→`, and gain the `setColumnWidth` command. As in a spreadsheet, only the resized column changes and the table grows or shrinks. Widths go in the existing `colwidth` field, so the schema does not change. The renderer now reads a stored `0` as no width, and makes a table whose columns all have a width exactly that wide, as the editor does.

## 0.4.0

### Minor Changes

- c6149b6: A `details` node now renders its first block inside `<summary>`, as its title, matching the editor's toggle block. A hand-built document that already uses `details` will show its first block as the title.

## 0.3.0

### Minor Changes

- 80bd590: Renders a captioned table as `<figure>` with a `<figcaption>`. An older renderer shows nothing for a `figure`, so upgrade the renderer before the editor.

## 0.2.0

### Minor Changes

- 70dcf8a: An unknown node now renders nothing, instead of its children. Pass `unknown` to `RenderDocument` or `renderToHTML` to choose; `({ children }) => children` restores the old behaviour.

## 0.1.0

### Minor Changes

- 1c8c989: A table now renders inside a scrollable box, so a wide table no longer breaks the page layout. New `labels` option, and new `createHtmlNodes` and `tableRenderer` exports.

## 0.0.1

### Patch Changes

- 5da026d: New package: `@blockleaf/renderer` renders a stored document to React without the editor or ProseMirror. `RenderDocument` comes from `@blockleaf/renderer/react`.
- 6d2770d: Per-node and per-mark component overrides through `components`. The attribute helpers, such as `imageAttributes(node)`, are exported.
- a9c4af8: `renderToHTML` from `@blockleaf/renderer/html`, plus `toPlainText` and `extractHeadings`. The HTML entry needs no React.
- b358752: Tables render as real table markup, with `<thead>`, `scope` on header cells and column widths in `<colgroup>`.
