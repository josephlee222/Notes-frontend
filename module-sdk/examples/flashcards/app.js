// The Flashcards page: loads the decks, shows one of its views (home.js, deck.js, stats.js), and studies.
import { createDeck } from './deck.js';
import { createStore } from './decks.js';
import { el, enter, isComposing, oncePerFrame } from './dom.js';
import { createHome } from './home.js';
import { bar, connect, notes, storage, ui } from './notes-sdk.js';
import { now } from './parts.js';
import { createSession, gather } from './session.js';
import { createStats } from './stats.js';
import { wake } from './speech.js';
import { startStudy } from './study.js';
import { closeMenu, hideSnack } from './ui.js';
import { setLanguage, t, tn, trouble } from './words.js';

const root = document.getElementById('root');
const MORE = 10; // new cards the last screen offers on top of today's

const drawSoon = oncePerFrame(() => draw());
const unsaved = () => store.problem && trouble(store.problem, t("Your answers aren't saved yet. Trying again…"));
const store = createStore({
  notes,
  storage,
  onChange: drawSoon,
  onState() {
    study?.unsaved(unsaved());
    drawSoon();
  },
});
let study = null; // the sitting on screen
let turn = 0; // which reading of cards for one that is: leaving ends it

/** What the views need. `opening` is the key of the button that was pressed to study, while the cards are being read. */
const ctx = { store, loaded: false, failed: null, opening: null, load, begin, go, openNote, draw: drawSoon };

// ---- Loading ---------------------------------------------------------------------------------------------------------

let loading = null;
let stale = false;
let again = 0;
let tries = 0;
async function load() {
  if (loading) {
    stale = true;
    return loading;
  }
  clearTimeout(again);
  stale = false;
  loading = store.load().then(
    (error) => {
      ctx.loaded = true;
      ctx.failed = null;
      return error;
    },
    (e) => (ctx.failed = e),
  );
  const error = await loading;
  loading = null;
  drawSoon();
  tries = error ? tries + 1 : 0;
  if (stale) load();
  else if (error) again = setTimeout(follow, error.code === 'rate_limited' ? 60_000 : Math.min(5_000 * 2 ** (tries - 1), 300_000));
  return undefined;
}

// Changes elsewhere can come every second while someone types, so follow them at most every 3 seconds, and not while
// studying.
let last = 0;
let soon = 0;
function follow() {
  soon ||= setTimeout(() => {
    soon = 0;
    if (study || document.visibilityState !== 'visible') return void (stale = true);
    last = Date.now();
    load();
  }, Math.max(0, last + 3000 - Date.now()));
}

// ---- Views -----------------------------------------------------------------------------------------------------------

const notice = el('div', { class: 'notice' });
const VIEWS = { home: createHome, deck: createDeck, stats: createStats };
let home = null; // kept, with a form being typed in and its place on the page
let homeAt = 0;
let view = null;

/** Show a view: { name: 'home' | 'stats' } or { name: 'deck', id, topic? }. way: -1 when it is further out. byItself: the
 *  view that was there has nothing left to show, so a message with Undo stays. */
function go(to, way = 1, { byItself = false } = {}) {
  if (view === home) homeAt = scrollY;
  view?.leave?.();
  closeMenu({ focus: false });
  if (!byItself) hideSnack();
  if (ctx.opening && !study) {
    // They changed their mind about studying while the cards were being read.
    turn++;
    ctx.opening = null;
  }
  const next = to.name === 'home' ? (home ||= createHome(ctx)) : VIEWS[to.name](ctx, to);
  const first = !view;
  view = next;
  if (study) return;
  show();
  scrollTo(0, view === home ? homeAt : 0);
  if (first) return;
  enter(view.node, way);
  focusTitle();
}
/** (For people who hear the page: the new view's name is said.) */
const focusTitle = () => root.querySelector('h1')?.focus({ preventScroll: true });

function show() {
  root.replaceChildren(notice, view.node);
  draw();
}

function draw() {
  if (study || !view) return;
  // Keep the focus where it is. (Not of a list that is open: drawing it again would close it.)
  const focus = root.contains(document.activeElement) ? document.activeElement?.dataset?.key : null;
  root.setAttribute('aria-busy', String(!ctx.loaded && !ctx.failed));
  const text = unsaved();
  notice.replaceChildren(...(text ? [el('p', { class: 'unsaved', role: 'status' }, text)] : []));
  view.draw();
  if (!study) bar.set({ ...view.bar(), back: view.back });
  if (focus && document.activeElement?.dataset?.key !== focus) root.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}

