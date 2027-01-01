// The side panel: the open note's tables, each with buttons that make it calculate, draw a chart of it or turn it back into
// a plain one (mdtables.js does that to the text), and under them a cheat sheet of formulas.
import { animate, copyText, h, icon, place, rich } from './dom.js';
import { letterOf } from './formula.js';
import { compareText, speak, t, tn } from './i18n.js';
import { guide, replaceTable, SAMPLE, tableNow, tablesIn, toBlock, toPlain } from './mdtables.js';
import { connect, notes, onContext, ui } from './notes-sdk.js';
import { compute, order, parse, sortOf } from './sheet.js';
import { button } from './ui.js';

const FEW = 6; // tables that show at first
const [ROWS, COLUMNS] = [4, 4]; // how much of each
const LONGEST = 100_000; // letters in a block the app still changes
const PAUSE = 2000; // ms between two looks at the same note, which changes all the time while someone types

const root = document.getElementById('root');
const say = (text) => ui.toast(text).catch(() => {});

let latest = null; // the open note as the app last told of it: { id, permission, updated_at }
let open = null; // what is known of it, see load()
let again = 0;
let late = 0;

// ---- The note --------------------------------------------------------------------------------------------------------

/** Read the note, now or as soon as it is worth it. A note that is open already keeps showing meanwhile. */
async function load(now) {
  latest = now;
  clearTimeout(again);
  if (now.id !== open?.id) {
    open = {
      id: now.id,
      note: null, // as last read or saved
      waiting: [], // changes that aren't in it yet, oldest first (commit)
      done: [], // what was made of its tables here, to take it back
      most: FEW,
      problem: null,
      tries: 0,
      at: 0, // when it was read
    };
    wait();
  }
  const mine = open;
  mine.permission = now.permission;
  if (mine.note) draw();
  // (Our own change coming back.)
  if (mine.note?.updated_at === now.updated_at && !mine.problem) return;
  if (mine.reading) return void (mine.stale = true);
  const soon = mine.at + PAUSE - Date.now();
  if (soon > 0) return void (again = setTimeout(() => load(latest), soon));
  mine.reading = true;
  mine.stale = false;
  let pause = 0;
  try {
    take(mine, await notes.get(mine.id));
    mine.problem = null;
    mine.tries = 0;
    mine.at = Date.now();
  } catch (error) {
    mine.problem = error;
    pause = error.code === 'locked' ? 0 : error.code === 'rate_limited' ? 60_000 : Math.min(5000 * 2 ** mine.tries++, 300_000);
  }
  mine.reading = false;
  if (mine !== open) return;
  draw();
  if (mine.problem ? pause : mine.stale) again = setTimeout(() => load(latest), pause);
}
/** The note as the server has it, unless a newer one is here already. */
function take(mine, note) {
  if (!mine.note || !(Date.parse(note.updated_at) < Date.parse(mine.note.updated_at))) mine.note = note;
}

/** Its text with every change made here in it, also those on their way. */
const textOf = (mine) => mine.waiting.reduce((content, { edit }) => edit(content) ?? content, mine.note.content);

/** Change the note's text: edit(content) gives the new one, or null when it can't be done any more. Shows at once. */
function commit(change) {
  open.waiting.push(change);
  draw();
  if (!open.saving) save(open);
}
async function save(mine) {
  mine.saving = true;
  while (mine.waiting.length) {
    const [change] = mine.waiting;
    let error = null;
    try {
      const saved = await notes.change(mine.note, (note) => {
        const content = change.edit(note.content);
        error = content == null ? { code: 'gone' } : null;
        return error ? null : { content };
      });
      take(mine, saved);
    } catch (e) {
      error = e;
      if (e.data?.note) take(mine, e.data.note);
    }
    mine.waiting.shift();
    if (!error) continue;
    change.lost();
    say(trouble(error));
  }
  mine.saving = false;
  if (mine !== open) return;
  draw();
  load(latest);
}
function trouble({ code }) {
  switch (code) {
    case 'gone':
      return t('The table was changed or deleted meanwhile, so it stays as it is.');
    case 'rate_limited':
      return t('That was a lot of changes at once. Wait a minute and try again.');
    case 'read_only':
      return t('You can only view this note.');
    default:
      return t('Couldn’t change the note. Try again.');
  }
}

