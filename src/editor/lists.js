import { AllSelection, EditorState, Selection, TextSelection } from '@tiptap/pm/state';
import { canJoin } from '@tiptap/pm/transform';
import { liftListItem, sinkListItem, splitListItem } from '@tiptap/pm/schema-list';
import { joinTextblockBackward, joinTextblockForward } from '@tiptap/pm/commands';

// Lists while they are edited. As in Markdown, one list can hold both kinds of item: plain ones and ones with a box.
// Such a mixed list is a bulletList, or an orderedList when it has numbers. A taskList has nothing but boxes; tidyLists
// makes one of a list as soon as that is so, and the other way round, so that a list is always of the type that its
// Markdown is read back as.
//
// TipTap's list commands know one kind of item each. Those here take any, and in lists of one kind they do what TipTap's do.
// They are ProseMirror commands: (state, dispatch) => whether there is something to do.

const isList = (node) => /List$/.test(node.type.name);
export const isItem = (node) => /^(?:list|task)Item$/.test(node.type.name);
const isTask = (node) => node.type.name === 'taskItem';
const some = (list, test) => list.content.content.some(test);
const itemTypes = ({ nodes }) => [nodes.listItem, nodes.taskItem];
/** Whether a list has boxes and is more than a plain checklist: other items as well, or numbers. */
export const isMixed = (list) => isList(list) && list.type.name !== 'taskList' && some(list, isTask);

/** How deep the list item around a position is, 0 when it is in none. */
export function itemDepth($pos) {
  let d = $pos.depth;
  while (d > 0 && !isItem($pos.node(d))) d--;
  return d;
}

/** A level in. */
export const indentItem = (state, dispatch) => sinkListItem(itemTypes(state.schema))(state, dispatch);

/** A level out; an item that isn't in another one leaves the list. */
export function outdentItem(state, dispatch) {
  const { $from, $to } = state.selection;
  const { taskList, bulletList } = state.schema.nodes;
  const range = $from.blockRange($to, isList);
  const outer = range && range.depth > 2 && isItem($from.node(range.depth - 1)) ? range.depth - 2 : 0;
  if (dispatch && outer && $from.node(outer).type === taskList && range.parent.type !== taskList) {
    // A plain item comes into a checklist, which has no place for it until it is a mixed list.
    const at = $from.before(outer);
    const { tr } = state;
    tr.setNodeMarkup(at, bulletList, $from.node(outer).attrs);
    return andThen(tr, liftListItem(itemTypes(state.schema)), dispatch);
  }
  return liftListItem(itemTypes(state.schema))(state, dispatch);
}

/** Ticks the item the caret is in, or takes the tick away. */
export function tickItem(state, dispatch) {
  const { $from } = state.selection;
  const depth = itemDepth($from);
  const item = $from.node(depth);
  if (!isTask(item)) return false;
  dispatch?.(state.tr.setNodeAttribute($from.before(depth), 'checked', !item.attrs.checked));
  return true;
}

// The command on what `tr` makes of the document, and both as one transaction.
function andThen(tr, command, dispatch) {
  const state = EditorState.create({ doc: tr.doc, selection: tr.selection });
  return command(state, ({ steps, selection }) => {
    steps.forEach((step) => tr.step(step));
    dispatch(tr.setSelection(Selection.fromJSON(tr.doc, selection.toJSON())).scrollIntoView());
  });
}

// The list around the selection, and which of its items are selected: { list, pos, items: [{ node, pos }] }.
function listAt({ doc, selection }) {
  const { $from, $to } = selection;
  if (selection instanceof AllSelection && doc.childCount === 1 && isList(doc.firstChild)) return { list: doc.firstChild, pos: 0, items: itemsOf(doc.firstChild, 0) };
  const range = $from.blockRange($to);
  const depth = range && [range.depth, range.depth - 1].find((d) => d > 0 && isList($from.node(d)));
  if (!depth) return null;
  const list = $from.node(depth);
  const pos = $from.before(depth);
  return { list, pos, items: itemsOf(list, pos).slice($from.index(depth), $to.index(depth) + 1) };
}
function itemsOf(list, pos) {
  const out = [];
  list.forEach((node, at) => out.push({ node, pos: pos + 1 + at }));
  return out;
}

/** Whether a list button is on. In a mixed list its items decide about boxes and bullets. */
export function isListOn(state, name) {
  const at = listAt(state);
  if (!at) return false;
  const kind = at.list.type.name;
  if (!isMixed(at.list) || name === 'orderedList') return kind === name;
  return name === 'taskList' ? at.items.every((i) => isTask(i.node)) : kind === name && !at.items.some((i) => isTask(i.node));
}

/**
 * What the list buttons do in a list, `name` being the list they stand for. A list of one kind becomes the other kind as a
 * whole. In a mixed one only the selected items change; with Numbered list its numbers come or go, and the boxes stay.
 * Where the button is on already, the items leave the list. False outside of lists. (For a TipTap command: it goes on
 * with the transaction it is given.)
 */
