// What the module keeps for a person (the "storage" permission), and the notes of a board:
//
//   boards          the boards and their columns (board.js)
//   order/<board>   { column id: [note ids] }: the order cards were left in
//   view            { board, folded: { board id: [column ids] } }: what was open last
//
// Version 1 had one board and kept its order as three lists under "order". That key is only read, so going back to
// version 1 finds it as it was.
import { t, trouble } from 'notes-kit';
import { notes, storage } from 'notes-sdk';
import { arrange, checkBoards, FIRST, makeBoard } from './board.js';

const V1 = { id: FIRST, name: 'Board', columns: [{ id: 'todo', name: 'To do' }, { id: 'doing', name: 'Doing' }, { id: 'done', name: 'Done', done: true }] };
// More cards than this on one board aren't fetched; archiving finished ones is what keeps a board quick.
export const MAX_CARDS = 1000;
const PAGE = 200;

/** Change the boards: fn gets them as they are now on the server (another device may have changed them) and gives the
 *  new ones, or null to leave them. Resolves with what they are then. */
export async function changeBoards(fn) {
  for (let tries = 0; ; tries++) {
    const { value, updated_at: updatedAt } = await storage.entry('boards');
    const kept = checkBoards(value);
    const now = kept.length ? kept : [await firstBoard()];
    const next = fn(now) || now;
    if (next === kept) return kept;
    try {
      await storage.set('boards', next, { updatedAt });
      return next;
    } catch (e) {
      if (e.code !== 'conflict' || tries === 5) throw e; // (changed by another device just now: the same on those)
    }
  }
}
/** The person's boards, at least one. */
export const readBoards = () => changeBoards(() => null);
/** First time here: the board of version 1 if there was one (its labels are English), else one in the person's language. */
async function firstBoard() {
  const [order, { total }] = await Promise.all([storage.get('order'), notes.list({ label: V1.name, nested: true, limit: 1 })]);
  return order || total ? V1 : makeBoard(t('Board'), [t('To do'), t('Doing'), t('Done')], FIRST);
}
/** The id of the board that was open last, if any. */
export const lastBoard = () => storage.get('view').then((view) => view?.board);

export async function readOrder(board) {
  const kept = await storage.get(`order/${board.id}`);
  if (kept || board.id !== FIRST) return kept;
  const v1 = await storage.get('order');
  return Array.isArray(v1) ? Object.fromEntries(v1.map((ids, i) => [i, Array.isArray(ids) ? ids : []])) : null;
}
export const saveOrder = (board, lists) => storage.set(`order/${board.id}`, lists);

/** Drop what is left of boards that are gone. (Not when they go: that can be undone.) */
export async function tidy(boards) {
  const { items } = await storage.list('order/');
  await Promise.all(items.filter(({ key }) => !boards.some((b) => key === `order/${b.id}`)).map(({ key }) => storage.delete(key)));
}

/** The notes with a label of this board: { cards: [note], total }. */
export async function readCards(board) {
  const byId = new Map();
  let total = 0;
  for (let offset = 0; offset < MAX_CARDS; offset += PAGE) {
    const page = await notes.list({ label: board.name, nested: true, limit: PAGE, offset });
    page.notes.forEach((n) => byId.set(n.id, n));
    total = page.total;
    if (offset + PAGE >= total) break;
  }
  return { cards: [...byId.values()], total };
}

/** The cards of one column in order, for the side panel. */
export async function readColumn(board, column) {
  const [order, page] = await Promise.all([readOrder(board), notes.list({ label: `${board.name}/${column.name}`, nested: true, limit: PAGE })]);
  const byId = new Map(page.notes.map((n) => [n.id, n]));
  return arrange(board, page.notes, order)[column.id].map((id) => byId.get(id));
}

/** What to say when something didn't work. */
export function problem(e, otherwise) {
  const offline = t("Couldn't reach the server. Check your connection and try again.");
  // (What can't be saved is taken back here, not tried again by itself: so they have to.)
  return trouble(e, otherwise, { rate_limited: t('That was a lot of changes at once. Wait a minute and try again.'), network: offline, timeout: offline });
}
