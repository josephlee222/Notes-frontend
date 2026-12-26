// The Flashcards page: what is due today, the decks (notes with cards in them), and studying them.
import { asks, deckText, fromText } from './cards.js';
import { createStore, streak } from './decks.js';
import { el, icon, isComposing, oncePerFrame } from './dom.js';
import { dayOf, dayStart } from './fsrs.js';
import { connect, notes, storage, ui } from './notes-sdk.js';
import { createSession, gather } from './session.js';
import { startStudy } from './study.js';
import { list, noneLeft, relative, setLanguage, t, tn, trouble, weekday } from './words.js';

const root = document.getElementById('root');
const LIMITS = [0, 5, 10, 20, 30, 50, 100, 9999];
const MORE = 10; // new cards the last screen offers on top of today's
const now = () => Date.now() / 1000;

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
let loaded = false;
let failed = null;
let study = null; // the sitting on screen
let opening = null; // the deck (or 'all') whose cards are being read
let turn = 0; // which reading that is: leaving ends it
let form = null; // the new deck's form while it is open
const seen = new Set(); // decks that were drawn already: only new ones move in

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
      loaded = true;
      failed = null;
      return error;
    },
    (e) => (failed = e),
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

// ---- Studying --------------------------------------------------------------------------------------------------------

const titleOf = (id) => store.get(id)?.title || t('Untitled');
const busyDecks = (decks) => decks.filter((d) => d.state === 'ready');

/** Study some decks; `extra` new cards beyond today's. A deck with nothing to ask today is practised instead. */
async function begin(decks, key, extra = 0) {
  if (opening) return;
  opening = key;
  const mine = ++turn;
  draw();
  try {
    await store.refresh().catch(() => {}); // (Go on with what is here.)
    const at = now();
    const fresh = store.freshLeft + extra;
    const practice = key !== 'all' && !decks.some((d) => ((c) => c.due || (fresh && c.fresh))(store.counts(d)));
    // Only read the notes that will be asked from. New cards are taken from the decks by turns.
    let room = fresh;
    const wanted = practice
      ? decks
      : decks.filter((d) => {
          const c = store.counts(d);
          const first = c.fresh > 0 && room-- > 0;
          return first || c.due || c.learning;
        });
    const session = createSession({ ...gather(await store.open(wanted), { now: at, fresh, practice }), practice });
    if (mine !== turn) return;
    const ending = () => {
      const more = Math.min(MORE, decks.reduce((n, d) => n + store.counts(d).fresh, 0));
      const next = decks.map((d) => store.counts(d).next).filter(Boolean);
      return {
        next: next.length ? Math.min(...next) : null,
        more: !practice && more && !store.freshLeft ? { label: tn(more, 'Learn {n} more', 'Learn {n} more'), run: () => begin(decks, key, more) } : null,
      };
    };
    study?.stop();
    document.body.classList.add('studying');
    study = startStudy(root, { session, store, titleOf, scriptOf: (id) => store.get(id)?.script, mixed: wanted.length > 1, onExit: leave, onOpen: openNote, ending });
    study.unsaved(unsaved());
    root.removeAttribute('aria-busy');
  } catch (e) {
    if (mine === turn) ui.toast(trouble(e, t("Couldn't open the cards. Try again.")));
  }
  if (mine !== turn) return;
  opening = null;
  if (!study) draw();
}

/** Going to a note takes this page away, and what wasn't sent by then is lost: wait for it, but not long. */
async function openNote(id) {
  if (store.unsaved) await Promise.race([store.flush(), new Promise((go) => setTimeout(go, 1500))]);
  ui.openNote(id);
}

function leave() {
  study?.stop();
  study = null;
  opening = null;
  turn++;
  document.body.classList.remove('studying');
  store.flush();
  draw();
  root.querySelector('h1')?.focus({ preventScroll: true });
  if (stale) load();
}

// ---- Drawing the page ------------------------------------------------------------------------------------------------

// (Parts of their own, so drawing one again doesn't disturb a form being typed in.)
const parts = { notice: el('div'), today: el('div'), toolbar: el('div'), form: el('div'), decks: el('div'), limit: el('div') };

function draw() {
  if (study) return;
  if (!parts.today.isConnected) root.replaceChildren(...Object.values(parts));
  // Keep the focus where it is.
  const focus = document.activeElement?.dataset?.key;
  const fill = (part, ...nodes) => part.replaceChildren(...nodes.filter(Boolean));
  const decks = store.list();
  root.setAttribute('aria-busy', String(!loaded && !failed));
  if (failed && !loaded) {
    fill(parts.today, message(t("Couldn't load your cards."), trouble(failed, t('Check the connection and try again.')), el('button', { class: 'button primary', type: 'button', onclick: load }, t('Try again'))));
    for (const p of [parts.toolbar, parts.decks, parts.limit]) fill(p);
    return;
  }
  fill(parts.notice, unsaved() && el('p', { class: 'unsaved', role: 'status' }, unsaved()));
  fill(parts.today, today(decks));
  fill(parts.toolbar, toolbar(decks));
  if (parts.form.firstChild !== (form || null)) fill(parts.form, form);
  fill(parts.decks, decks.length ? el('ul', { class: 'decks' }, decks.map(deckCard)) : loaded ? firstDeck() : skeletons());
  // (Not drawn again while it is open: that would close the list.)
  if (focus !== 'limit') fill(parts.limit, loaded && decks.length > 0 && dailyLimit());
  if (focus) root.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}

