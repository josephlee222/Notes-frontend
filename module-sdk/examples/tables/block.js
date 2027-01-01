// A ```table or ```chart code block: a table that can be sorted, added up and drawn as a chart (sheet.js reads its text).
// Where the note can be edited, everything can be changed right there, and each change goes back into the block's text.
// Someone else may change that text at any moment, so every change says which row and column it is about, not where they are
// (changesTo).
import ADD from 'notes-kit/icons/Add';
import CHART from 'notes-kit/icons/BarChart';
import TABLE from 'notes-kit/icons/TableChartOutlined';
import { button, changesTo, closePopover, compareText, el, historyOf, language, place, popoverOpen, start, t, undoKey } from 'notes-kit';
import { block, context, onContext, ui } from 'notes-sdk';
import { chartView } from './chart.js';
import { fieldView } from './field.js';
import { FormulaError, nameKey } from './formula.js';
import { gridView } from './grid.js';
import { TEXTS, tn, troubleText, writeAsHere } from './i18n.js';
import { columnMenu, rowMenu } from './menus.js';
import { writeNumber } from './numbers.js';
import * as sheets from './sheet.js';

const FEW = 20; // a long table starts folded, so the note stays readable
const SLOW = 24; // ms for drawing the table that would get in the way of typing
const SAY = 8000; // how long the last change can be undone with a button
const LONGEST = 100_000; // letters in a block that the app still changes

const root = document.getElementById('root');
const editable = () => !!context().editable && (context().code?.length || 0) <= LONGEST;
const say = (text) => ui.toast(text).catch(() => {});

let base = sheets.parse(''); // what the text says
let sheet = base; // and with what is being typed in it
let grid = null;
let computed = null; // the text `sheet` and `grid` are of
let order = []; // the rows in the order they show
let held = ''; // what they were sorted by
let all = false; // all rows show
let tried = null; // what comes of the formula that is being typed, also when that is nothing yet
let own = {}; // what a reader picked, who can't change the text: { sort, show }
let shown = []; // the lines on screen: { key, i: its number among the rows (or, with `foot`, the rows under the line), number, cells }
let fresh = null; // a row that isn't in the text yet: { at: its place on screen, after: the row before it in the text (null: none) }
let typing = null; // what is being typed in: { kind: 'cell' | 'fresh' | 'name', r, c: its place on screen, row, col: what it is about }
let begun = null; // the column a line of cells typed one after the other began at
let adding = false; // and whether that is a new row at the end: the next one is new too, whoever has put rows under it by now
let going = false; // on the way from one cell to the next
let said = null; // { text, undo }: the last change
let failed = false; // whether that couldn't be made
let timer = 0;

// ---- Drawing ---------------------------------------------------------------------------------------------------------

const worked = (of) => (of.head && !of.big ? sheets.compute(of, { yes: t('Yes'), no: t('No') }) : null);

/** Work out what the text says, with what is being typed in it. */
function read() {
  const code = changes.text();
  if (computed?.code !== code) {
    base = sheets.parse(code);
    if (typing) follow();
  }
  const text = (typing && typing.kind !== 'fresh' && field.changed && changeOf(typing).edit(code)) || code;
  if (computed?.text === text && computed.code === code) return;
  sheet = text === code ? base : sheets.parse(text);
  tried = grid = worked(sheet);
  computed = { code, text };
  // With half a formula everything that uses it would be wrong for a moment: the table stays as it was until it works.
  if (field.calculates && typing.kind !== 'fresh' && result()?.error) {
    sheet = base;
    grid = worked(base);
  }
}
/** Someone else changed the text: where the cell being typed in is now. One that is gone gets a new row. */
function follow() {
  const c = sheets.colNow(base, typing.col);
  if (c >= 0) Object.assign(typing, { c, col: sheets.colAt(base, c) });
  if (typing.kind === 'fresh' && !sheets.sortOf(base)) fresh.at = freshPlace();
  if (typing.kind !== 'cell') return;
  const i = sheets.rowNow(base, typing.row);
  if (i >= 0) Object.assign(typing, { i, row: sheets.rowAt(base, i, typing.row.foot) });
  else {
    typing.kind = 'fresh';
    fresh = { at: Infinity, after: undefined };
  }
}

const sortedBy = () => (own.sort !== undefined && !editable() ? own.sort : sheets.sortOf(sheet));
/** Put the rows in their order. They keep it while someone works in the table: a row that jumps away when its number changes
 *  is hard to go on with. */
