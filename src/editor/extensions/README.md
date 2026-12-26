# Editor features

Each file here is one editor feature: the TipTap extensions it needs plus how its Markdown is read
and written. `index.js` lists them in order. A feature object can have:

- `extensions`: TipTap extensions (nodes, marks, attributes).
- `block`: `{ [mdastType]: (node, ctx) => pmJSON }`: a block in the Markdown tree becomes editor content.
- `inline`: `{ [mdastType]: (node, ctx, marks) => pmJSON[] | undefined }`: same for inline content.
  Returning `undefined` lets the next feature (or a mark below) handle it.
- `marks`: `{ [mdastType]: (node) => markJSON }`: an inline wrapper that becomes a mark.
- `text`: `[{ re, make(match) => pmJSON }]`: patterns inside plain text that become nodes (`[[links]]`, due dates).
- `toMdast`: `{ [pmNodeName]: (node, ctx) => mdast | mdast[] }`: editor content back to the Markdown tree.
- `markToMdast`: `{ [pmMarkName]: (mark, children) => mdast }`.
- `handlers`: extra `mdast-util-to-markdown` handlers for custom tree nodes.

Anything without a mapping becomes a raw Markdown block that is saved exactly as typed
(see `raw.js`), so a missing feature never loses text. The other way round, a node without a
`toMdast` entry is saved as its text (`markdown/plainText.js`). So is a block that fails to write, and
then the page says that its formatting isn't saved (`onTrouble`).

Lists hold both kinds of item, as in Markdown: `- [ ] milk` next to `- bread`, and `1. [ ] first`. A list with nothing
but boxes is a `taskList`, any other one a `bulletList` or an `orderedList` with items of both types. `../lists.js` keeps
it so after every edit, and has the list commands (buttons, Tab, Enter, Backspace), because TipTap's know one type of item.

Table cells hold lines of text and nothing else, because a Markdown table row is one line: each line
is a paragraph, written with `<br>` between them. `tables.js` turns anything that comes in another way
(a list, a heading, a table in a cell of a pasted page) into such lines.

## The rest of `src/editor/`

- `markdown/`: the Markdown bridge (no UI, tested with `npm test`). `bridge.js` keeps every block's own source, so only
  edited blocks are written again; `parse.js` reads, `serialize.js` writes. Two rules for what is written:
  - Never codes (`&#x20;`). Bold and the like move off a space or a sign where Markdown can't have them (`marks.js`:
    `**Agenda:** budget`), spaces and line breaks at the end of a line aren't written, and signs only get a backslash where
    they would be read as something else (`escape.js`). What isn't written stays on the screen while someone types.
  - One blank line parts two blocks. Every further one is an empty paragraph, in both directions.
- `extensions/links.js` makes links of addresses while people type and paste, by the rule in `src/markdown/addresses.js`,
  which every reader of a note shares: an address ends where Japanese or Chinese text begins, and README.md is a file.
- `views/`: React node views by node name (`views/index.js`): pictures and voice notes, file cards,
  note links, due dates with a date picker, maths (KaTeX), code with diagrams (mermaid), raw Markdown.
  Kept apart from the features so the bridge never loads React. A new view is one entry in `VIEWS`.
  A view that fails to draw shows its node as text (`guarded.jsx`).
- `lists.js`, `indent.js`: what the list buttons, Tab and Shift+Tab do.
- `tables.js`: what the table window, inserting and pasting do to tables.
- `plugins/`: editor-only behaviour: `overlays.js` (other people's carets, the open-at-line flash),
  `paste.js` (what copying, pasting and dropping do where), `highlight.js` (code colours, loaded on use),
  `closedBlocks.js` (the caret, Backspace and the arrow keys around cards, pictures, tables, rules and drawings: Backspace
  selects one before it deletes it, and the caret stays out of a drawing's folded source), `chips.js` (the arrow keys past
  a note link, a date or a formula), `tabKey.js` (Tab stays in the text; Escape, then Tab, leaves it), `typedLinks.js`
  (`[name](address)` becomes a link), `typedMarks.js` (bold and the like typed right after Japanese, Chinese or Korean),
  `rawEdit.js` (raw Markdown changed in a window, `views/raw.jsx`).
- `clipboard/`: the work behind `paste.js`. `html.js` tidies the HTML other programs put on the clipboard (Word's lists
  are paragraphs, checklists come in six ways, merged cells) before the features' own rules read it, and is loaded once
  someone writes; `plainText.js` is the plain text in both directions; `takesFiles.js` says when a paste is a file
  rather than text with a picture of itself. `fixtures.js` has the HTML the tests use, with made-up words.
- `editor.fake.js`: the editor without a page, for tests that type and press keys.
- `WysiwygEditor.jsx`: the component. Its ref is the note page's adapter: selection and text as
  Markdown offsets, formatting commands, inserting Markdown, the `[[` picker. Outside text (live
  editing, restoring a version) replaces only the blocks that changed, and waits while the keyboard
  is composing a word.