// (Moves in when it first appears, not every time it is drawn.)
const message = (title, text, ...more) => el('section', { class: messageClass() }, el('h2', null, title), el('p', null, text), ...more);
const messageClass = () => `message${root.querySelector('.message') ? '' : ' in'}`;
const skeletons = () => el('ul', { class: 'decks', 'aria-hidden': 'true' }, [0, 1, 2].map(() => el('li', { class: 'skeleton deck-skeleton' })));

/** What is due, and the week so far. */
function today(decks) {
  const counts = busyDecks(decks).map(store.counts);
  const sum = (key) => counts.reduce((n, c) => n + c[key], 0);
  const due = sum('due');
  const fresh = Math.min(sum('fresh'), store.freshLeft);
  const next = counts.map((c) => c.next).filter(Boolean);
  const wait = !loaded && !(due + fresh);
  const title = wait
    ? el('span', { class: 'skeleton line' })
    : due + fresh
      ? tn(due + fresh, '{n} card to study', '{n} cards to study')
      : decks.length
        ? t('All done for today')
        : t('Learn with flashcards');
  const text = wait
    ? el('span', { class: 'skeleton line short' })
    : due + fresh
      ? list([due && t('{n} due', { n: due }), fresh && t('{n} new', { n: fresh })])
      : next.length
        ? t('Next cards {when}', { when: relative(Math.min(...next), now()) })
        : decks.length
          ? ''
          : t('Write cards in any note and study them here.');
  return el(
    'section',
    { class: 'today' },
    el('div', { class: 'today-text' }, el('h1', { tabIndex: -1 }, title), el('p', null, text)),
    due + fresh > 0 &&
      el('button', { class: 'button primary big', type: 'button', 'data-key': 'all', disabled: !!opening, onclick: () => begin(busyDecks(store.list()), 'all') }, opening === 'all' ? spinner() : icon('play'), t('Study now')),
    week(),
  );
}

/** The last seven days, and how many in a row. */
function week() {
  const at = now();
  const row = streak(store.days, at);
  if (!Object.keys(store.days).length) return null;
  const days = Array.from({ length: 7 }, (_, i) => dayStart(at, i - 6) + 3600);
  return el(
    'div',
    { class: 'week' },
    el('div', { class: 'week-days', 'aria-hidden': 'true' }, days.map((d, i) => el('span', { class: `${store.days[dayOf(d)] ? 'on' : ''}${i === 6 ? ' now' : ''}` }, weekday(d)))),
    el('p', null, row ? tn(row, '{n} day in a row', '{n} days in a row') : t('Study today to start a new row')),
  );
}

function toolbar(decks) {
  if (!loaded || !decks.length) return null;
  return el(
    'header',
    { class: 'toolbar' },
    el('h2', null, t('Decks')),
    !form && el('button', { class: 'button tonal', type: 'button', 'data-key': 'new', onclick: openForm }, icon('add'), t('New deck')),
  );
}

/** How many new cards may start in a day, in all decks together. */
function dailyLimit() {
  const limit = store.newPerDay;
  const choices = LIMITS.includes(limit) ? LIMITS : [...LIMITS, limit].sort((a, b) => a - b);
  return el(
    'label',
    { class: 'limit' },
    el('span', null, t('New cards a day')),
    el(
      'span',
      { class: 'select' },
      el(
        'select',
        { 'data-key': 'limit', onchange: (e) => store.setNewPerDay(Number(e.target.value)) },
        choices.map((n) => el('option', { value: String(n), selected: n === limit }, n === 0 ? t('None') : n >= 9999 ? t('No limit') : String(n))),
      ),
      icon('down'),
    ),
  );
}