// ---- What a table can become -----------------------------------------------------------------------------------------

const words = () => ({ yes: t('Yes'), no: t('No'), compareText });
const WAYS = {
  sums: { make: (table) => toBlock(table), icon: 'calculate', label: () => t('Let it calculate') },
  chart: { make: (table) => toBlock(table, { chart: true }), icon: 'chart', label: () => t('Add a chart') },
  plain: { make: (table) => toPlain(table, words()), icon: 'table', label: () => t('Make it a plain table') },
};
/** What was done, in words. */
function doneText({ way, text, was }) {
  if (way === 'chart') return t('This table has a chart now. You can change how it looks right there in the note.');
  if (way === 'sums' && text.includes('=sum')) return t('This table calculates now, and its last row adds up by itself.');
  if (way === 'sums') return t('This table calculates now. Start a cell with = for a formula, or press a column’s name for a total.');
  const { lost } = look(was);
  return [t('A plain table again, with the results filled in.'), lost && tn(lost, 'One cell had no result and says “?”.', '{n} cells had no result and say “?”.')].filter(Boolean).join(' ');
}

function turn(table, way) {
  const step = { way };
  open.done.push(step);
  const { done } = open;
  commit({
    edit(content) {
      const was = tableNow(content, table);
      const text = was && WAYS[way].make(was);
      const next = text ? replaceTable(content, was, text) : null;
      if (next != null) Object.assign(step, { was, text, before: content, after: next, start: next.indexOf(text, was.start) });
      return next;
    },
    lost: () => done.splice(done.indexOf(step), 1),
  });
}
/** Put a table back the way it was. */
function undo(table, step) {
  const { done } = open;
  done.splice(done.indexOf(step), 1);
  commit({
    // (The whole text, when nothing else changed since: with the empty lines as they were, too.)
    edit: (content) => (content === step.after && table.start === step.start ? step.before : replaceTable(content, table, step.was.text)),
    lost: () => done.push(step),
  });
}

/** What there is to see of a table: { names, rows, foot, columns, count, numbers, right, lost, chart, big, empty }. right: which
 *  columns stand at the right; numbers: whether there are any. */
const looks = new Map();
function look({ text, cells, code }) {
  if (looks.has(text)) return looks.get(text);
  const sheet = parse(code ?? text);
  const big = sheet.big || text.length > LONGEST;
  const grid = sheet.head && !big ? compute(sheet, words()) : null;
  const plain = (row) => row.map((text) => ({ text }));
  let rows;
  if (cells) rows = cells.slice(1, ROWS + 2).map(plain);
  else if (grid) rows = order(grid, sortOf(sheet), compareText).slice(0, ROWS + 1).map((i) => grid.rows[i]);
  else rows = sheet.rows.slice(0, ROWS + 1).map((row) => plain(row.cells));
  const seen = {
    names: cells?.[0] || sheet.head?.cells.map((c) => c.name) || [],
    rows,
    foot: (!cells && grid?.foot.slice(0, 1)) || [],
    columns: sheet.width,
    count: cells ? cells.length - 1 : sheet.rows.length + sheet.foot.length,
    numbers: !!grid?.cols.some((col) => col.kind === 'number'),
    right: grid?.cols.map((col, c) => c > 0 && col.kind === 'number') || [],
    lost: cells || !grid ? 0 : [...grid.rows, ...grid.foot].flat().filter((c) => c.error).length,
    chart: !!sheet.settings.chart,
    big,
    empty: !sheet.head,
  };
  looks.set(text, seen);
  return seen;
}

// ---- Drawing the tables ----------------------------------------------------------------------------------------------