function sortRows() {
  const by = sortedBy();
  const key = by ? `${by.col} ${by.down}` : '';
  if (!by || held !== key || order.length !== grid.rows.length || !(typing || going || table.hasFocus())) order = sheets.order(grid, by, compareText);
  held = key;
  return key;
}

/** Which parts show: { table, chart }, whether the text has a chart, and which ones it shows when it doesn't say. */
function parts() {
  const chartFirst = context().language === 'chart';
  const has = chartFirst || !!sheet.settings.chart;
  const usual = chartFirst ? 'chart' : has ? 'both' : 'table';
  const set = sheet.settings.show?.toLowerCase();
  const show = (!editable() && own.show) || (['table', 'chart', 'both'].includes(set) ? set : usual);
  return { table: show !== 'chart', chart: show !== 'table', has };
}

function draw({ theirs = false } = {}) {
  const [had, were] = [base, shown];
  read();
  if (!grid) return drawNothing();
  const sort = sortRows();
  const show = parts();
  const fold = !all && order.length > FEW + 5;
  // (A new row counts already: what is typed in it is about the numbers the lines have then.)
  const made = fresh ? freshPlace() : Infinity;
  const line = (i, foot) => ({ key: `${foot ? 'foot' : 'row'} ${i}`, i, foot, number: i + 2 + (foot ? grid.rows.length : 0) + (fresh && (foot || i >= made) ? 1 : 0), cells: (foot ? grid.foot : grid.rows)[i] });
  shown = (fold ? order.slice(0, FEW) : order).map((i) => line(i, false));
  if (fresh) {
    fresh.at = Math.min(fresh.at, shown.length);
    shown.splice(fresh.at, 0, { key: 'fresh', fresh: true, cells: [] });
  }
  shown.push(...grid.foot.map((_, i) => line(i, true)));
  if (typing?.kind === 'cell') typing.r = shown.findIndex((l) => l.i === typing.i && l.foot === typing.row.foot);
  if (typing?.kind === 'fresh') typing.r = fresh.at;
  // (Before a column's name turns into its formula: as wide as it was.)
  if (field.calculates && !root.classList.contains('formula')) table.hold(true);
  table.draw({
    lines: shown,
    cols: grid.cols,
    editable: editable(),
    sort,
    sorted: sortedBy(),
    now: base === had || theirs ? (at) => placeNow(at, had, were) : null,
    typing: typing && { r: typing.r, c: typing.c, text: field.calculates ? null : field.text },
    label: grid.cols.map((col) => col.name).filter(Boolean).join(', '),
  });
  root.classList.toggle('busy', !!typing);
  if (!field.calculates && root.classList.contains('formula')) table.hold(false);
  root.classList.toggle('formula', field.calculates);
  more.hidden = !fold;
  if (fold) label(more, tn(order.length, 'Show the row', 'Show all {n} rows'));
  const { activeElement: focused } = document;
  drawBar(show);
  if (show.table && views.parentNode !== bar) bar.append(views);
  if (show.chart) chart.draw(grid, { order, editable: editable(), type: 'columns', aside: show.table ? null : views });
  place(root, [show.table && table.node, show.table && more, show.table && bar, show.chart && chart.node]);
  if (views.contains(focused)) focused.focus({ preventScroll: true });
  field.draw();
  return undefined;
}

/** Where a place among the lines `were` of the table `had` is on screen now, or null when that is gone. */
function placeNow({ r, c }, had, were) {
  const col = c < 0 ? c : base === had ? c : sheets.colNow(base, sheets.colAt(had, c));
  const line = were[r];
  if (r < 0 || !line || line.fresh) return col < 0 && c >= 0 ? null : { r, c: col };
  const i = base === had ? line.i : sheets.rowNow(base, sheets.rowAt(had, line.i, line.foot));
  const at = shown.findIndex((l) => !l.fresh && l.i === i && l.foot === line.foot);
  return at < 0 ? null : { r: at, c: col < 0 && c >= 0 ? c : col };
}

function drawNothing() {
  // (Someone else took the table away.)
  if (typing) return finish(true);
  const begin = () => {
    change((code) => sheets.addColumn(sheets.addColumn(code, 0, t('Item')), 1, t('Amount')));
    addRow();
  };
  const had = root.contains(document.activeElement);
  const text = sheet.big ? t('This table is too big to draw here. Its code has all of it.') : t('There is nothing in this table yet.');
  place(root, [el('div', { class: 'nothing' }, el('p', null, text), !sheet.big && editable() && button(t('Start a table'), { icon: ADD, class: 'tonal', onclick: begin }))]);
  // (Someone who took everything back can still bring it back again.)
  if (had) root.querySelector('.nothing button')?.focus({ preventScroll: true });
  return undefined;
}

