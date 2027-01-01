// The side panel: the open note's tables, each with buttons that make it calculate, draw a chart of it or turn it back into
// a plain one (mdtables.js does that to the text), and under them a cheat sheet of formulas.
import CHART from 'notes-kit/icons/BarChart';
import CALCULATE from 'notes-kit/icons/CalculateOutlined';
import TABLE from 'notes-kit/icons/TableChartOutlined';
import UNDO from 'notes-kit/icons/Undo';
import { animate, atMost, button, compareText, copyText, el, pageLife, place, reduced, retrying, say, start, t, trouble } from 'notes-kit';
import { notes, onContext, ui } from 'notes-sdk';
import { letterOf } from './formula.js';
import { TEXTS, tn, writeAsHere } from './i18n.js';
import { guide, replaceTable, SAMPLE, tableNow, tablesIn, toBlock, toPlain } from './mdtables.js';
import { rich } from './rich.js';
import { compute, order, parse, sortOf } from './sheet.js';

const FEW = 6; // tables that show at first
const [ROWS, COLUMNS] = [4, 4]; // how much of each
const LONGEST = 100_000; // letters in a block the app still changes
const PAUSE = 2000; // ms between two looks at the same note, which changes all the time while someone types

const root = document.getElementById('root');
const toast = (text) => ui.toast(text).catch(() => {});

let latest = null; // the open note as the app last told of it: { id, permission, updated_at }
let open = null; // what is known of it, see newNote()
let late = 0;

// ---- The note --------------------------------------------------------------------------------------------------------

/** Read the open note, as soon as it is worth it. One that is open already keeps showing meanwhile. */
function load(now) {
  latest = now;
  if (now.id !== open?.id) {
    open = newNote(now.id);
    wait();
  }
  open.permission = now.permission;
  if (open.note) draw();
  // (Not for our own change coming back.)
  if (open.note?.updated_at !== now.updated_at || open.read.error) open.look();
}
function newNote(id) {
  const mine = {
    id,
    note: null, // as last read or saved
    waiting: [], // changes that aren't in it yet, oldest first (commit)
    done: [], // what was made of its tables here, to take it back
    most: FEW,
    // (One that isn't open any more is left alone.)
    read: retrying(async () => mine === open && take(mine, await notes.get(id)), { first: 5000, most: 300_000, onChange: () => mine === open && draw() }),
  };
  mine.look = atMost(mine.read, PAUSE);
  return mine;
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
    toast(
      trouble(error, t('Couldn’t change the note. Try again.'), {
        gone: t('The table was changed or deleted meanwhile, so it stays as it is.'),
        rate_limited: t('That was a lot of changes at once. Wait a minute and try again.'),
      }),
    );
  }
  mine.saving = false;
  if (mine !== open) return;
  draw();
  load(latest);
}

// ---- What a table can become -----------------------------------------------------------------------------------------