let cards = []; // one for each table that shows, see makeCard()
const heading = h('h2', { id: 'tables' });
const jump = button('', { class: 'jump', onclick: () => goTo(cheats.querySelector('h2')) });
const about = h('p', { class: 'muted' });
const list = h('ul', { class: 'cards', 'aria-labelledby': 'tables' });
const more = button('', { class: 'plain', onclick: () => showMore() });
const status = h('p', { class: 'sr', role: 'status' });
const tables = h('section', {}, h('header', {}, heading, jump), about, list, more);
const start = h('section', { class: 'start' });
const problem = h('p', { class: 'muted' });
let cheats = null; // made once the language is known

/** The note is on its way: what shows can't be pressed any more, and goes when it takes long. */
function wait() {
  clearTimeout(late);
  tables.inert = true;
  late = setTimeout(() => {
    cards = [];
    steady(() => place(root, [h('div', { class: 'skeletons', 'aria-hidden': 'true' }, h('div'), h('div')), cheats.isConnected && cheats]));
  }, 300);
}

function draw() {
  const { note, permission, most } = open;
  if (!note && !open.problem) return;
  clearTimeout(late);
  tables.inert = false;
  steady(() => {
    if (!note) {
      cards = [];
      problem.textContent = open.problem.code === 'locked' ? t('This note is locked.') : t('Couldn’t read this note. Trying again…');
      place(root, [problem, cheats]);
      return;
    }
    const all = tablesIn(textOf(open));
    const some = all.filter((table) => !look(table).empty);
    const texts = new Set([...all, ...open.done.map(({ was }) => was)].map((table) => table?.text));
    for (const text of looks.keys()) if (!texts.has(text)) looks.delete(text);
    const can = permission !== 'view';
    if (!some.length) drawStart(can);
    write(heading, tn(some.length, '{n} table in this note', '{n} tables in this note'));
    write(jump.lastChild, t('Formulas'));
    jump.hidden = some.length < 2;
    write(about, can ? t('Let a table do the sums or draw a chart.') : t('You can only view this note, so its tables can’t be changed here.'));
    about.hidden = can && !open.done.length && !some.some((table) => table.cells);
    drawCards(some.slice(0, most), can);
    more.hidden = some.length <= most;
    write(more.lastChild, t('Show more ({n})', { n: some.length - most }));
    place(root, [some.length ? tables : start, cheats, status]);
  });
}
const write = (node, text) => {
  if (node.textContent !== text) node.textContent = text;
};
/** Change what is above the cheat sheet without moving what is being read there. (Not every browser sees to that itself.) */
function steady(change) {
  const { top } = cheats.getBoundingClientRect();
  const reading = cheats.isConnected && scrollY > 0 && top < innerHeight / 2;
  change();
  if (reading) scrollBy(0, cheats.getBoundingClientRect().top - top);
}
function goTo(node) {
  node.focus({ preventScroll: true });
  node.scrollIntoView({ behavior: animate(node, [{ opacity: 0.4 }, { opacity: 1 }], { duration: 400 }) ? 'smooth' : 'auto', block: 'start' });
}

function drawStart(can) {
  const key = String(can);
  if (start.dataset.can === key) return;
  start.dataset.can = key;
  place(start, [
    h('h2', {}, t('No tables in this note yet')),
    can &&
      h(
        'p',
        { class: 'muted' },
        // (Names in the Insert menu: they come from module.json, so each is the same there.)
        t('To start one, open the Insert menu of the note and pick “{sums}”, “{chart}” or “{calc}”, or “Table” for a plain one.', { sums: t('Table with sums'), chart: t('Chart'), calc: t('Calculation') }),
      ),
  ]);
}