// ---- The bar under the table -------------------------------------------------------------------------------------------

const more = button('', { class: 'text more', onclick: () => {
  const had = more.matches(':focus-visible');
  all = true;
  draw();
  if (had) table.select({ r: FEW, c: 0 });
} });
const rowButton = button('', { icon: ADD, class: 'text', onclick: () => addRow() });
const columnButton = button('', { icon: ADD, class: 'text', onclick: () => addColumn(grid.cols.length) });
const status = el('p', { class: 'status', role: 'status' });
const undoButton = button('', { class: 'text undo', onclick: () => {
  const had = undoButton.matches(':focus');
  history.undo();
  if (had) table.focus();
} });
const tableButton = button('', { icon: TABLE, round: true, onclick: () => toggle('table') });
const chartButton = button('', { icon: CHART, round: true, onclick: () => toggle('chart') });
const views = el('span', { class: 'views' }, tableButton, chartButton); // in the bar, or over the chart when that is alone
const bar = el('footer', { class: 'bar' }, rowButton, columnButton, status, undoButton);
bar.hidden = true;

/** What a button says (`says` for whoever only hears it). */
function label(b, text, says = text) {
  if (b.says === `${text}\n${says}`) return;
  b.says = `${text}\n${says}`;
  if (b.classList.contains('round')) b.title = text;
  else b.lastChild.textContent = text;
  b.setAttribute('aria-label', says);
}
function drawBar(show) {
  const can = editable();
  label(rowButton, t('Row'), t('Add a row'));
  label(columnButton, t('Column'), t('Add a column'));
  label(undoButton, t('Undo'));
  label(tableButton, t('Table'));
  label(chartButton, t('Chart'));
  rowButton.hidden = columnButton.hidden = !can || !show.table;
  undoButton.hidden = !said?.undo;
  tableButton.setAttribute('aria-pressed', String(show.table));
  chartButton.setAttribute('aria-pressed', String(show.chart));
  // (With only a table there is nothing to pick for someone who can't change it.)
  tableButton.hidden = !show.has;
  chartButton.hidden = !show.has && !can;
  drawStatus();
}
function drawStatus() {
  const text = said?.text || aboutSelected();
  if (status.textContent !== text) status.textContent = text;
  // (Someone who can't change the table only has the bar when there is something in it, and from then on.)
  if (editable() || !chartButton.hidden || text) bar.hidden = false;
}
/** Words about what is selected: what it adds up to, its formula, or what is wrong with it. */
function aboutSelected() {
  if (typing || !table.hasFocus()) return '';
  const { range, at } = table;
  if (range) {
    const values = shown
      .slice(range.top, range.bottom + 1)
      .flatMap((line) => line.cells.slice(range.left, range.right + 1))
      .map((cell) => cell.v)
      .filter((v) => v != null && v !== '');
    const sums = sheets.summary(values);
    return sums ? t('Sum {sum} · Average {average}', { sum: writeNumber(sums.sum), average: writeNumber(sums.average) }) : tn(values.length, '{n} cell', '{n} cells');
  }
  const cell = shown[at.r]?.cells[at.c];
  if (cell?.error) return troubleText(cell.error);
  return cell?.formula ? `= ${sheets.formulaOf(cell.own) || grid.cols[at.c].formula}` : '';
}
/** Say what was done, with a way back. */
function tell(text) {
  clearTimeout(timer);
  said = text && !failed ? { text, undo: true } : null;
  if (said) timer = setTimeout(tell, SAY, '');
  draw();
}

function toggle(part) {
  const show = parts();
  const next = { table: show.table, chart: show.chart, [part]: !show[part] };
  // (Taking away the only one brings the other.)
  const want = next.table === next.chart ? (next.table ? 'both' : part === 'table' ? 'chart' : 'table') : next.table ? 'table' : 'chart';
  if (!editable()) {
    own.show = want;
    draw();
    return;
  }
  const chartFirst = context().language === 'chart';
  change((code) => {
    const text = want !== 'table' && !chartFirst && !sheets.parse(code).settings.chart ? sheets.setSetting(code, 'chart', 'columns') : code;
    return sheets.setSetting(text, 'show', want === (chartFirst ? 'chart' : 'both') ? '' : want);
  });
}

// ---- Changing the text -----------------------------------------------------------------------------------------------

