import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import Heading from '@tiptap/extension-heading';
import Bold from '@tiptap/extension-bold';
import Italic from '@tiptap/extension-italic';
import Strike from '@tiptap/extension-strike';
import Code from '@tiptap/extension-code';
import Link from '@tiptap/extension-link';
import HardBreak from '@tiptap/extension-hard-break';

// Paragraphs, headings, line breaks and the inline marks (bold, italic, strike, code, links).
export default {
  name: 'text',
  extensions: [
    Document,
    Paragraph,
    Text,
    Heading.configure({ levels: [1, 2, 3, 4, 5, 6] }),
    Bold,
    Italic,
    Strike,
    // Markdown allows **`code`**, so code may share text with other marks. (Its usual key, Ctrl+E, is the page's switch to
    // the Markdown source.)
    Code.extend({ excludes: '', addKeyboardShortcuts: codeKey }),
    Link.configure({ openOnClick: false, autolink: true, linkOnPaste: true, HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' } }),
    HardBreak,
  ],
  block: {
    paragraph: (node, ctx) => ({ type: 'paragraph', content: ctx.inline(node.children) }),
    heading: (node, ctx) => ({ type: 'heading', attrs: { level: node.depth }, content: ctx.inline(node.children) }), // i18n-ignore
  },
  inline: {
    break: (_node, _ctx, marks) => [{ type: 'hardBreak', marks }],
    inlineCode: (node, _ctx, marks) => (node.value ? [{ type: 'text', text: node.value, marks: [...marks, { type: 'code' }] }] : []),
  },
  marks: {
    strong: () => ({ type: 'bold' }),
    emphasis: () => ({ type: 'italic' }),
    delete: () => ({ type: 'strike' }),
    link: (node) => ({ type: 'link', attrs: { href: node.url, title: node.title ?? null } }),
  },
  toMdast: {
    paragraph: (node, ctx) => ({ type: 'paragraph', children: ctx.inline(node) }),
    // A heading is one line: a line break typed in one is written as a space.
    heading: (node, ctx) => ({ type: 'heading', depth: node.attrs.level, children: noBreaks(ctx.inline(node)) }), // i18n-ignore
    hardBreak: () => ({ type: 'break' }),
  },
  markToMdast: {
    bold: (_m, children) => ({ type: 'strong', children }),
    italic: (_m, children) => ({ type: 'emphasis', children }),
    strike: (_m, children) => ({ type: 'delete', children }),
    link: (m, children) => ({ type: 'link', url: m.attrs.href || '', title: m.attrs.title || null, children }),
  },
  handlers: {
    // Notes render single newlines as line breaks (remark-breaks), so a break is written as a plain
    // newline. A table row is one line, so there it is a <br> (read back in tables.js).
    // Two breaks in a row would make a blank line (a new paragraph), so the second is written as a
    // backslash break.
    break(_node, _parent, state, info) {
      if (state.stack.includes('tableCell')) return '<br>';
      return info.before === '\n' ? '\\\n' : '\n';
    },
  },
};

function codeKey() {
  return { 'Ctrl-`': () => this.editor.commands.toggleCode() };
}

function noBreaks(nodes) {
  return nodes.map((n) => (n.type === 'break' ? { type: 'text', value: ' ' } : n.children ? { ...n, children: noBreaks(n.children) } : n));
}