function deckCard(deck) {
  const c = store.counts(deck);
  const fresh = Math.min(c.fresh, store.freshLeft);
  const isNew = !seen.has(deck.id);
  seen.add(deck.id);
  const title = deck.title || t('Untitled');
  const open = el('button', { class: 'icon-button', type: 'button', 'data-key': `open ${deck.id}`, 'aria-label': t('Open the note {title}', { title }), title: t('Open note'), onclick: () => openNote(deck.id) }, icon('note'));
  const head = el('div', { class: 'deck-head' }, el('h3', { class: deck.title ? '' : 'untitled' }, title), open);
  const box = (...rest) => el('li', { class: `deck${isNew ? ' in' : ''}`, 'data-deck': deck.id }, head, ...rest);
  if (deck.state === 'loading') return box(el('span', { class: 'skeleton line short' }));
  if (deck.state === 'failed') return box(el('p', { class: 'deck-text' }, trouble(deck.error, t("Couldn't read this note. Trying again…"))));
  if (!c.total) return box(el('p', { class: 'deck-text' }, t('No cards yet. Open the note and write one on each line of its Flashcards block, like this:'), ' ', el('code', null, t('question :: answer'))));
  const something = c.due + fresh > 0;
  const key = `study ${deck.id}`;
  return box(
    el('p', { class: 'deck-text' }, list([tn(c.total, '{n} card', '{n} cards'), c.learnt && t('{n} learnt', { n: c.learnt })])),
    el('div', { class: 'meter', 'aria-hidden': 'true' }, el('i', { style: `width:${(c.learnt / c.total) * 100}%` }), el('i', { class: 'learning', style: `width:${(c.learning / c.total) * 100}%` })),
    el(
      'div',
      { class: 'deck-foot' },
      el(
        'div',
        { class: 'chips' },
        c.due > 0 && el('span', { class: 'chip due' }, t('{n} due', { n: c.due })),
        fresh > 0 && el('span', { class: 'chip' }, t('{n} new', { n: fresh })),
        !something && el('span', { class: 'later' }, c.next ? t('Next {when}', { when: relative(c.next, now()) }) : noneLeft(store.newPerDay)),
      ),
      el(
        'button',
        { class: `button ${something ? 'tonal' : 'text'}`, type: 'button', 'data-key': key, disabled: !!opening, 'aria-label': something ? t('Study {title}', { title }) : t('Practise {title}', { title }), onclick: () => begin([deck], key) },
        opening === key && spinner(),
        something ? t('Study') : t('Practise'),
      ),
    ),
  );
}

const spinner = () => el('span', { class: 'spinner', 'aria-hidden': 'true' });

const example = () => t('bonjour :: hello\nle chat ::: the cat');

function firstDeck() {
  if (form) return null;
  return el(
    'section',
    { class: messageClass() },
    el('pre', { class: 'example', 'aria-hidden': 'true' }, example()),
    el('p', null, t('Every line is a card. With three colons it is asked both ways. You can also add a Flashcards block to a note you have: in the editor, choose Insert.')),
    el('button', { class: 'button primary', type: 'button', 'data-key': 'new', onclick: openForm }, icon('add'), t('New deck')),
  );
}

// ---- A new deck ------------------------------------------------------------------------------------------------------

function openForm() {
  const name = el('input', { class: 'field', type: 'text', maxLength: 200, placeholder: t('Name, like French words'), 'aria-label': t('Name') });
  const text = el('textarea', { class: 'field', rows: 6, placeholder: example(), 'aria-label': t('Cards, one on each line'), spellcheck: 'false' });
  const found = el('p', { class: 'found', role: 'status' });
  const create = el('button', { class: 'button primary', type: 'submit' }, t('Create'));
  const close = () => {
    form = null;
    draw();
    root.querySelector('[data-key="new"]')?.focus();
  };
  const read = () => fromText(text.value);
  const count = () => {
    const { cards, odd } = read();
    create.disabled = !cards.length && !name.value.trim();
    found.textContent = !text.value.trim()
      ? t('One card on each line: question :: answer. You can also paste two columns from a spreadsheet.')
      : list([tn(asks(cards).length, '{n} card', '{n} cards'), odd.length && tn(odd.length, '{n} line has no “::” yet', '{n} lines have no “::” yet')]);
  };
  name.oninput = text.oninput = count;
  name.onkeydown = (e) => {
    if (e.key !== 'Enter' || isComposing(e)) return;
    e.preventDefault();
    text.focus();
  };
  const fields = el('fieldset', null, name, text, found, el('div', { class: 'form-foot' }, el('button', { class: 'button text', type: 'button', onclick: close }, t('Cancel')), create));
  form = el(
    'form',
    {
      class: 'new-deck',
      'aria-label': t('New deck'),
      onkeydown: (e) => {
        if (isComposing(e)) return;
        if (e.key === 'Escape') close();
        else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !create.disabled) form.requestSubmit();
      },
      onsubmit: async (e) => {
        e.preventDefault();
        if (create.disabled || fields.disabled) return;
        const made = read();
        fields.disabled = true; // (nothing typed now would go along)
        try {
          const note = await notes.create({ title: name.value.trim() || t('Flashcards'), content: deckText(made) });
          form = null;
          await load();
          if (!made.cards.length) ui.openNote(note.id);
        } catch (err) {
          ui.toast(trouble(err, t("Couldn't create the deck. Try again.")));
          fields.disabled = false;
          create.disabled = false;
          text.focus();
        }
      },
    },
    fields,
  );
  count();
  draw();
  name.focus();
}

// ---- Start -----------------------------------------------------------------------------------------------------------

connect()
  .then(({ language }) => {
    setLanguage(language);
    document.title = t('Flashcards');
    draw();
    // (The note changes this page makes come back too, and so do changes to notes without cards: load() asks for the
    // list, and only reads what is different.)
    notes.onChange(follow);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') store.flush();
      else follow();
    });
    addEventListener('online', () => store.flush());
    // The next card may be due by now.
    setInterval(() => !form && drawSoon(), 60_000);
    return load();
  })
  .catch(() => root.replaceChildren(message('Flashcards', 'Open this page from the Notes app.')));