const changes = changesTo({
  read: () => context().code ?? '',
  write: (code) => block.update(code),
  saved(change, code, next) {
    keep();
    history.saved(change, code, next);
    const now = change.cell && sheets.parse(next);
    const at = now && cellNow(now, change.cell);
    mine = at && { row: sheets.rowAt(now, at.i, change.cell.row.foot), col: change.cell.col, text: at.text, until: Date.now() + 2000 };
  },
  lost(change, { code }) {
    history.lost();
    failed = true;
    said = null;
    draw();
    // (What was typed goes back where it was, if that is still there.)
    if (change.back && !typing && editable() && change.back()) say(t('Couldn’t save that. What you typed is still here.'));
    else if (change.way && code === 'gone') say(t('This was changed again since then, so it stays as it is.'));
    else if (change.typed) say(t('Couldn’t save “{text}”.', { text: change.typed.slice(0, 100) }));
    else say(code === 'gone' ? t('Someone else took that out of the table meanwhile.') : t('Couldn’t change the table. Try again.'));
    keep();
  },
});

let mine = null; // the cell that was just changed here, and what it says: { row, col, text, until }
/** What such a cell says in a table, and the number of its row: { i, text }, or null when it is gone. */
function cellNow(of, { row, col }) {
  const [i, c] = [sheets.rowNow(of, row), sheets.colNow(of, col)];
  return i < 0 || c < 0 ? null : { i, text: (row.foot ? of.foot : of.rows)[i].cells[c] || '' };
}
/** Two people who change one cell at the same moment get both together, letter by letter: 4 to 41 and to 77 makes 771. Say so. */
function clashed() {
  const now = mine && Date.now() < mine.until && !changes.waiting.length ? cellNow(base, mine) : null;
  // (Formulas follow by themselves when rows come and go.)
  if (!now || now.text === mine.text || (sheets.formulaOf(now.text) && sheets.formulaOf(mine.text))) return;
  mine = null;
  say(t('Someone else changed this cell at the same moment. It says “{text}” now.', { text: now.text.slice(0, 100) }));
}

/** Change the block's text: shown at once, made again on the newest text when that changed meanwhile. */
function change(edit, more = {}) {
  clearTimeout(timer);
  said = null;
  failed = false;
  changes.make({ edit, ...more });
  draw();
  keep();
}
const history = historyOf({ changes: () => changes, change });

let kept = '';
/** Tell the app what is typed but not in the note yet, and the block's text with that in it: this page can go away at any
 *  moment (the person leaves the note, someone deletes the block). */
function keep() {
  const open = typing && field.changed ? changeOf(typing) : null;
  const typed = [...changes.waiting, open].map((c) => c?.typed).filter(Boolean).join('\n');
  if (!typed && !kept) return;
  kept = typed;
  const code = changes.text();
  block.draft(typed, open?.edit(code) ?? code);
}

// ---- Typing ----------------------------------------------------------------------------------------------------------

/** The change that what is typed makes. */
function changeOf({ kind, row, col }) {
  const typed = field.value;
  if (kind === 'name') return { edit: (code) => sheets.setHead(code, col, typed), typed, back: () => {
    const c = sheets.colNow(base, col);
    return c >= 0 && (typeName(c, { value: typed }), true);
  } };
  const cells = Array.from({ length: col.i + 1 }, (_, i) => (i === col.i ? typed : ''));
  const { after } = fresh || {};
  if (kind === 'fresh') return { edit: (code) => sheets.addRow(code, cells, after) ?? sheets.addRow(code, cells), typed };
  return {
    // (When its row is gone, what was typed gets a new one.)
    edit: (code) => sheets.setCell(code, row, col, typed) ?? (sheets.colNow(sheets.parse(code), col) < 0 ? null : sheets.addRow(code, cells)),
    typed,
    cell: { row, col },
    back: () => {
      const i = sheets.rowNow(base, row);
      const r = shown.findIndex((line) => line.i === i && line.foot === row.foot);
      const c = sheets.colNow(base, col);
      return r >= 0 && c >= 0 && (type({ r, c }, { value: typed }), true);
    },
  };
}

