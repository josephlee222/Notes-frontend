import { BulletList, OrderedList, ListItem, TaskList, TaskItem, ListKeymap } from '@tiptap/extension-list';
import { Extension } from '@tiptap/core';
import { defaultHandlers } from 'mdast-util-to-markdown';
import { UNSUPPORTED } from '../markdown/errors';
import { t } from '../../i18n';

// Bullet, numbered and checklist lists. The marker the note used (-, * or +; 1. or 1)) and whether the
// list had blank lines between items are kept, so an edited list keeps its look.
const ListStyle = Extension.create({
  name: 'listStyle',
  addGlobalAttributes: () => [
    {
      types: ['bulletList', 'orderedList', 'taskList'],
      attributes: {
        bullet: { default: null, rendered: false },
        spread: { default: false, rendered: false },
      },
    },
  ],
});

const MARKER = /^(?:([-*+])|\d{1,9}([.)]))/;

function marker(src, item) {
  const at = item.position?.start?.offset;
  if (at == null) return null;
  const m = MARKER.exec(src.slice(at, at + 12));
  return m ? m[1] || m[2] : null;
}

function itemContent(item, ctx) {
  const content = ctx.blocks(item.children, true);
  if (!content.length) return [{ type: 'paragraph' }];
  // The editor's list items start with a paragraph; Markdown items that start with a code block or a
  // nested list stay as typed (raw block).
  // (Not under a marker alone on its line: that is an item whose own line is still empty, over its sub-list.)
  if (/List$/.test(content[0].type) && item.children[0].position?.start.line > item.position?.start.line) return [{ type: 'paragraph' }, ...content];
  if (content[0].type !== 'paragraph') throw UNSUPPORTED;
  return content;
}

export default {
  name: 'lists',
  extensions: [
    BulletList,
    OrderedList,
    ListItem,
    TaskList,
    // Its checkbox is named after the item, without the items nested in it.
    TaskItem.configure({ nested: true, a11y: { checkboxLabel: (node) => node.firstChild?.textContent || t('List item') } }),
    ListKeymap,
    ListStyle,
  ],
  block: {
    list(node, ctx) {
      const items = node.children;
      const tasks = items.filter((i) => i.checked != null).length;
      // A list that mixes checklist and plain items, or a numbered checklist, has no editor form.
      if (tasks && (tasks !== items.length || node.ordered)) throw UNSUPPORTED;
      const bullet = items.length ? marker(ctx.src, items[0]) : null;
      const attrs = { bullet, spread: !!node.spread };
      if (tasks)
        return {
          type: 'taskList',
          attrs,
          content: items.map((i) => ({ type: 'taskItem', attrs: { checked: !!i.checked }, content: itemContent(i, ctx) })),
        };
      return {
        type: node.ordered ? 'orderedList' : 'bulletList',
        attrs: node.ordered ? { ...attrs, start: node.start ?? 1 } : attrs,
        content: items.map((i) => ({ type: 'listItem', content: itemContent(i, ctx) })),
      };
    },
  },
  toMdast: {
    bulletList: (node, ctx) => list(node, ctx, false),
    orderedList: (node, ctx) => list(node, ctx, true),
    taskList: (node, ctx) => list(node, ctx, false),
  },
  handlers: {
    // Write each list with its own marker; the default handler reads the marker from the options.
    list(node, parent, state, info) {
      const keep = { bullet: state.options.bullet, bulletOrdered: state.options.bulletOrdered };
      const b = node.data?.bullet;
      if (b && /[-*+]/.test(b)) state.options.bullet = b;
      if (b && /[.)]/.test(b)) state.options.bulletOrdered = b;
      try {
        return defaultHandlers.list(node, parent, state, info);
      } finally {
        Object.assign(state.options, keep);
      }
    },
  },
};

function list(node, ctx, ordered) {
  const spread = !!node.attrs.spread;
  return {
    type: 'list',
    ordered,
    start: ordered ? (node.attrs.start ?? 1) : null,
    spread,
    data: { bullet: node.attrs.bullet },
    children: node.content.content.map((item) => ({
      type: 'listItem',
      spread,
      checked: item.type.name === 'taskItem' ? !!item.attrs.checked : null,
      children: ctx.blocks(item),
    })),
  };
}
