import { BulletList, OrderedList, ListItem, TaskList, TaskItem, ListKeymap } from '@tiptap/extension-list';
import { commands, Extension, InputRule } from '@tiptap/core';
import { isHistoryTransaction } from '@tiptap/pm/history';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { findWrapping } from '@tiptap/pm/transform';
import { defaultHandlers } from 'mdast-util-to-markdown';
import { UNSUPPORTED } from '../markdown/errors';
import { backspaceInList, continueOuterList, deleteInMixedList, isItem, tickItem, tidyLists, toggleList } from '../lists';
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

// Both kinds of item, as in Markdown (see ../lists.js). A checklist proper has only boxes.
const anyItem = { content: () => '(listItem | taskItem)+' };
// Their other keys are below, for both kinds at once.
const enterOnly = {
  addKeyboardShortcuts() {
    return { Enter: this.parent().Enter };
  },
};

// [ ] and [x] typed at the start of a line, also [] and in full-width signs: a box, for an item only its own.
const BOX = /^\s*[[\uff3b]([ \u3000x\uff58]?)[\]\uff3d][ \u3000]$/i;
const typedBox = (taskItem) =>
  new InputRule({
    find: BOX,
    handler({ state, range, match }) {
      const { tr } = state;
      const $from = tr.doc.resolve(range.from);
      const attrs = { checked: /[x\uff58]/i.test(match[1]) };
      if ($from.parent.type.name !== 'paragraph') return null;
      tr.delete(range.from, range.to);
      if (isItem($from.node(-1)) && !$from.index(-1)) return void tr.setNodeMarkup($from.before(-1), taskItem, attrs);
      const line = tr.doc.resolve(range.from).blockRange();
      const wrapping = findWrapping(line, taskItem, attrs);
      if (!wrapping) return null;
      tr.wrap(line, wrapping);
      return undefined;
    },
  });

// How lists behave while they are edited.
const ListEditing = ListKeymap.extend({
  name: 'listEditing',
  addCommands() {
    return {
      // The list buttons and their keys. Outside of a list, TipTap makes one.
      toggleList: (list, item, ...rest) => (props) => toggleList(props.state, props.dispatch, list.name || list) || commands.toggleList(list, item, ...rest)(props),
    };
  },
  addKeyboardShortcuts() {
    const { Delete } = this.parent();
    const run = (command) => () => this.editor.commands.command(({ state, dispatch }) => command(state, dispatch));
    const backspace = () => this.editor.commands.undoInputRule() || run(backspaceInList)();
    const del = (props) => run(deleteInMixedList)() || Delete(props);
    return { Enter: run(continueOuterList), 'Mod-Enter': run(tickItem), Backspace: backspace, 'Mod-Backspace': backspace, Delete: del, 'Mod-Delete': del };
  },
  addInputRules() {
    return [typedBox(this.editor.schema.nodes.taskItem)];
  },
  addProseMirrorPlugins: () => [
    new Plugin({
      key: new PluginKey('tidyLists'),
      // (Undo gives back what was there, as it was.)
      appendTransaction: (trs, old, state) => (trs.some((tr) => tr.docChanged && !tr.getMeta('fromMarkdown')) && !trs.some(isHistoryTransaction) ? tidyLists(old.doc, state) : null),
    }),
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
  if (content[0].type === 'paragraph') return content;
  // The editor's list items start with a paragraph; Markdown items that start with a code block or a
  // nested list stay as typed (raw block).
  // (Not under a marker alone on its line: that is an item whose own line is empty, over what else is in it.)
  if (item.children[0].position?.start.line > item.position?.start.line) return [{ type: 'paragraph' }, ...content];
  throw UNSUPPORTED;
}

export default {
  name: 'lists',
  extensions: [
    BulletList.extend(anyItem),
    OrderedList.extend(anyItem),
    ListItem.extend(enterOnly),
    TaskList,
    // Its checkbox is named after the item, without the items nested in it.
    TaskItem.extend({ ...enterOnly, addInputRules: () => [] }).configure({ nested: true, a11y: { checkboxLabel: (node) => node.firstChild?.textContent || t('List item') } }),
    ListEditing,
    ListStyle,
  ],
  block: {
    list(node, ctx) {
      const items = node.children;
      const boxes = items.length > 0 && items.every((i) => i.checked != null);
      const bullet = items.length ? marker(ctx.src, items[0]) : null;
      const attrs = { bullet, spread: !!node.spread };
      return {
        type: node.ordered ? 'orderedList' : boxes ? 'taskList' : 'bulletList',
        attrs: node.ordered ? { ...attrs, start: node.start ?? 1 } : attrs,
        content: items.map((i) => ({ type: i.checked == null ? 'listItem' : 'taskItem', attrs: i.checked == null ? {} : { checked: i.checked }, content: itemContent(i, ctx) })),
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