export function toggleList(state, dispatch, name) {
  const at = listAt(state);
  if (!at) return false;
  const { list, pos, items } = at;
  const { tr } = state;
  const { bulletList, orderedList, listItem, taskItem } = state.schema.nodes;
  const setItems = (its, type) => its.filter((i) => i.node.type !== type).forEach((i) => tr.setNodeMarkup(i.pos, type, null));
  const mixed = isMixed(list);
  const numbered = list.type === orderedList;
  if (mixed ? name === 'bulletList' && isListOn(state, name) : list.type.name === name) {
    if (state.selection instanceof AllSelection) tr.setSelection(TextSelection.between(tr.doc.resolve(1), tr.doc.resolve(list.nodeSize - 1)));
    return outdentItem(state, dispatch);
  }
  if (mixed) {
    if (name === 'taskList') setItems(items, items.every((i) => isTask(i.node)) ? listItem : taskItem);
    else tr.setNodeMarkup(pos, name === 'orderedList' && !numbered ? orderedList : bulletList, { ...list.attrs, bullet: null });
    if (name === 'bulletList') setItems(items, listItem);
    return true;
  }
  const type = name === 'orderedList' ? orderedList : bulletList;
  tr.setNodeMarkup(pos, type);
  if (name === 'taskList' || list.type.name === 'taskList') {
    // The other kind of item: also in the lists in this one. (tidyLists makes checklists of those with nothing but boxes.)
    setItems(itemsOf(list, pos), name === 'taskList' ? taskItem : listItem);
    list.descendants((node, at) => {
      if (!isList(node)) return;
      tr.setNodeMarkup(pos + 1 + at, type, node.attrs);
      setItems(itemsOf(node, pos + 1 + at), name === 'taskList' ? taskItem : listItem);
    });
  }
  // The same kind of list right before or after it is one with it.
  for (const edge of [pos + list.nodeSize, pos]) {
    const { nodeBefore, nodeAfter } = tr.doc.resolve(edge);
    if (nodeBefore?.type === type && nodeAfter?.type === type && canJoin(tr.doc, edge)) tr.join(edge);
  }
  return true;
}

/**
 * After an edit: gives the lists it touched the type they are read back as (see above), and makes one list of a bulleted
 * one and a checklist without anything in between, as Markdown does. Null when all is well.
 */
export function tidyLists(before, state) {
  const from = before.content.findDiffStart(state.doc.content);
  if (from === null) return null;
  const { size } = state.doc.content;
  const to = Math.max(from, before.content.findDiffEnd(state.doc.content).b);
  const touched = [];
  state.doc.nodesBetween(Math.max(0, from - 1), Math.min(size, to + 1), (node, pos) => {
    if (isList(node)) touched.push(pos);
    return !node.isTextblock;
  });
  const { tr } = state;
  const { bulletList, orderedList, taskList } = state.schema.nodes;
  const retype = (pos, type) => type !== tr.doc.nodeAt(pos).type && tr.setNodeMarkup(pos, type, tr.doc.nodeAt(pos).attrs);
  const settle = (pos) => {
    const list = tr.doc.nodeAt(pos);
    return list.type !== orderedList && retype(pos, some(list, (item) => !isTask(item)) ? bulletList : taskList);
  };
  // (From the last one: the places of those before it stay.)
  for (const pos of touched.reverse()) {
    const was = state.doc.nodeAt(pos).type;
    settle(pos);
    const list = tr.doc.nodeAt(pos);
    const above = tr.doc.resolve(pos).nodeBefore;
    if (!above || !isList(above) || [above.type, list.type].includes(orderedList) || (above.type === list.type && list.type === was)) continue;
    const [a, b] = [above.attrs.bullet, list.attrs.bullet];
    if (a && b && a !== b) continue; // "- a" and "* b" are two lists
    const start = pos - above.nodeSize;
    retype(start, bulletList);
    retype(pos, bulletList);
    tr.join(pos);
    settle(start);
  }
  return tr.docChanged ? tr : null;
}

/** Enter in an empty item at the end of a list that is in an item: the next item of the outer list, whatever its kind. */
export function continueOuterList(state, dispatch) {
  const { $from } = state.selection;
  const empty = $from.depth > 3 && !$from.parent.content.size && $from.indexAfter(-1) === $from.node(-1).childCount;
  return empty && splitListItem(itemTypes(state.schema))(state, dispatch);
}

/** Backspace at the start of an item, or of a paragraph right after a list. */
export function backspaceInList(state, dispatch) {
  const { $from, empty } = state.selection;
  if (!empty || !$from.parent.isTextblock || $from.parentOffset) return false;
  const depth = itemDepth($from);
  if (depth) return depth === $from.depth - 1 && !$from.index(depth) && outdentItem(state, dispatch);
  const before = state.doc.resolve($from.before()).nodeBefore;
  if (!before || !isList(before)) return false;
  // The paragraph goes to the end of the last item, and its text on to the last line there.
  let end = $from.before() - 2;
  for (let item = before.lastChild; isList(item.lastChild); item = item.lastChild.lastChild) end -= 2;
  if (dispatch) {
    const { tr } = state;
    tr.delete($from.before(), $from.after()).insert(end, $from.parent);
    tr.setSelection(TextSelection.create(tr.doc, end + 1));
    if (!andThen(tr, joinTextblockBackward, dispatch)) dispatch(tr.scrollIntoView());
  }
  return true;
}

/** Delete at the end of a line, with both kinds of item around: the next line comes up to it. */
export function deleteInMixedList(state, dispatch) {
  const { $from, empty } = state.selection;
  if (!empty || !$from.parent.isTextblock || $from.parentOffset < $from.parent.content.size) return false;
  const next = Selection.findFrom(state.doc.resolve($from.after()), 1, true);
  if (!next) return false;
  const kinds = new Set();
  for (const $pos of [$from, next.$from]) for (let d = $pos.depth; d >= $from.sharedDepth(next.from); d--) if (isItem($pos.node(d))) kinds.add($pos.node(d).type);
  return kinds.size > 1 && joinTextblockForward(state, dispatch);
}
