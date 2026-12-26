import { InputRule, Node, mergeAttributes } from '@tiptap/core';
import { mathToMarkdown } from 'mdast-util-math';
import { escapePipes } from '../../components/markdownTables';

// $inline$ and $$block$$ maths. Drawn with KaTeX in the full editor; here the source shows.
const MathInline = Node.create({
  name: 'mathInline',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({ latex: { default: '' } }),
  parseHTML: () => [{ tag: 'span[data-math]', getAttrs: (el) => ({ latex: el.dataset.math }) }],
  renderHTML: ({ node, HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { 'data-math': node.attrs.latex, class: 'md-math' }), node.attrs.latex],
  renderText: ({ node }) => `$${node.attrs.latex}$`,
  // $x^2$ turns into maths when the closing $ is typed. "$5 and $6" stays text: maths can't start or
  // end with a space, or follow a letter, a digit or a $.
  addInputRules() {
    return [
      new InputRule({
        find: /(?:^|[^$\\\w])\$([^\s$](?:[^$\n]*[^\s$\\])?)\$$/,
        handler: ({ state, range, match }) => {
          if (/^\d/.test(match[1]) && /\d$/.test(match[1]) && /^[\d.,\s]+$/.test(match[1])) return null;
          const lead = match[0].length - match[1].length - 2;
          state.tr.replaceWith(range.from + lead, range.to, this.type.create({ latex: match[1] }));
        },
      }),
    ];
  },
});

const MathBlock = Node.create({
  name: 'mathBlock',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes: () => ({ latex: { default: '' }, meta: { default: null } }),
  parseHTML: () => [{ tag: 'div[data-math]', getAttrs: (el) => ({ latex: el.dataset.math }) }],
  renderHTML: ({ node, HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-math': node.attrs.latex, class: 'md-math-block' }), node.attrs.latex],
  renderText: ({ node }) => `$$\n${node.attrs.latex}\n$$`,
});

const { inlineMath } = mathToMarkdown().handlers;

export default {
  name: 'math',
  extensions: [MathInline, MathBlock],
  block: { math: (node) => ({ type: 'mathBlock', attrs: { latex: node.value, meta: node.meta || null } }) },
  inline: { inlineMath: (node, _ctx, marks) => [{ type: 'mathInline', attrs: { latex: node.value }, marks }] },
  toMdast: {
    mathInline: (node) => ({ type: 'inlineMath', value: node.attrs.latex }),
    mathBlock: (node) => ({ type: 'math', value: node.attrs.latex, meta: node.attrs.meta || null }),
  },
  handlers: {
    // A bare | would end a table cell, and \| is another sign in LaTeX, so in a cell it is written by name.
    inlineMath(node, parent, state, info) {
      const value = state.stack.includes('tableCell') ? escapePipes(node.value, '\\vert{}') : node.value;
      const text = inlineMath({ ...node, value }, parent, state, info);
      // $x$5 would be a price (see remarkMath.js); two signs are always maths.
      return /^\d/.test(info.after) && /^\$[^$]/.test(text) ? `$${text}$` : text;
    },
  },
};
