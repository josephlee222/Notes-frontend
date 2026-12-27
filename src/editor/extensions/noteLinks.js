import { InputRule, Node, mergeAttributes } from '@tiptap/core';

// [[Note title]] and [[Note title|shown text]] links to other notes, as one chip.
const WIKI = /\[\[(?!\[)([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g;

const WikiLink = Node.create({
  name: 'wikiLink',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({ target: { default: '' }, alias: { default: null } }),
  parseHTML: () => [{ tag: 'span[data-wiki]', getAttrs: (el) => ({ target: el.dataset.wiki, alias: el.dataset.alias || null }) }],
  renderHTML: ({ node, HTMLAttributes }) => [
    'span',
    mergeAttributes(HTMLAttributes, { 'data-wiki': node.attrs.target, 'data-alias': node.attrs.alias || undefined, class: 'md-wiki' }),
    node.attrs.alias || node.attrs.target,
  ],
  renderText: ({ node }) => wikiText(node.attrs),
  // Typing [[Title]] turns it into a link.
  addInputRules() {
    return [
      new InputRule({
        find: /\[\[(?!\[)([^\]\n|]+)(?:\|([^\]\n]+))?\]\]$/,
        handler: ({ state, range, match }) => {
          state.tr.replaceWith(range.from, range.to, this.type.create({ target: match[1].trim(), alias: match[2]?.trim() || null }));
        },
      }),
    ];
  },
});

const wikiText = ({ target, alias }) => `[[${target}${alias ? `|${alias}` : ''}]]`;

export default {
  name: 'noteLinks',
  extensions: [WikiLink],
  text: [{ re: WIKI, make: (m) => ({ type: 'wikiLink', attrs: { target: m[1], alias: m[2] ?? null } }) }],
  toMdast: { wikiLink: (node) => ({ type: 'rawText', value: wikiText(node.attrs) }) },
};
