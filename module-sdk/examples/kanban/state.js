// The board on screen: what is known about it, loading it, and saving changes one after the other. The views
// (toolbar.js, columns.js, cards.js) draw from `state`; actions.js changes it.
import { atMost, hideSnack, kept, snack, t } from 'notes-kit';
import { notes } from 'notes-sdk';
import { arrange, matches } from './board.js';
import { dragging } from './drag.js';
import { MAX_CARDS, problem, readBoards, readCards, readOrder, saveOrder } from './store.js';

export const state = {
  boards: [],
  board: null, // the one shown
  cards: new Map(), // note id -> the note as notes.list gives it, with `saving` while a change is on its way
  lists: {}, // column id -> [note ids], in order
  drafts: new Map(), // new cards the server doesn't have yet, by the id they have here till then (actions.js)
  hidden: 0, // cards past what is fetched
  loaded: false,
  reminders: true, // the app's Reminders feature is on
  filter: { text: '', hits: null, labels: new Set(), date: '' },
  open: new Set(), // cards that show their checklist
  adding: null, // the column with the box for a new card
  renaming: null, // the card whose title is being typed
};
/** How the page looks, for next time: what was open last, and the folded columns of each board. */
export const view = kept('view', { board: null, folded: {} }, { delay: 0 }); // (at once: people fold a column and leave)

let draw = () => {};
/** The page gives the function that draws everything. */
export const drawWith = (fn) => (draw = fn);
/** Draw what changed. Cards slide to their new places; landed: { id, rect } of a card let go, which slides from there. */
export const render = (options) => draw(options);

export const isFiltering = () => !!(state.filter.text.trim() || state.filter.labels.size || state.filter.date);
export const isShown = (id) => !isFiltering() || id === state.adding?.last || state.drafts.has(id) || matches(state.cards.get(id), state.board, state.filter);
export const folded = () => view.value?.folded?.[state.board.id] || [];
export const isFolded = (column) => folded().includes(column.id);
export const canEdit = (card) => !card.locked && !card.temp;

// ---- Saving ----------------------------------------------------------------------------------------------------------

let busy = 0; // changes on their way: loading waits for them
let changes = 0; // goes up with every change here, so a load that started before one is thrown away
const tails = new Map(); // note id -> when the last change to it is over
let everything = Promise.resolve(); // when the last change to boards and labels is over
const orders = new Map(); // board id -> { board, lists }: an order that has yet to be sent

/** Something changed here. */
export const touched = () => changes++;

/**
 * Run a change after the ones before it that are about the same notes, so those reach the server in the order they were
 * made; others don't wait for each other, as leaving the page drops what isn't sent yet. Without `ids` it is about
 * everything (boards and labels): it waits for all before it, and all after it wait.
 */
export function enqueue(job, ids) {
  busy++;
  const run = Promise.all([everything, ...(ids ? ids.map((id) => tails.get(id)) : tails.values())])
    .then(job)
    .finally(() => {
      busy--;
      if (!busy && stale) refresh();
    });
  const over = run.catch(() => {});
  if (ids) {
    ids.forEach((id) => tails.set(id, over));
    over.then(() => ids.forEach((id) => tails.get(id) === over && tails.delete(id)));
  } else {
    everything = over;
    tails.clear();
  }
  return run;
}

/** When nothing is on its way any more, or after a while. Resolves with whether all is saved. */
export async function saved(most = 8000) {
  const end = Date.now() + most;
  while (busy && Date.now() < end) {
    await Promise.race([Promise.all([everything, ...tails.values()]), new Promise((r) => setTimeout(r, end - Date.now()))]);
    await new Promise((r) => setTimeout(r)); // (what follows from a change starts now)
  }
  return !busy;
}

function sendOrder(board, lists) {
  touched();
  const known = Object.entries(lists).map(([c, ids]) => [c, ids.filter((id) => !state.drafts.has(id))]);
  const waiting = orders.has(board.id);
  orders.set(board.id, { board, lists: Object.fromEntries(known) });
  if (waiting) return; // goes along with the one that hasn't left yet
  enqueue(() => {
    const now = orders.get(board.id);
    orders.delete(board.id);
    return saveOrder(now.board, now.lists);
  }, [`order/${board.id}`]).catch(() => snack(t("Couldn't keep the order of the cards."), { quiet: true }));
}
/** Keep the order of the cards. */
export function keepOrder() {
  // (Before the board is there, its order isn't known: saving what shows would wipe it.)
  if (state.loaded) sendOrder(state.board, state.lists);
  else touched();
}
/** Change the order of cards on a board that may not be the one shown any more. edit(lists) changes them in place. */
export function reorder(board, edit) {
  if (board.id === state.board.id) {
    edit(state.lists);
    keepOrder();
    return;
  }
  const was = seen.get(board.id);
  if (!was) return;
  edit(was.order);
  sendOrder(board, was.order);
}