const words = () => ({ yes: t('Yes'), no: t('No'), compareText });
const WAYS = {
  sums: { make: (table) => toBlock(table), icon: CALCULATE, label: () => t('Let it calculate') },
  chart: { make: (table) => toBlock(table, { chart: true }), icon: CHART, label: () => t('Add a chart') },
  plain: { make: (table) => toPlain(table, words()), icon: TABLE, label: () => t('Make it a plain table') },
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
const heading = el('h2', { id: 'tables' });
const jump = button('', { icon: CALCULATE, class: 'text jump', onclick: () => goTo(cheats.querySelector('h2')) });
const about = el('p', { class: 'muted' });
const list = el('ul', { class: 'cards', 'aria-labelledby': 'tables' });
const more = button('', { class: 'more', onclick: () => showMore() });
const tables = el('section', null, el('header', null, heading, jump), about, list, more);
const none = el('section', { class: 'none' });
const problem = el('p', { class: 'muted' });
let cheats = null; // made once the language is known

/** The note is on its way: what shows can't be pressed any more, and goes when it takes long. */
function wait() {
  clearTimeout(late);
  tables.inert = true;
  late = setTimeout(() => {
    cards = [];
    steady(() => place(root, [el('div', { class: 'skeletons', 'aria-hidden': 'true' }, el('div', { class: 'skeleton' }), el('div', { class: 'skeleton' })), cheats.isConnected && cheats]));
  }, 300);
}

function draw() {
  const { note, permission, most } = open;
  const { error } = open.read;
  if (!note && !error) return;
  clearTimeout(late);
  tables.inert = false;
  steady(() => {
    if (!note) {
      cards = [];
      problem.textContent = error.code === 'locked' ? t('This note is locked.') : t('Couldn’t read this note. Trying again…');
      place(root, [problem, cheats]);
      return;
    }
    const all = tablesIn(textOf(open));
    const some = all.filter((table) => !look(table).empty);
    const texts = new Set([...all, ...open.done.map(({ was }) => was)].map((table) => table?.text));
    for (const text of looks.keys()) if (!texts.has(text)) looks.delete(text);
    const can = permission !== 'view';
    if (!some.length) drawNone(can);
    write(heading, tn(some.length, '{n} table in this note', '{n} tables in this note'));
    write(jump.lastChild, t('Formulas'));
    jump.hidden = some.length < 2;
    write(about, can ? t('Let a table do the sums or draw a chart.') : t('You can only view this note, so its tables can’t be changed here.'));
    about.hidden = can && !open.done.length && !some.some((table) => table.cells);
    drawCards(some.slice(0, most), can);
    more.hidden = some.length <= most;
    write(more.lastChild, t('Show more ({n})', { n: some.length - most }));
    place(root, [some.length ? tables : none, cheats]);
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
  node.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  animate(node, [{ opacity: 0.4 }, { opacity: 1 }], { duration: 400 });
}

function drawNone(can) {
  const key = String(can);
  if (none.dataset.can === key) return;
  none.dataset.can = key;
  place(none, [
    el('h2', null, t('No tables in this note yet')),
    can &&
      el(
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
  const title = el('h3', { tabIndex: -1 });
  const facts = el('p', { class: 'muted' });
  const picture = el('div', { class: 'picture' });
  const said = el('p', null);
  const press = (way) => {
    turn(card.table, way);
    card.after();
  };
  const [sums, chart, plain] = Object.entries(WAYS).map(([way, { icon, label }]) => button(label(), { icon, onclick: () => press(way) }));
  const back = button(t('Undo'), {
    icon: UNDO,
    class: 'text',
    onclick: () => {
      undo(card.table, card.step);
      card.after();
    },
  });
  const acts = el('div', { class: 'acts' }, sums, chart, plain);
  const last = el('div', { class: 'said' }, said, back);
  let drawn = '';
  const card = {
    node: el('li', null, title, facts, picture, acts, last),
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
      sums.classList.toggle('tonal', seen.numbers);
      chart.hidden = sums.hidden || !seen.numbers;
      plain.hidden = !!table.cells || seen.big;
      last.hidden = !step && !(can && seen.big);
      back.hidden = !step || !can;
      if (!last.hidden) said.textContent = step ? doneText(step) : t('This table is too big to calculate.');
    },
    /** Something was done to this table with a button that may be gone now: say so, and keep the focus here. */
    after() {
      say(card.step ? said.textContent : t('Undone'));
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
    el(
      'div',
      { role: 'row', class: cls, 'aria-hidden': cls === 'peek' && 'true' },
      letters && el('span', { role: 'rowheader', class: 'letter' }, number),
      each((c) => el('span', { role, class: right[c] ? 'right' : '' }, cells[c]?.error ? '?' : rich((cells[c]?.text ?? '').slice(0, 200)))),
      more && el('span', { role, class: 'right' }, cls === 'names' ? '…' : ''),
    );
  return el(
    'div',
    {
      role: 'table',
      class: `table${letters ? ' letters' : ''}${more ? ' wider' : ''}`,
      'aria-label': names.filter(Boolean).join(', ') || t('Table'),
      style: { '--columns': each((c) => (right[c] ? 'minmax(max-content, auto)' : 'minmax(0, auto)')).join(' ') },
    },
    letters &&
      el(
        'div',
        { role: 'row' },
        el('span', { role: 'cell', class: 'letter' }),
        each((c) => el('span', { role: 'columnheader', class: `letter${right[c] ? ' right' : ''}` }, letterOf(c))),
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

const copy = (text) => toast(copyText(text) ? t('Copied') : t('Couldn’t copy it'));

function makeCheats() {
  return el(
    'section',
    { class: 'cheats' },
    el('h2', { tabIndex: -1 }, t('How to calculate')),
    el('p', { class: 'muted' }, t('Press an example to copy it.')),
    guide().map((part, i) => fold(part, !i)),
  );
}
function fold({ title, hint, intro, sample, examples, note }, isOpen) {
  const body = el(
    'div',
    { class: 'body' },
    intro && el('p', { class: 'muted' }, intro),
    sample && pictureOf(look({ text: SAMPLE, code: SAMPLE }), { wide: 4, letters: sample === 'letters' }),
    el(
      'ul',
      null,
      examples.map(({ code, text, result }) =>
        el(
          'li',
          null,
          el(
            'button',
            { type: 'button', class: 'example', title: t('Copy'), onclick: () => copy(code) },
            el('code', null, code),
            result && el('span', { class: 'result' }, result),
            text && el('span', { class: 'text' }, text),
          ),
        ),
      ),
    ),
    note && el('p', { class: 'muted' }, note),
  );
  const part = el(
    'details',
    { open: isOpen },
    el(
      'summary',
      {
        onclick(e) {
          e.preventDefault();
          part.open = !part.open;
          if (part.open) animate(body, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
        },
      },
      el('span', { class: 'name' }, title),
      hint && el('span', { class: 'hint' }, hint),
    ),
    body,
  );
  return part;
}

// ---- Start -----------------------------------------------------------------------------------------------------------

start({
  title: 'Tables and charts',
  texts: TEXTS,
  compact: true,
  run() {
    writeAsHere();
    cheats = makeCheats();
    onContext((c) => c.note && load(c.note));
    const retry = () => open?.read.error && open.read();
    pageLife({ back: retry, online: retry });
    addEventListener('resize', () => open?.note && draw());
  },
});