function drawCards(shown, can) {
  // Every table keeps the card it had; one that was changed gets the card that is left over in its place.
  const free = new Set(cards);
  const next = shown.map(({ text, start: at }) => {
    const [same] = [...free].filter((card) => card.table.text === text).sort((a, b) => Math.abs(a.table.start - at) - Math.abs(b.table.start - at));
    free.delete(same);
    return same;
  });
  cards = next.map((card) => {
    const [left] = card ? [card] : free;
    free.delete(left);
    return left || makeCard();
  });
  cards.forEach((card, i) => card.draw(shown[i], can));
  place(list, cards.map((card) => card.node));
}

function makeCard() {
  const title = h('h3', { tabIndex: -1 });
  const facts = h('p', { class: 'muted' });
  const picture = h('div', { class: 'picture' });
  const said = h('p', {});
  const press = (way) => {
    turn(card.table, way);
    card.after();
  };
  const [sums, chart, plain] = Object.entries(WAYS).map(([way, { icon: name, label }]) => button(label(), { icon: name, class: 'plain', onclick: () => press(way) }));
  const back = button(t('Undo'), {
    icon: 'undo',
    onclick: () => {
      undo(card.table, card.step);
      card.after();
    },
  });
  const acts = h('div', { class: 'acts' }, sums, chart, plain);
  const last = h('div', { class: 'said' }, said, back);
  let drawn = '';
  const card = {
    node: h('li', {}, title, facts, picture, acts, last),
    table: null,
    step: null, // what was done to it here last
    draw(table, can) {
      card.table = table;
      const step = open.done.findLast((x) => x.text === table.text) || null;
      const seen = look(table);
      const wide = fitting(seen);
      const key = JSON.stringify([table.text, table.title, can, !!step, wide]);
      card.step = step;
      if (drawn === key) return;
      drawn = key;
      const names = seen.names.filter(Boolean).slice(0, 3).join(', ');
      title.replaceChildren(...rich((table.title || names || t('Table')).slice(0, 200)));
      const kind = !table.cells && (seen.chart || table.kind === 'chart' ? t('With a chart') : t('Calculates'));
      facts.textContent = [kind, tn(seen.count, '{n} row', '{n} rows'), tn(seen.columns, '{n} column', '{n} columns')].filter(Boolean).join(' · ');
      picture.replaceChildren(pictureOf(seen, { wide }));
      acts.hidden = !can;
      sums.hidden = !table.cells || seen.big;
      sums.className = `button ${seen.numbers ? 'tonal' : 'plain'}`;
      chart.hidden = sums.hidden || !seen.numbers;
      plain.hidden = !!table.cells || seen.big;
      last.hidden = !step && !(can && seen.big);
      back.hidden = !step || !can;
      if (!last.hidden) said.textContent = step ? doneText(step) : t('This table is too big to calculate.');
    },
    /** Something was done to this table with a button that may be gone now: say so, and keep the focus here. */
    after() {
      status.textContent = card.step ? said.textContent : t('Undone');
      const [first] = [card.step && back, sums, plain, title].filter((node) => node && !node.hidden);
      const at = document.activeElement;
      if (!card.node.contains(at) || !at.offsetParent) first.focus({ preventScroll: true });
      animate(card.step ? last : acts, [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }]);
      animate(picture, [{ opacity: 0.3 }, { opacity: 1 }]);
    },
  };
  return card;
}