// ---- Loading ---------------------------------------------------------------------------------------------------------

const seen = new Map(); // board id -> { cards, hidden, order } as it was, to show at once when it is opened again
let stale = false;

function show(board, cards, lists, hidden) {
  // (The text of cards that show their checklist stays, or they would close for a moment; app.js fetches it again when
  // it changed.)
  const text = (c) => state.open.has(c.id) && pickText(state.cards.get(c.id));
  Object.assign(state, { board, cards: new Map(cards.map((c) => [c.id, { ...c, ...text(c) }])), lists, hidden, loaded: true });
  for (const d of state.drafts.values()) {
    if (d.board !== board.id || !lists[d.column]) continue;
    state.cards.set(d.card.id, d.card);
    lists[d.column].push(d.card.id);
  }
  for (const id of state.open) if (!state.cards.has(id)) state.open.delete(id);
}
const pickText = (card) => card?.base && { content: card.content, base: card.base };

let loading = 0;
/** Fetch the board (the one shown, or the one that was open last) and draw it. */
export async function load() {
  const mine = ++loading;
  const at = changes;
  stale = false;
  try {
    const first = !state.board;
    const [boards] = await Promise.all([readBoards(), first && view.load()]);
    if (mine !== loading) return;
    const board = boards.find((b) => b.id === (state.board?.id || view.value?.board)) || boards[0];
    if (first) {
      Object.assign(state, { boards, board, lists: arrange(board, [], null) });
      render(); // the columns, while the cards are on their way
    }
    const [order, { cards, total }] = await Promise.all([readOrder(board), readCards(board)]);
    if (mine !== loading) return;
    // Something changed here meanwhile: what came back is out of date already.
    if (at !== changes || busy || dragging()) {
      refresh();
      return;
    }
    state.boards = boards;
    // (Cards added while it was loading stay at the end, where they showed.)
    const added = state.loaded ? [] : Object.values(state.lists).flat().filter((id) => !Object.values(order || {}).flat().includes(id));
    show(board, cards, arrange(board, cards, { ...order, added }), Math.max(0, total - MAX_CARDS));
    if (added.some((id) => !state.drafts.has(id))) keepOrder();
    hideSnack({ kept: true });
    render();
  } catch (e) {
    if (mine !== loading) return;
    snack(e.code === 'consent_needed' ? t('Allow Kanban to use your notes to see the board.') : problem(e, t("Couldn't load the board.")), { action: { label: t('Try again'), run: load }, keep: !state.loaded });
  }
}

/** Load again, or as soon as what is going on now (a change being saved, a drag) is over. */
export function refresh() {
  if (!state.board) return;
  stale = busy > 0 || dragging() || document.visibilityState !== 'visible';
  if (!stale) load();
}
export const settled = () => stale && !busy && refresh();

/** Load the board, and keep up with what changes elsewhere. */
export function follow() {
  const soon = atMost(refresh, 3000); // (someone else's typing is a change every second)
  // Nothing to do for a change the board already shows: its own. (How the person organised someone else's note is no
  // change of the note, so its updated_at doesn't tell.)
  notes.onChange((list) => list.some((n) => state.cards.get(n.id)?.updated_at !== n.updated_at || state.cards.get(n.id).shared) && soon());
  addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  return load();
}

/** Show another board: as it was last seen at once, then as it is. */
export function openBoard(board) {
  if (board.id === state.board.id) return;
  touched();
  if (state.loaded) seen.set(state.board.id, { cards: [...state.cards.values()].filter((c) => !state.drafts.has(c.id)), hidden: state.hidden, order: state.lists });
  const was = seen.get(board.id);
  Object.assign(state, { board, cards: new Map(), lists: arrange(board, [], null), hidden: 0, loaded: false, open: new Set(), adding: null, renaming: null, filter: { text: '', hits: null, labels: new Set(), date: '' } });
  if (was) show(board, was.cards, arrange(board, was.cards, was.order), was.hidden);
  render({ fresh: true });
  view.set((now) => ({ ...now, board: board.id }));
  load();
}