const cellLabel = (line, c) => {
  const column = grid.cols[c].name || grid.cols[c].letter;
  return line.fresh ? t('{column}, new row', { column }) : t('{column}, row {n}', { column, n: line.number });
};
/** Type in a cell. over: what is typed goes over what is there; finger: on a touch screen; value: something else to begin with. */
function type({ r, c }, { over = false, finger = false, value } = {}) {
  const line = shown[r];
  if (!editable() || typing || !line || c < 0) return;
  const cell = line.cells[c];
  const col = grid.cols[c];
  typing = { r, c, kind: line.fresh ? 'fresh' : 'cell', i: line.i, row: line.fresh ? null : sheets.rowAt(base, line.i, line.foot), col: sheets.colAt(base, c), finger };
  said = null;
  closePopover({ focus: false });
  table.select({ r, c }, { quiet: true });
  field.open({
    text: cell?.own || '',
    value,
    over,
    finger,
    foot: !!line.foot,
    right: col.kind === 'number',
    pad: col.kind === 'number' || (!!line.foot && c > 0),
    label: cellLabel(line, c),
    hint: cell?.formula &&
      !cell.own && {
        shown: cell.text,
        text: `${cell.error ? `${troubleText(cell.error)}. ` : ''}${t('The whole column works this out: = {formula}', { formula: col.formula })}`,
        action: t('Change the formula'),
        onAction: () => {
          finish(false);
          typeFormula(c);
        },
      },
  });
  draw();
}
/** Type a column's name, and its formula. pick(text): from where to where it is selected. */
function typeName(c, { value, pick } = {}) {
  if (!editable() || typing || !base.head) return;
  typing = { r: -1, c, kind: 'name', col: sheets.colAt(base, c) };
  closePopover({ focus: false });
  table.select({ r: -1, c }, { quiet: true });
  const text = base.head.cells[c]?.text || '';
  field.open({ text, value, head: true, right: grid.cols[c].kind === 'number', pick: pick?.(value ?? text), label: t('Name of the column. After an = comes its formula.') });
  draw();
}
/** Type a column's formula, after its name. */
function typeFormula(c) {
  const { text = '', formula } = base.head.cells[c] || {};
  typeName(c, { value: formula ? text : `${text} = `, pick: (all) => [all.length, all.length] });
}
/** Where the new row goes among the others. */
function freshPlace() {
  const { after } = fresh;
  return after === null ? 0 : after ? sheets.rowNow(base, after) + 1 || base.rows.length : base.rows.length;
}
/** Row i is new: it shows in line r, and nothing else moves. */
function makeRoom(r, i) {
  order = order.map((k) => (k >= i ? k + 1 : k));
  order.splice(r, 0, i);
}
/** What the formula being typed comes to by now: { text, error }. (A column's formula: what it makes of the first row.) */
function result() {
  if (/^[^=＝]*[=＝]\s*$/.test(field.text)) return { error: new FormulaError('syntax') };
  const { kind, i, c, row } = typing;
  if (kind === 'fresh') return worked(sheets.parse(changeOf(typing).edit(changes.text())))?.rows[freshPlace()]?.[c];
  return (kind === 'name' ? tried.rows[0] : (row.foot ? tried.foot : tried.rows)[i])?.[c];
}
/** A press on another cell while a formula waits for a name: its name goes in. */
function point({ r, c }) {
  if (!typing || c < 0 || (r === typing.r && c === typing.c)) return false;
  const line = shown[r];
  if (line?.fresh) return false;
  const named = sheets.namesOf(base).some(({ i }) => i === c);
  return field.point({ name: named ? grid.cols[c].name : '', row: line?.number, c, inNames: !line, sameRow: r === typing.r, foot: !!line?.foot });
}
/** Stop typing. */
function finish(save) {
  if (!typing) return;
  const made = save && field.changed && field.value !== null ? changeOf(typing) : null;
  if (typing.kind === 'fresh' && made?.typed) {
    // The new row keeps its place on screen.
    makeRoom(fresh.at, freshPlace());
  }
  typing = fresh = null;
  clearTimeout(rest);
  field.close();
  if (made) change(made.edit, made);
  else {
    draw();
    keep();
  }
}

/** Whether the column's formula fills this cell, so there is nothing to type. */
const filled = (line, c) => !line.foot && !!grid.cols[c].formula && !line.cells[c]?.own;
const lastRow = (r) => !shown[r + 1] || shown[r + 1].foot;
/** On from the cell that was typed in: with Tab, Enter, or a phone's Next key. */
function go(way, was) {
  const { r, c, finger, kind, empty, foot } = was;
  if (kind === 'name') return table.focus();
  const arrow = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }[way];
  const on = (to) => (finger ? type(to, { finger }) : table.select(to));
  if (arrow) adding = false;
  const last = adding || lastRow(r);
  if (arrow) return finger && last ? table.focus() : on({ r: r + arrow[0], c: c + arrow[1] });
  if (way === 'back') return on({ r, c: Math.max(0, c - 1) });
  if (way === 'tab' || finger) {
    begun ??= c;
    let next = c + 1;
    while (next < grid.cols.length && filled(shown[r] || { cells: [] }, next)) next++;
    if (next < grid.cols.length) return kind === 'fresh' && empty ? addRow(was.fresh, { c: next, from: begun, finger }) : on({ r, c: next });
    if (!foot && last && !empty) return addRow(undefined, { c: begun, from: begun, finger });
    return foot || last ? table.focus() : on({ r: r + 1, c: begun });
  }
  // Enter: down, and back to where the line of cells began.
  if (kind === 'fresh' && empty) return table.select({ r: r - 1, c });
  if (!last) return table.select({ r: r + 1, c: begun ?? c });
  return !foot && (kind === 'fresh' || begun != null) ? addRow(undefined, { c: begun ?? undefined, from: begun }) : table.focus();
}

