import Blockquote from '@tiptap/extension-blockquote';
import CodeBlock from '@tiptap/extension-code-block';
import HorizontalRule from '@tiptap/extension-horizontal-rule';
import { Extension, InputRule } from '@tiptap/core';
import { isInTable } from '@tiptap/pm/tables';

// Quotes, fenced code (including mermaid diagrams) and horizontal rules.
const CodeMeta = Extension.create({
  name: 'codeMeta',
  addGlobalAttributes: () => [{ types: ['codeBlock'], attributes: { meta: { default: null, rendered: false } } }],
});

// "---" typed on a line of its own makes a rule, but not in a table cell, where it would cut the table in two.
const Rule = HorizontalRule.extend({
  addInputRules() {
    return this.parent().map((rule) => new InputRule({ ...rule, handler: (typed) => (isInTable(typed.state) ? null : rule.handler(typed)) }));
  },
});

export default {
  name: 'blocks',
  extensions: [Blockquote, CodeBlock.configure({ defaultLanguage: null }), CodeMeta, Rule],
  block: {
    // (A quote with nothing in it yet is a > alone.)
    blockquote: (node, ctx) => ({ type: 'blockquote', content: node.children.length ? ctx.blocks(node.children, true) : [{ type: 'paragraph' }] }),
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
