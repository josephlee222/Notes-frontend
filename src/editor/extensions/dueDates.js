import { Node, mergeAttributes } from '@tiptap/core';

// Due dates inside tasks: "📅 2026-12-24" (or the older "due:2026-12-24"), shown as a chip. The text is
// kept as typed so an untouched date never changes.
const DUE = /(?:📅\s*|\bdue:\s*)(\d{4}-\d{2}-\d{2})\b/g;

const DueDate = Node.create({
  name: 'dueDate',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({ date: { default: '' }, raw: { default: null } }),
  parseHTML: () => [{ tag: 'span[data-due]', getAttrs: (el) => ({ date: el.dataset.due, raw: null }) }],
  renderHTML: ({ node, HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { 'data-due': node.attrs.date, class: 'md-due' }), `📅 ${node.attrs.date}`],
  renderText: ({ node }) => dueText(node.attrs),
});

const dueText = ({ date, raw }) => (raw && raw.endsWith(date) ? raw : `📅 ${date}`);

export default {
  name: 'dueDates',
  extensions: [DueDate],
  text: [{ re: DUE, make: (m) => ({ type: 'dueDate', attrs: { date: m[1], raw: m[0] } }) }],
  toMdast: { dueDate: (node) => ({ type: 'rawText', value: dueText(node.attrs) }) },
};