/** A new row to type in. where: { at, after } (at the end when left out); from: the column its line of cells began at. */
function addRow(where, { c = Math.max(0, grid.cols.findIndex((col) => !col.formula)), from = null, finger = table.finger } = {}) {
  if (typing) finish(true);
  all = true;
  fresh = where || { at: Infinity, after: undefined };
  begun = from;
  adding = fresh.after === undefined;
  draw();
  type({ r: fresh.at, c }, { finger });
}
const columnName = (i) => t('Column {n}', { n: i + 1 });
function addColumn(at) {
  if (typing) finish(true);
  const names = new Set(grid.cols.map((col) => col.name));
  let i = grid.cols.length;
  while (names.has(columnName(i))) i++;
  change((code) => sheets.addColumn(code, at, columnName(i)));
  typeName(at, { pick: (name) => [0, name.length] });
}

// ---- Columns, rows and cells -----------------------------------------------------------------------------------------

/** Whether the text a change makes still fits in one table; if not, it says so. */
function fits(edit) {
  const next = edit(changes.text());
  const all = next == null || (next.length <= LONGEST && !sheets.parse(next).big);
  if (!all) say(t('This is too much for one table.'));
  return all;
}
/** Put texts in these lines, from a column on. New rows come after the last one. bottom: the last line that is selected; from:
 *  where they were copied, { rows: [the numbers of the lines], left }; same: it is the same cell each time. Gives whether it did. */
function fill(lines, left, texts, { bottom = -1, from, same, under = 0 } = {}) {
  const clears = texts.every((cells) => cells.every((text) => !text));
  const inFoot = shown[lines[0]]?.foot;
  // (Rows for the table don't go on under the line, over the totals.)
  const rows = lines.map((r) => {
    const line = shown[r];
    return line && !line.fresh && (clears || r <= bottom || !line.foot === !inFoot || (under && line.foot)) ? sheets.rowAt(base, line.i, line.foot) : undefined;
  });
  // What a column works out stays that way, unless only its own cells are filled.
  const kept = (row) => (text, k) => (text && texts[0].length > 1 && !row?.foot && grid.cols[left + k]?.formula ? undefined : text);
  // What a copied formula says about other cells moves on with it.
  const numberOf = (k) => (rows[k] ? shown[lines[k]].number : base.rows.length + 2 + rows.slice(0, k).filter((row) => !row).length);
  const extra = rows.filter((row, k) => !row && texts[k].some(Boolean)).length;
  const moved = from ? texts.map((cells, k) => cells.map((text, c) => sheets.movedBy(base, text, from.rows && [from.rows[k], from.left + (same ? 0 : c)], [numberOf(k) + (rows[k]?.foot ? extra : 0), left + c], extra))) : texts;
  const col = sheets.colAt(base, left);
  const edit = (code) => sheets.fill(code, rows, col, moved.map((cells, k) => cells.map(kept(rows[k]))), columnName);
  if (!clears && !fits(edit)) return false;
  if (extra && !all) {
    all = true;
    draw();
  }
  // (New rows show where they were put, also when the table is sorted.)
  for (let k = 0; k < extra; k++) order.push(order.length);
  change(edit);
  return true;
}
/** The same in new rows, where = { at, after } as in addRow(). */
function fillNew({ at, after }, left, texts, from) {
  const col = sheets.colAt(base, left);
  const i = after === null ? 0 : after ? sheets.rowNow(base, after) + 1 || base.rows.length : base.rows.length;
  const works = (cells, c) => cells.length > 1 && !!grid.cols[left + c]?.formula;
  const extra = texts.filter((cells) => cells.some((text, c) => text && !works(cells, c))).length;
  const kept = texts.map((cells, k) => cells.map((text, c) => (works(cells, c) ? '' : from ? sheets.movedBy(base, text, from.rows && [from.rows[k], from.left + c], [i + 2 + k, left + c], extra, i) : text)));
  const edit = (code) => sheets.fill(code, [], col, kept, columnName, after);
  if (!fits(edit)) return false;
  const r = Math.min(at, order.length);
  kept.filter((cells) => cells.some(Boolean)).forEach((_, k) => makeRoom(r + k, i + k));
  all = true;
  change(edit);
  return r;
}
/** The same from a column's name on: the first texts are names, the others go in the rows under them. */
function fillNames(left, [names, ...texts], under = [], own = false) {
  if (!all) {
    all = true;
    draw();
  }
  const col = sheets.colAt(base, left);
  // (A column that works something out and is called the same goes on doing that.)
  const stays = names.map((name, k) => !!grid.cols[left + k]?.formula && nameKey(sheets.nameIn(name)) === nameKey(grid.cols[left + k].name) && [undefined, '', grid.cols[left + k].formula].includes(sheets.formulaIn(name)));
  names = names.map((name, k) => (stays[k] ? '' : name));
  texts = texts.map((cells) => cells.map((text, k) => (stays[k] ? (own ? undefined : '') : text)));
  const rows = texts.map((_, k) => (shown[k] && !shown[k].fresh && !shown[k].foot ? sheets.rowAt(base, shown[k].i) : undefined));
  under.forEach((cells, k) => (texts.push(cells), rows.push(sheets.rowAt(base, k, true))));
  const edit = (code) => {
    const next = texts.length ? sheets.fill(code, rows, col, texts, columnName) : code;
    return next && sheets.fillNames(next, col, names, columnName);
  };
  if (fits(edit)) change(edit);
}
/** Someone who can't change the text sorts only what they see: up, down, and back to the order of the text. */
function sort(c) {
  const by = sortedBy();
  own.sort = by?.col !== c ? { col: c, down: false } : by.down ? null : { col: c, down: true };
  draw();
}
const setting = (key, value) => change((code) => sheets.setSetting(code, key, value));