/** How many columns fit here with their numbers whole. (A word can be cut short, but half a number is another number.) */
function fitting({ names, rows, foot, columns, right }) {
  const size = (text) => text.length + (text.match(/[^ -\u02ff]/g)?.length || 0);
  let room = innerWidth - 90;
  let c = 0;
  for (; c < Math.min(columns, COLUMNS); c++) {
    const longest = Math.max(size(names[c] || ''), ...[...rows, ...foot].map((cells) => size(cells[c]?.text || '')));
    room -= Math.min(longest, right[c] ? 24 : 7) * 7.5 + 14;
    if (c && room < 0) break;
  }
  return c;
}
/** The first rows and columns of a table. wide: how many columns; letters: with the names cells have in formulas. */
function pictureOf({ names, rows, foot, columns, right }, { wide, letters }) {
  const more = columns > wide;
  const each = (make) => Array.from({ length: wide }, (_, c) => make(c));
  const full = foot.length ? ROWS - 1 : ROWS;
  const row = (cells, { role = 'cell', cls = '', number = '' } = {}) =>
    h(
      'div',
      { role: 'row', class: cls, 'aria-hidden': cls === 'peek' && 'true' },
      letters && h('span', { role: 'rowheader', class: 'letter' }, number),
      each((c) => h('span', { role, class: right[c] ? 'right' : '' }, cells[c]?.error ? '?' : rich((cells[c]?.text ?? '').slice(0, 200)))),
      more && h('span', { role, class: 'right' }, cls === 'names' ? '…' : ''),
    );
  return h(
    'div',
    {
      role: 'table',
      class: `table${letters ? ' letters' : ''}${more ? ' wider' : ''}`,
      'aria-label': names.filter(Boolean).join(', ') || t('Table'),
      style: { '--columns': each((c) => (right[c] ? 'minmax(max-content, auto)' : 'minmax(0, auto)')).join(' ') },
    },
    letters &&
      h(
        'div',
        { role: 'row' },
        h('span', { role: 'cell', class: 'letter' }),
        each((c) => h('span', { role: 'columnheader', class: `letter${right[c] ? ' right' : ''}` }, letterOf(c))),
      ),
    row(names.map((text) => ({ text })), { role: 'columnheader', cls: 'names', number: '1' }),
    // (Half of the next row, when there are more.)
    rows.slice(0, full + 1).map((cells, i) => row(cells, { number: String(i + 2), cls: i === full ? 'peek' : '' })),
    foot.map((cells) => row(cells, { cls: 'foot' })),
  );
}

function showMore() {
  const first = cards.length;
  open.most += 20;
  draw();
  cards[first]?.node.querySelector('h3').focus({ preventScroll: true });
}

// ---- The cheat sheet -------------------------------------------------------------------------------------------------

const copy = (text) => say(copyText(text) ? t('Copied') : t('Couldn’t copy it'));

function makeCheats() {
  return h(
    'section',
    { class: 'cheats' },
    h('h2', { tabIndex: -1 }, t('How to calculate')),
    h('p', { class: 'muted' }, t('Press an example to copy it.')),
    guide().map((part, i) => fold(part, !i)),
  );
}
function fold({ title, hint, intro, sample, examples, note }, isOpen) {
  const body = h(
    'div',
    { class: 'body' },
    intro && h('p', { class: 'muted' }, intro),
    sample && pictureOf(look({ text: SAMPLE, code: SAMPLE }), { wide: 4, letters: sample === 'letters' }),
    h(
      'ul',
      {},
      examples.map(({ code, text, result }) =>
        h(
          'li',
          {},
          h(
            'button',
            { type: 'button', class: 'example', title: t('Copy'), onclick: () => copy(code) },
            h('code', {}, code),
            result && h('span', { class: 'result' }, result),
            text && h('span', { class: 'text' }, text),
          ),
        ),
      ),
    ),
    note && h('p', { class: 'muted' }, note),
  );
  const part = h(
    'details',
    { open: isOpen },
    h(
      'summary',
      {
        onclick(e) {
          e.preventDefault();
          part.open = !part.open;
          if (part.open) animate(body, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
        },
      },
      h('span', { class: 'name' }, title),
      hint && h('span', { class: 'hint' }, hint),
    ),
    body,
  );
  return part;
}

// ---- Start -----------------------------------------------------------------------------------------------------------

connect().then(async ({ language }) => {
  await speak(language);
  jump.prepend(icon('calculate'));
  cheats = makeCheats();
  onContext((c) => c.note && load(c.note));
  const retry = () => open?.problem && document.visibilityState === 'visible' && load(latest);
  document.addEventListener('visibilitychange', retry);
  addEventListener('online', retry);
  addEventListener('resize', () => open?.note && draw());
});
