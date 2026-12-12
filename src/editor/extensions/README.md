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