const goneNow = () => say(t('Someone else took that out of the table meanwhile.'));
function openColumn(c, anchor) {
  const col = sheets.colAt(base, c);
  const by = sortedBy();
  /** (Someone else may have moved it while the card was open.) */
  const there = (go) => (...args) => {
    const k = sheets.colNow(base, col);
    return k < 0 ? goneNow() : go(k, ...args);
  };
  columnMenu(
    anchor,
    {
      name: col.name,
      kind: grid.cols[c].kind,
      formula: grid.cols[c].formula,
      total: sheets.totalOf(base, c),
      sorted: by?.col !== c ? '' : by.down ? 'down' : 'up',
      sorts: sheets.namesOf(base).some(({ i }) => i === c),
      first: c === 0,
      last: c === grid.cols.length - 1,
      only: grid.cols.length === 1,
    },
    {
      sort: (way) => setting('sort', way && (way === 'down' ? `${col.name}, down` : col.name)),
      rename: there((k) => typeName(k, { pick: () => [0, col.name.length] })),
      formula: there((k) => typeFormula(k)),
      total: (name) => change((code) => sheets.setTotal(code, col, name, t('Total'))),
      move: there((k, by) => {
        change((code) => sheets.moveColumn(code, col, k + by));
        table.select({ r: -1, c: k + by });
      }),
      add: there((k, after) => addColumn(k + after)),
      remove() {
        change((code) => sheets.removeColumn(code, col));
        tell(t('Column deleted'));
      },
    },
  );
}
function openRow(r, anchor) {
  const { i, foot, number } = shown[r];
  const row = sheets.rowAt(base, i, foot);
  const there = (go) => (...args) => {
    const k = sheets.rowNow(base, row);
    const at = shown.findIndex((line) => !line.fresh && line.i === k && line.foot === foot);
    return at < 0 ? goneNow() : go(at, k, ...args);
  };
  rowMenu(
    anchor,
    { label: t('Row {n}', { n: number }), foot, sorted: !!sortedBy() && !foot, first: i === 0, last: i === (foot ? grid.foot : grid.rows).length - 1 },
    {
      add: there((at, k, after) => addRow({ at: at + after, after: k + after ? sheets.rowAt(base, k + after - 1) : null })),
      move: there((at, k, by) => moveRow(at, by)),
      copy: there((at, k) => {
        makeRoom(at + 1, k + 1);
        change((code) => sheets.copyRow(code, row));
        table.select({ r: at + 1, c: 0 });
      }),
      remove() {
        change((code) => sheets.removeRow(code, row));
        tell(t('Row deleted'));
      },
    },
  );
}
function moveRow(r, by) {
  const { i, foot } = shown[r];
  const to = i + by;
  if ((sortedBy() && !foot) || to < 0 || to >= (foot ? grid.foot : grid.rows).length) return;
  const row = sheets.rowAt(base, i, foot);
  change((code) => sheets.moveRow(code, row, to));
  table.swap(r, by);
}

