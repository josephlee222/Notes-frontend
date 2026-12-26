import { Node, mergeAttributes } from '@tiptap/core';
import { escapePipes } from '../../components/markdownTables';

// Markdown the editor has no form for (raw HTML, footnotes, link definitions, a list with a heading or
// code right after a bullet, ...) is kept exactly as typed and shown as its source. A tap opens it in a
// window (plugins/rawEdit.js); what is ordinary Markdown afterwards becomes ordinary parts of the note.
// (Cut or copied, it comes back as what it is: `priority`, or the rules for <pre> and <code> would take it for code.)
const RawBlock = Node.create({
  name: 'rawBlock',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes: () => ({ src: { default: '' } }),
  parseHTML: () => [{ tag: 'pre[data-raw]', priority: 60, getAttrs: (el) => ({ src: el.textContent }) }],
  renderHTML: ({ node, HTMLAttributes }) => ['pre', mergeAttributes(HTMLAttributes, { 'data-raw': '', class: 'md-raw' }), node.attrs.src],
  renderText: ({ node }) => node.attrs.src,
});

const RawInline = Node.create({
  name: 'rawInline',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({ src: { default: '' } }),
  parseHTML: () => [{ tag: 'code[data-raw]', priority: 60, getAttrs: (el) => ({ src: el.textContent }) }],
  renderHTML: ({ node, HTMLAttributes }) => ['code', mergeAttributes(HTMLAttributes, { 'data-raw': '', class: 'md-raw' }), node.attrs.src],
  renderText: ({ node }) => node.attrs.src,
});

export default {
  name: 'raw',
  extensions: [RawBlock, RawInline],
  toMdast: {
    rawBlock: (node) => ({ type: 'rawText', value: node.attrs.src }),
    rawInline: (node) => ({ type: 'rawText', value: node.attrs.src }),
  },
  // Written out exactly as stored. In a table cell a bare | would end the cell, so there it is escaped.
  handlers: { rawText: (node, _parent, state) => (state.stack.includes('tableCell') ? escapePipes(node.value) : node.value) },
};
