// The Sticker board page: which boards there are, the open one, and what the app bar shows of it.
import { createBoard } from './board.js';
import { askName, confirm } from './dialog.js';
import { el, ICONS, oncePerFrame } from './dom.js';
import { setLanguage, t, trouble } from './i18n.js';
import { bar, connect, onTheme, storage, theme, ui } from './notes-sdk.js';
import { createPage } from './page.js';
import { pictureOf } from './picture.js';
import { snack } from './snack.js';
import { createList, newId } from './store.js';
import { measureAgain, WRITING } from './writing.js';

/** The board that everyone has; it is only kept once there is something to keep of it. */
const FIRST = 'first';
const root = document.getElementById('root');
const notice = el('div', { class: 'notice', role: 'status' });
const dark = () => theme()?.mode === 'dark';

const opened = new Map(); // id -> { list, board }: kept while the page is here, so that everything gets saved
let page = null;
let current = null; // the id of the open board
let view = { board: null, recent: [] };
let viewTimer = 0;
let failed = null; // why something couldn't be read
const unsaved = new Map(); // the key of a list -> why it couldn't be saved
let again = 0;
let tries = 0;
let above = 0; // how high the notice is, in pixels
let saving = false; // a picture of the board is being made

const boards = createList({ storage, key: 'boards', onChange: () => boardsChanged(), onState: saved('boards') });

// ---- Boards ----------------------------------------------------------------------------------------------------------------

/** [{ id, name }], the oldest first. */
function allBoards() {
  const list = boards.all.map(([id, b]) => ({ id, name: String(b.name || ''), made: b.made || 0 })).sort((a, b) => a.made - b.made || (a.id < b.id ? -1 : 1));
  return list.length ? list : [{ id: FIRST, name: '', made: 0 }];
}
const nameOf = (id) => allBoards().find((b) => b.id === id)?.name || t('My board');

function openBoard(id) {
  if (!opened.has(id)) {
    const it = {};
    // (Another one may have its name by now, when this one was deleted.)
    const isOpen = () => current === id && opened.get(id) === it;
    it.list = createList({
      storage,
      key: `b:${id}`,
      onState: saved(`b:${id}`),
      onChange(ids) {
        if (isOpen()) page.update(ids);
      },
    });
    it.board = createBoard({
      id,
      list: it.list,
      settle: (item) => page.photos.settled(item, it.board),
      onChange(ids, how) {
        if (!isOpen()) return;
        if (ids.length) enlist(id);
        page.update(ids, how);
      },
    });
    opened.set(id, it);
  }
  return opened.get(id);
}
/** The first thing on the first board makes it one of the list, once it is known what is in that. */
const unlisted = new Set();
function enlist(id) {
  if (boards.get(id)) return;
  if (boards.ready) boards.set({ [id]: { name: '', made: Date.now() } });
  else unlisted.add(id);
}
function enlistAll() {
  const missing = [...unlisted].filter((id) => !boards.get(id));
  unlisted.clear();
  if (missing.length) boards.set(Object.fromEntries(missing.map((id) => [id, { name: '', made: Date.now() }])));
}
function show(id) {
  if (current === id) return;
  current = id;
  const { list, board } = openBoard(id);
  page.open(board, list.ready);
  document.title = nameOf(id);
  remember({ board: id });
  drawBar();
  if (boards.ready) load();
}
async function newBoard() {
  const name = await askName({ title: t('New board'), ok: t('Create') });
  if (!name) return;
  const id = newId();
  const { list } = openBoard(id);
  list.ready = true; // (nothing can be there yet)
  // (The first board may not have been kept so far. It stays one of the list.)
  const first = boards.all.length || !boards.ready ? {} : { [FIRST]: { name: '', made: Date.now() - 1 } };
  boards.set({ ...first, [id]: { name, made: Date.now() } });
  show(id);
}
async function renameBoard() {
  const id = current;
  const name = await askName({ title: t('Rename the board'), value: nameOf(id), ok: t('Save') });
  if (!name) return;
  boards.set({ [id]: { made: Date.now(), ...boards.get(id), name } });
  drawBar();
}
async function deleteBoard() {
  const id = current;
  const name = nameOf(id);
  const { list, board } = opened.get(id);
  // (Nothing to ask about when it is known that nothing is on it.)
  if (!(list.ready && !board.items.length) && !(await confirm({ title: t('Delete “{name}”?', { name }), text: t('Everything on it goes with it, on all your devices.'), ok: t('Delete'), danger: true }))) return;
  if (current !== id) return;
  forget(id);
  try {
    await list.close(); // (a save that is on its way would bring it back)
    await storage.delete(`b:${id}`);
    boards.set({ [id]: null });
    unsaved.delete(`b:${id}`);
    flush(); // (there may be room for the others now)
    snack(t('{name} was deleted', { name }));
  } catch (e) {
    snack(trouble(e, t('The board could not be deleted.')));
  }
  current = null;
  show(allBoards()[0].id);
}
function forget(id) {
  page.photos.leftAlone(opened.get(id).board);
  opened.delete(id);
}
/** Boards came or went on another device. */
function boardsChanged() {
  enlistAll();
  if (page && current && !allBoards().some((b) => b.id === current)) show(allBoards()[0].id);
  for (const [id, { list }] of opened) {
    if (id === current || !boards.gone(id)) continue;
    forget(id);
    unsaved.delete(`b:${id}`);
    list.close();
  }
  drawBar();
}
/** What was left of boards that were deleted. */
async function clearUp() {
  const { items } = await storage.list('b:');
  const known = new Set(allBoards().map((b) => `b:${b.id}`));
  // (Only of those that are known to be deleted: another may be so new that this device hasn't heard of it.)
  for (const { key } of items) if (!known.has(key) && boards.gone(key.slice(2))) await storage.delete(key);
}