const table = gridView({
  editable,
  typing: () => !!typing,
  /** Stop typing, for a press at that place: gives where that is by then (an empty new row above it goes away). */
  leave(to) {
    if (!typing) return to;
    const { kind, r } = typing;
    const gone = kind === 'fresh' && !(field.changed && field.value);
    going = true;
    finish(true);
    going = false;
    return gone && to.r > r ? { ...to, r: to.r - 1 } : to;
  },
  unfold() {
    if (all) return;
    all = true;
    draw();
  },
  edit: type,
  wait: (at) => field.wait(table.elementAt(at), [cellLabel(shown[at.r], at.c), shown[at.r].cells[at.c]?.text].filter(Boolean).join(': ')),
  waiting: () => field.waits,
  point,
  fill,
  fillNames,
  fillNew,
  sheet: () => base,
  openColumn,
  sort,
  openRow,
  moveRow,
  /** Tab on a cell while a new row is filled in: on to the next one. */
  tab({ r, c }, back) {
    if (begun == null || r < 0 || c < 0) return false;
    going = true;
    go(back ? 'back' : 'tab', { r, c, kind: 'cell', empty: shown[r].cells.every((cell) => !cell.own), foot: !!shown[r].foot });
    going = false;
    return true;
  },
  undo: history.undo,
  redo: history.redo,
  selected() {
    if (!going) [begun, adding] = [null, false];
    drawStatus();
  },
});
let took = 0; // ms the last drawing took
let rest = 0;
function drawTimed() {
  const begin = performance.now();
  draw();
  took = performance.now() - begin;
}
const field = fieldView(
  {
    cover: () => typing && (typing.kind === 'name' ? table.elementAt({ r: -1, c: typing.c })?.parentNode : table.elementAt(typing)),
    /** The other columns' names, those with numbers first. */
    names() {
      const words = ({ i }) => Number(grid.cols[i]?.kind === 'text');
      const others = sheets.namesOf(base).filter(({ i }) => i !== typing.c || shown[typing.r]?.foot);
      return others.sort((a, b) => words(a) - words(b)).map(({ i }) => base.head.cells[i].name);
    },
    result,
    begin: () => type(table.at, { over: true }),
    typed() {
      keep();
      // In a table so large that drawing it takes a while, that waits until the fingers rest.
      clearTimeout(rest);
      if (took < SLOW) return drawTimed();
      rest = setTimeout(drawTimed, 200);
      return field.draw();
    },
    done({ save, go: way }) {
      const was = { ...typing, fresh, empty: !field.value, foot: !!shown[typing.r]?.foot };
      going = true;
      if (!save) [begun, adding] = [null, false];
      finish(save);
      if (way) go(way, was);
      // (Out of a new row there is only the one before it to go to.)
      else if (!save || (was.kind === 'fresh' && was.empty)) table.select({ r: was.kind === 'fresh' ? was.r - 1 : was.r, c: was.c }, { quiet: save });
      going = false;
    },
    /** Several cells were pasted into one. */
    pasted(text, html) {
      const { r, c, kind } = typing;
      const where = fresh;
      finish(false);
      if (kind === 'fresh') {
        table.paste(text, html, { ...where, c });
      } else {
        table.select({ r, c });
        table.paste(text, html);
      }
    },
  },
  { plane: table.plane, sheet: table.node },
);
const chart = chartView({ set: setting });

root.addEventListener('keydown', (e) => {
  if (grid || !editable() || undoKey(e) !== 'redo') return;
  e.preventDefault();
  history.redo();
  if (grid) table.focus();
});
// Once nobody works in the table any more, the rows go where they belong.
root.addEventListener('focusout', () =>
  setTimeout(() => {
    if (!typing && !popoverOpen() && !table.hasFocus()) draw();
  }),
);
start({
  title: 'Table',
  texts: TEXTS,
  run() {
    writeAsHere();
    onContext(() => {
      changes.heard();
      draw({ theirs: true });
      clashed();
      keep();
    });
  },
  again: () => language() !== 'en' && draw(),
});
