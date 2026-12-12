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
(see `raw.js`), so a missing feature never loses text.

## The rest of `src/editor/`

- `markdown/`: the Markdown bridge (no UI, tested with `npm test`).
- `views/`: React node views by node name (`views/index.js`): pictures and voice notes, file cards,
  note links, due dates with a date picker, maths (KaTeX), code with diagrams (mermaid), raw Markdown.
  Kept apart from the features so the bridge never loads React. A new view is one entry in `VIEWS`.
- `plugins/`: editor-only behaviour: `overlays.js` (other people's carets, the open-at-line flash),
  `paste.js` (files to upload, Markdown pasted as text), `highlight.js` (code colours, loaded on use).
- `WysiwygEditor.jsx`: the component. Its ref is the note page's adapter: selection and text as
  Markdown offsets, formatting commands, inserting Markdown, the `[[` picker. Outside text (live
  editing, restoring a version) replaces only the blocks that changed, and waits while the keyboard
  is composing a word.