/** What was open and used last, on whichever device. */
function remember(what) {
  view = { ...view, ...what };
  clearTimeout(viewTimer);
  viewTimer = setTimeout(keepView, 2_000);
}
function keepView() {
  clearTimeout(viewTimer);
  if (!viewTimer) return;
  viewTimer = 0;
  storage.set('view', view).catch(() => {});
}

/** Photos that were uploaded after the page was left, at that time. */
async function bring(id, things, at) {
  if (boards.gone(id) || (id !== FIRST && !boards.get(id))) return;
  const { list, board } = openBoard(id);
  await list.look();
  // (Not what is there already, or was taken away since. One that was thrown away and brought back before is gone as far as the server knows.)
  const fresh = Object.entries(things).filter(([key]) => !list.get(key) && !list.gone(key, at));
  if (!fresh.length) return;
  enlist(id);
  board.bring(Object.fromEntries(fresh));
}

// ---- The app bar -------------------------------------------------------------------------------------------------------------

/** On a phone the bar shows three buttons: the picture is in the menu there. */
const roomy = matchMedia('(min-width: 480px)');
const drawBar = oncePerFrame(() => {
  if (!page || !current) return;
  const { board } = page;
  const steps = [
    { id: 'undo', icon: ICONS.undo, label: t('Undo'), onPress: page.undo, disabled: !board.canUndo, stay: true },
    { id: 'redo', icon: ICONS.redo, label: t('Redo'), onPress: page.redo, disabled: !board.canRedo, stay: true },
  ];
  if (page.drawing) bar.set({ title: t('Drawing'), depth: 1, back: page.stopDrawing, actions: steps });
  else {
    const list = allBoards();
    const picture = { icon: ICONS.save, label: t('Save as a picture'), disabled: saving || !board.items.length };
    bar.set({
      title: nameOf(current),
      menuLabel: t('Boards'),
      menu: [...list.map((b) => ({ label: b.name || t('My board'), checked: b.id === current, onPick: () => show(b.id) })), { divider: true }, { label: t('New board…'), icon: ICONS.add, onPick: newBoard }],
      actions: [
        ...steps,
        ...(roomy.matches ? [{ id: 'save', ...picture, onPress: savePicture }] : []),
        {
          id: 'board',
          icon: ICONS.more,
          label: t('This board'),
          menu: [
            { label: t('Paper…'), icon: ICONS.paper, onPick: page.papers },
            ...(roomy.matches ? [] : [{ ...picture, onPick: savePicture }]),
            { label: t('Rename…'), icon: ICONS.rename, onPick: renameBoard },
            { label: t('Delete…'), icon: ICONS.delete, danger: true, onPick: deleteBoard },
          ],
        },
      ],
    });
  }
  drawNotice();
});
function drawNotice() {
  let text = '';
  if (failed) text = trouble(failed, t("Your board can't be read right now. Trying again…"));
  else if (unsaved.size) text = trouble([...unsaved.values()].at(-1), t("Your last changes aren't saved yet. Trying again…"));
  else if (page.photos.stuck) text = t("A photo isn't uploaded yet. Trying again…");
  else if (page.photos.slow) text = t('Uploading photos…');
  if (notice.textContent === text) return;
  notice.replaceChildren(...(text ? [el('p', null, text)] : []));
  above = text ? notice.offsetHeight + 12 : 0;
  page.redraw(); // (the buttons of a thing stay clear of it)
}
/** Whether a list was saved the last time: its onState (store.js). */
function saved(key) {
  return (error) => {
    unsaved.delete(key);
    if (error) unsaved.set(key, error);
    drawBar();
  };
}

