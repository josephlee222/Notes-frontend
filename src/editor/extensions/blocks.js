import Blockquote from '@tiptap/extension-blockquote';
import CodeBlock from '@tiptap/extension-code-block';
import HorizontalRule from '@tiptap/extension-horizontal-rule';
import { Extension } from '@tiptap/core';

// Quotes, fenced code (including mermaid diagrams) and horizontal rules.
const CodeMeta = Extension.create({
  name: 'codeMeta',
  addGlobalAttributes: () => [{ types: ['codeBlock'], attributes: { meta: { default: null, rendered: false } } }],
});

export default {
  name: 'blocks',
  extensions: [Blockquote, CodeBlock.configure({ defaultLanguage: null }), CodeMeta, HorizontalRule],
  block: {
    blockquote: (node, ctx) => ({ type: 'blockquote', content: ctx.blocks(node.children, true) }),
    code: (node) => ({
      type: 'codeBlock',
      attrs: { language: node.lang || null, meta: node.meta || null },
      content: node.value ? [{ type: 'text', text: node.value }] : [],
    }),
    thematicBreak: () => ({ type: 'horizontalRule' }),
  },
  toMdast: {
    blockquote: (node, ctx) => ({ type: 'blockquote', children: ctx.blocks(node) }),
    codeBlock: (node) => ({ type: 'code', lang: node.attrs.language || null, meta: node.attrs.meta || null, value: node.textContent }),
    horizontalRule: () => ({ type: 'thematicBreak' }),
  },
};