// ---- Studying --------------------------------------------------------------------------------------------------------

/**
 * Study some decks. key: which button it was; extra: new cards beyond today's; only: a Set of ask ids to stay with;
 * practice: ask them all without changing when they come back, as happens by itself when there is nothing to ask today.
 */
async function begin(decks, key, { extra = 0, only = null, practice = false } = {}) {
  if (ctx.opening) return;
  if (decks.some((d) => store.options(d).aloud === 'both')) wake(); // (an answer alone is read on the tap that shows it)
  ctx.opening = key;
  const mine = ++turn;
  draw();
  try {
    await store.refresh().catch(() => {}); // (Go on with what is here.)
    const at = now();
    const fresh = store.freshLeft + extra;
    const roomIn = (d) => (extra ? Infinity : store.freshFor(d));
    // Only read the notes that will be asked from. New cards are taken from the decks by turns.
    let room = fresh;
    const wanted =
      only || practice || key !== 'all'
        ? decks
        : decks.filter((d) => {
            const c = store.counts(d);
            const first = c.fresh > 0 && roomIn(d) > 0 && room-- > 0;
            return first || c.due || c.learning;
          });
    const open = (await store.open(wanted)).map((d) => ({ ...d, asks: only ? d.asks.filter((a) => only.has(a.id)) : d.asks, ...(extra && { fresh: Infinity }) }));
    if (mine !== turn) return;
    let cards = gather(open, { now: at, fresh, practice });
    // Nothing to ask today in a deck of one's own choice: practise it.
    const free = !practice && key !== 'all' && !cards.main.length && !cards.waiting.some((i) => i.card.due <= at + 1200);
    if (free) cards = gather(open, { now: at, practice: true });
    const session = createSession({ ...cards, practice: practice || free, keep: store.keep });
    const ending = () => {
      const left = only ? wanted.map((d) => store.countsOf(d, d.asks.filter((a) => only.has(a.id)))) : decks.map((d) => store.counts(d));
      const more = Math.min(MORE, left.reduce((n, c) => n + c.fresh, 0));
      const next = left.map((c) => c.next).filter(Boolean);
      const none = !decks.some((d, i) => left[i]?.fresh && store.freshFor(d));
      return {
        next: next.length ? Math.min(...next) : null,
        more: !session.practice && more && none ? { label: tn(more, 'Learn {n} more', 'Learn {n} more'), run: () => begin(decks, key, { extra: more, only }) } : null,
      };
    };
    study?.stop();
    document.body.classList.add('studying');
    const { title, depth = 0 } = view.bar();
    study = startStudy(root, { session, store, mixed: wanted.length > 1, title: key === 'all' ? t('Study') : depth ? title : decks[0].title || t('Untitled'), depth: depth + 1, onExit: leave, onOpen: openNote, ending });
    study.unsaved(unsaved());
    root.removeAttribute('aria-busy');
  } catch (e) {
    if (mine === turn) ui.toast(trouble(e, t("Couldn't open the cards. Try again.")));
  }
  if (mine !== turn) return;
  ctx.opening = null;
  if (!study) draw();
}

/** Going to a note takes this page away, and what wasn't sent by then is lost: wait for it, but not long. */
async function openNote(id) {
  if (store.unsaved) await Promise.race([store.flush(), new Promise((then) => setTimeout(then, 1500))]);
  ui.openNote(id);
}

function leave() {
  study?.stop();
  study = null;
  ctx.opening = null;
  turn++;
  document.body.classList.remove('studying');
  store.flush();
  show();
  enter(view.node, -1);
  focusTitle();
  if (stale) load();
}

// ---- Start -----------------------------------------------------------------------------------------------------------

connect()
  .then(({ language }) => {
    setLanguage(language);
    document.title = t('Flashcards');
    go({ name: 'home' });
    // (The note changes this page makes come back too, and so do changes to notes without cards: load() asks for the
    // list, and only reads what is different.)
    notes.onChange(follow);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') store.flush();
      else follow();
    });
    addEventListener('online', () => store.flush());
    // Escape goes back from a deck or the statistics.
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.repeat || isComposing(e) || study || view === home) return;
      view.back();
    });
    // The next card may be due by now.
    setInterval(drawSoon, 60_000);
    return load();
  })
  .catch(() => root.replaceChildren(el('div', { class: 'message' }, el('h2', null, 'Flashcards'), el('p', null, 'Open this page from the Notes app.'))));