async function savePicture() {
  if (saving) return;
  saving = true;
  drawBar();
  try {
    const { blob, missing } = await pictureOf(page.board.items, page.paper);
    const name = `${nameOf(current)}.${blob.type === 'image/png' ? 'png' : 'jpg'}`;
    const { saved: kept, shared } = await ui.saveFile(blob, name);
    if (missing) snack(t('Some photos could not be put in the picture.'));
    else if (kept && !shared) snack(t('The picture was saved.')); // (where it was sent to, the person knows best)
  } catch (e) {
    snack(trouble(e, t('The picture could not be made.')));
  }
  saving = false;
  drawBar();
}

// ---- Reading -----------------------------------------------------------------------------------------------------------------

let found = false; // whether the photos from last time were looked for
async function load({ fresh = false } = {}) {
  clearTimeout(again);
  const id = current;
  try {
    const { list } = opened.get(id);
    await Promise.all([boards.look({ again: fresh }), list.look({ again: fresh })]);
    failed = null;
    tries = 0;
    enlistAll();
    if (current === id) page.ready();
    if (!found) {
      found = true;
      page.photos.find(bring).catch(() => (found = false)); // (the next look tries again)
    }
  } catch (e) {
    failed = e;
    clearTimeout(again);
    again = setTimeout(load, e.code === 'rate_limited' ? 60_000 : Math.min(3_000 * 2 ** tries++, 60_000));
  }
  drawBar();
}
function flush(how) {
  boards.flush(how);
  for (const { list } of opened.values()) list.flush(how);
  keepView();
}

// ---- Start -------------------------------------------------------------------------------------------------------------------

async function start() {
  const { language } = await connect();
  setLanguage(language);
  document.title = t('Sticker board');
  // What the first look at the board needs, all at once.
  const [kept] = await Promise.all([storage.get('view', null).catch(() => null), boards.look().catch(() => {})]);
  if (Array.isArray(kept?.recent)) view = { board: kept.board, recent: kept.recent.filter((r) => r && typeof r.name === 'string') };
  page = createPage({ dark, recent: { get: () => view.recent, set: (recent) => remember({ recent }) }, onChange: drawBar, top: () => above });
  root.replaceWith(page.node);
  document.body.append(notice);
  const list = allBoards();
  current = list.find((b) => b.id === view.board)?.id || list[0].id;
  page.open(openBoard(current).board, false);
  document.title = nameOf(current);
  drawBar();

  onTheme(() => page.restyle());
  roomy.addEventListener('change', drawBar);
  document.fonts?.load(`${WRITING.weight} ${WRITING.size}px Mali`, 'Aa').then(() => {
    measureAgain();
    page.remeasure();
  }, () => {});
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') load();
    else flush({ now: true });
  });
  // (A window can be in sight all the time while someone goes on with the board on their phone.)
  for (const back of ['focus', 'pointerenter']) (back === 'focus' ? window : page.node).addEventListener(back, () => load());
  // Closing the window is the end of what is still waiting for its turn to be saved. Before that the mouse leaves the page, or a hand goes
  // to the keys.
  document.documentElement.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && flush());
  addEventListener('blur', () => flush());
  addEventListener('keydown', (e) => ['Control', 'Meta'].includes(e.key) && !e.repeat && flush());
  addEventListener('pagehide', () => {
    flush({ now: true });
    page.photos.leave();
  });
  addEventListener('online', () => {
    flush();
    page.photos.again();
    load();
  });
  await load();
  if (!boards.ready) return;
  clearUp().catch(() => {});
}
start().catch(() => root.replaceChildren(el('div', { class: 'message' }, el('h2', null, 'Sticker board'), el('p', null, 'Open this page from the Notes app.'))));
