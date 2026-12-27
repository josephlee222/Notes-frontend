// The text of a ```table block and what it says. Rows are lines, cells are set apart by |, and the first line has the names:
//
//   Item | Price | Qty | Total = Price * Qty      a name with a formula: every row works it out (unless it has its own)
//   Rice | $4.50 | 2                              short rows are fine
//   Eggs | $3.20 | =1 + 1                         a cell with a formula of its own (\= is only the sign)
//   ---
//   Total | | | =sum                              under a line: rows about the ones above, which stay at the bottom
//   chart: columns                                settings: chart, x, y, sort, show (chart.js says what the first three are)
//
// Also reads Markdown tables, tab separated text and CSV, and keeps to what the block uses. Everything here is plain
// functions of the text, so sheet.test.js can test them. Changes give the new text, or null when what they are about is gone.
import { FormulaError, isFunction, letterOf, nameKey, nodes, quoted, read, rewrite, work } from './formula.js';
import { DATE, NONE, placesOf, readNumber, writeNumber } from './numbers.js';

const SETTING = /^(chart|x|y|sort|show)[ \t]*[:：](.*)$/i;
const settingOf = (line) => SETTING.exec(line.trim());
const isRule = (line) => line.includes('---') && /^[|\s:-]+$/.test(line);
// More than this is no table to read in a note.
const MOST_COLUMNS = 100;
const MOST_CELLS = 40_000;

// ---- Lines -----------------------------------------------------------------------------------------------------------

/** What sets the cells of this text apart. */
function separatorOf(lines) {
  const first = lines.find((line) => line.trim() && !settingOf(line)) || '';
  if (/(?:^|[^\\])\|/.test(first)) return '|';
  if (first.includes('\t')) return '\t';
  const count = (sep) => split(first, sep).length;
  return count(';') > count(',') ? ';' : count(',') > 1 ? ',' : '|';
}
/** The cells of a line. bars: the table has | at both ends of its lines; without them a line that only starts with one has an
 *  empty first cell. */
function split(line, sep, bars = true) {
  if (sep === '|') {
    let text = line.trim();
    if (text.startsWith('|') && (bars || text.endsWith('|'))) text = text.slice(1);
    if (text.endsWith('|') && text.at(-2) !== '\\') text = text.slice(0, -1);
    const cells = [''];
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '\\' && text[i + 1] === '|') cells[cells.length - 1] += text[++i];
      else if (text[i] === '|') cells.push('');
      else cells[cells.length - 1] += text[i];
    }
    return cells.map((c) => c.trim());
  }
  const cells = [];
  let i = 0;
  for (;;) {
    while (line[i] === ' ') i++;
    const cell = line[i] === '"' && inQuotes(line, i, sep);
    let end = cell ? cell.end : line.indexOf(sep, i);
    if (end < 0) end = line.length;
    cells.push(cell ? cell.text : line.slice(i, end).trim());
    if (end >= line.length) return cells;
    i = end + 1;
  }
}
/** A cell in quotes, with "" for a quote in it: { text, end: where the next one starts }. Null when they are only its words. */
function inQuotes(line, from, sep) {
  let text = '';
  let i = from + 1;
  for (; line[i] !== '"' || line[i + 1] === '"'; i++) {
    if (i >= line.length) return null;
    if (line[i] === '"') i++;
    text += line[i];
  }
  do i++;
  while (line[i] === ' ');
  return i >= line.length || line[i] === sep ? { text: text.trim(), end: i } : null;
}
/** Cells as a line. bars: with | at both ends; head: the line of names; rule: the line under them. */
function join(cells, { sep, bars, head, rule }) {
  const clean = cells.map((c) => c.replace(/[\r\n\t]+/g, ' ').trim());
  // (A row can't have only dashes, or it would be a line.)
  const taken = (line) => settingOf(line) || (!rule && isRule(line));
  if (sep !== '|') {
    const wrap = (c) => `"${c.replace(/"/g, '""')}"`;
    const texts = clean.map((c) => (c.includes(sep) || c.startsWith('"') ? wrap(c) : c));
    const line = texts.join(sep === '\t' ? sep : `${sep} `);
    return (taken(line) ? [wrap(clean[0]), ...texts.slice(1)].join(sep === '\t' ? sep : `${sep} `) : line).trimEnd();
  }
  // (Rows don't need the empty cells at their end; the names do, or a column would go.)
  if (!head) while (clean.length > 1 && !clean.at(-1)) clean.pop();
  let text = clean.map((c) => (c ? ` ${c.replace(/\|/g, '\\|')} ` : ' ')).join('|');
  if (!rule && isRule(text)) text = text.replace(/-{3,}/g, '—');
  // Bars at the ends, too, where the line would say something else without them.
  const other = !clean[0] || !clean.at(-1) || taken(text) || (head && clean.length === 1 && /[,;]/.test(text));
  return bars || other ? `|${text}|` : text.trim();
}

/** A table's text in parts. rows and foot: { line, raw, cells }; head: { line, raw, cells: [{ text, name, formula }] }. */
export function parse(code) {
  const lines = code.split('\n');
  const sep = separatorOf(lines);
  const sheet = { sep, bars: false, head: null, rule: null, foot: [], rows: [], settings: {}, set: {}, last: -1, ends: null };
  lines.forEach((raw, line) => {
    if (!raw.trim()) return;
    const setting = settingOf(raw);
    if (setting) {
      const key = setting[1].toLowerCase();
      if (sheet.set[key] == null) {
        sheet.set[key] = line;
        sheet.settings[key] = setting[2].trim();
      }
      return;
    }
    if (sheet.head && isRule(raw)) {
      // The line right under the names is a Markdown table's own; the next one has the totals under it.
      if (sheet.rule == null && !sheet.rows.length) sheet.rule = line;
      else sheet.ends ??= line;
      return;
    }
    const row = { line, raw, cells: split(raw, sep, sheet.head ? sheet.bars : true) };
    sheet.last = line;
    if (!sheet.head) {
      sheet.bars = sep === '|' && raw.trim().startsWith('|');
      sheet.head = { line, raw, cells: row.cells.map(headOf) };
    } else (sheet.ends == null ? sheet.rows : sheet.foot).push(row);
  });
  sheet.width = [sheet.head, ...sheet.rows, ...sheet.foot].reduce((most, row) => Math.max(most, row?.cells.length || 0), 0);
  sheet.big = sheet.width > MOST_COLUMNS || sheet.width * (sheet.rows.length + sheet.foot.length) > MOST_CELLS;
  return sheet;
}
/** A text with \= in it (a sign that no formula comes after) as it shows. */
const plain = (text) => text.replace(/\\(?=[=＝])/g, '');
/** "Total = Price * Qty" -> its name and its formula. */
function headOf(text) {
  const at = text.search(/[^\\][=＝]/) + 1;
  const name = text.slice(0, at).trim();
  const formula = text.slice(at + 1).trim();
  const calculates = name && formula && !/[<>!]$/.test(name) && !/^[=＝]/.test(formula);
  return { text, name: plain(calculates ? name : text), formula: calculates ? formula : '' };
}
/** The names formulas may use. */
export const namesOf = (sheet) => (sheet.head?.cells || []).map(({ name }, i) => ({ key: nameKey(name), i })).filter(({ key }, i, all) => key && all.findIndex((n) => n.key === key) === i);
/** A cell's formula, or ''. */
export const formulaOf = (text) => (/^[=＝]/.test(text || '') ? text.slice(1).trim() : '');

// ---- Working it out --------------------------------------------------------------------------------------------------

/**
 * Everything in the table worked out: { sheet, cols: [{ name, letter, formula, kind, unit }], rows, foot }, where a row is
 * a list of cells { v, text, own, formula, error }: v the value (a number of numbers.js, a text, true, false or null), text
 * how it shows, own what the cell itself says, formula whether it was worked out, error a FormulaError. In formulas the names
 * are row 1, like in a spreadsheet.
 */
export function compute(sheet, { yes = 'Yes', no = 'No' } = {}) {
  const { width } = sheet;
  const names = namesOf(sheet);
  const heads = Array.from({ length: width }, (_, i) => sheet.head.cells[i] || { text: '', name: '', formula: '' });
  const all = [...sheet.rows, ...sheet.foot];
  const body = sheet.rows.length;
  const done = all.map(() => new Array(width));
  const columns = new Array(width);
  const trees = new Map();
  let deep = 0;

  const treeOf = (formula) => {
    let tree = trees.get(formula);
    if (!tree) {
      try {
        tree = read(formula, { names });
        // What only looks at whole columns is the same for every row.
        for (const node of nodes(tree)) node.fixed = node.type === 'call' && node.args.length === 1 && ['name', 'columns', 'cells'].includes(node.args[0].type);
      } catch (error) {
        tree = { error };
      }
      trees.set(formula, tree);
    }
    return tree;
  };
  const write = (v) => (typeof v === 'boolean' ? (v ? yes : no) : writeNumber(v));

  function cell(r, c) {
    const known = done[r][c];
    if (known) {
      if (known.busy) throw new FormulaError('self');
      return known;
    }
    const own = all[r].cells[c] || '';
    const formula = formulaOf(own) || (own || r >= body ? '' : heads[c].formula);
    if (!formula) return (done[r][c] = { v: own ? valueIn(plain(own)) : null, text: plain(own), own });
    const mine = (done[r][c] = { busy: true });
    if (++deep > 400) {
      deep--;
      done[r][c] = undefined;
      throw new FormulaError('deep');
    }
    try {
      const tree = treeOf(formula);
      if (tree.error) throw tree.error;
      const v = work(tree, about(r, c));
      Object.assign(mine, { v: v ?? null, text: v == null ? '' : typeof v === 'string' ? v : write(v) });
    } catch (error) {
      if (!(error instanceof FormulaError)) throw error;
      Object.assign(mine, { v: null, text: '', error });
    }
    deep--;
    return Object.assign(mine, { busy: false, own, formula: true });
  }
  const valueOf = (r, c) => {
    const { v, error } = cell(r, c);
    if (error) throw error;
    return v;
  };
  const down = (c, from, to) => Array.from({ length: Math.max(0, to - from) }, (_, k) => valueOf(from + k, c));
  const column = (c) => (columns[c] ||= down(c, 0, body));
  /** What a formula at this place can see. */
  const about = (r, c) => ({
    inRow: r < body,
    write,
    own: (name, alone) => ownAt(r >= body, c)(name, alone) && !(name.i === c && !alone && all.slice(body, r).some((row) => row.cells[c])),
    name: ({ i }) => {
      if (r < body) return valueOf(r, i);
      // Under the line a name is what its column has in this row, or else the last result above.
      for (let k = i === c ? r - 1 : r; k >= body; k--) if (all[k].cells[i]) return valueOf(k, i);
      throw new FormulaError('above', heads[i].name);
    },
    cell: (row, col) => {
      if (row === 1) return heads[col]?.name || null;
      return row - 2 < all.length && col < width ? valueOf(row - 2, col) : null;
    },
    column: ({ i }) => column(i),
    columns: (a, b) => Array.from({ length: Math.max(0, Math.min(b, width - 1) - a + 1) }, (_, k) => column(a + k)).flat(),
    cells: ({ top, bottom, left, right }) => {
      const out = [];
      for (let i = Math.max(top - 2, 0); i <= Math.min(bottom - 2, all.length - 1); i++) for (let k = left; k <= Math.min(right, width - 1); k++) out.push(valueOf(i, k));
      return out;
    },
    above: () => (r < body ? down(c, 0, r) : column(c)),
    once: (node, make) => (node.fixed ? (node.kept ??= { v: make() }).v : make()),
  });

  for (let r = 0; r < all.length; r++) for (let c = 0; c < width; c++) cell(r, c);
  const rows = done.slice(0, body);
  const cols = heads.map(({ name, formula }, c) => {
    const { kind, unit } = kindOf(rows.map((row) => row[c].v));
    // Results under each other show as many decimals as the one that needs most.
    const results = kind === 'number' ? rows.map((row) => row[c]).filter((x) => x.formula && typeof x.v === 'object' && x.v && !x.v.unit.date) : [];
    if (formula && results.length) {
      const places = Math.max(...results.map(({ v }) => (v.fixed && v.places != null ? v.places : placesOf(v))));
      for (const x of results) x.text = writeNumber(x.v, x.v.unit.before && places === 1 ? 2 : places);
    }
    return { name, letter: letterOf(c), formula, kind, unit };
  });
  return { sheet, cols, rows, foot: done.slice(body) };
}
/** The value of a cell. (4.50 looks like a price: what comes of it shows two decimals, too.) */
function valueIn(text) {
  const v = readNumber(text);
  return v ? (v.places === 2 && v.unit === NONE ? { ...v, least: 2 } : v) : text;
}
/** Whether a function's name in a formula is the function also where a column is called that: its own column can't be meant,
 *  and under the line =sum alone is a sum. */
const ownAt = (foot, c) => ({ key, i }, alone) => i === c || (foot && alone && isFunction(key) === key);
/** Whether a column has numbers, days or words: what most of its cells have. */
function kindOf(values) {
  const count = { number: 0, date: 0, text: 0 };
  let unit = NONE;
  for (const v of values) {
    if (v == null || v === '') continue;
    const kind = typeof v !== 'object' ? 'text' : v.unit === DATE ? 'date' : 'number';
    count[kind]++;
    if (kind === 'number' && unit === NONE) unit = v.unit;
  }
  const kind = count.number > count.date + count.text ? 'number' : count.date > count.number + count.text ? 'date' : 'text';
  return { kind, unit: kind === 'number' ? unit : kind === 'date' ? DATE : NONE };
}

/** The sum and the average of some cells' values, or null when there are no numbers among them. */
export function summary(values) {
  if (!values.some((v) => v && typeof v === 'object' && !v.unit.date)) return null;
  const at = { above: () => values };
  return { sum: work({ type: 'call', name: 'sum', args: [] }, at), average: work({ type: 'call', name: 'average', args: [] }, at) };
}

/** "Price, down" -> { col, down }, or null. */
export function sortOf(sheet, setting = sheet.settings.sort) {
  if (!setting) return null;
  const words = /[,\s]\s*(down|desc|descending|up|asc|ascending)$/i.exec(setting);
  const named = (name) => namesOf(sheet).find((n) => n.key === nameKey(name));
  const way = words && named(setting.slice(0, words.index));
  const at = way || named(setting);
  return at ? { col: at.i, down: !!way && /^d/i.test(words[1]) } : null;
}
/** The numbers of the rows in the order they show. compareText: the way the reader's language sorts words. */
export function order(grid, sort, compareText = (a, b) => (a < b ? -1 : a > b ? 1 : 0)) {
  const list = grid.rows.map((_, i) => i);
  if (!sort || !grid.cols[sort.col]) return list;
  const rank = (v) => (v == null || v === '' ? 3 : typeof v === 'object' ? 0 : 1);
  const key = (i) => grid.rows[i][sort.col];
  return list.sort((a, b) => {
    const [x, y] = [key(a), key(b)];
    // Empty ones last, whichever way it goes.
    if (rank(x.v) === 3 || rank(y.v) === 3) return rank(x.v) - rank(y.v) || a - b;
    const by = rank(x.v) - rank(y.v) || (typeof x.v === 'object' ? x.v.n - y.v.n : compareText(x.text, y.text));
    return (sort.down ? -by : by) || a - b;
  });
}

// ---- Finding things again --------------------------------------------------------------------------------------------
// Someone else may have changed the text meanwhile, so a change says which row and column it is about in their own words:
// a row as { foot, i, raw } (rowAt), a column as { i, name } (colAt).

export const rowAt = (sheet, i, foot = false) => ({ foot, i, raw: (foot ? sheet.foot : sheet.rows)[i]?.raw });
export const colAt = (sheet, i) => ({ i, name: sheet.head?.cells[i]?.name || '' });

/** Where that row is now, or -1. */
export function rowNow(sheet, { foot, i, raw }) {
  const list = foot ? sheet.foot : sheet.rows;
  const near = list.map((row, k) => k).filter((k) => list[k].raw === raw).sort((a, b) => Math.abs(a - i) - Math.abs(b - i));
  if (near.length) return near[0];
  // Another of its cells was changed: the row in its place that still has most of its words.
  // (Or a column was added or moved, so they may stand somewhere else in it.)
  const was = split(raw ?? '', sheet.sep, sheet.bars).filter(Boolean);
  const same = (row) => was.filter((c) => row.cells.includes(c)).length;
  const best = list.map((row, k) => ({ k, n: same(row) })).filter(({ n }) => n && n * 2 >= was.length).sort((a, b) => b.n - a.n || Math.abs(a.k - i) - Math.abs(b.k - i))[0];
  return best ? best.k : -1;
}
/** Where that column is now, or -1. */
export function colNow(sheet, { i, name }) {
  const is = (k) => (sheet.head?.cells[k]?.name || '') === name;
  if (i < sheet.width && is(i)) return i;
  const at = name ? (sheet.head?.cells || []).findIndex((c) => c.name === name) : -1;
  return at;
}

// ---- Changes ---------------------------------------------------------------------------------------------------------

const line = (sheet, cells, bars = sheet.bars) => join(cells, { sep: sheet.sep, bars });
const put = (code, at, remove, ...add) => {
  const lines = code.split('\n');
  lines.splice(at, remove, ...add);
  return lines.join('\n');
};
const padded = (cells, width) => Array.from({ length: Math.max(width, cells.length) }, (_, i) => cells[i] || '');
// (A row that starts with an empty cell has them only for that.)
const barsOf = (row) => row.raw.trim().startsWith('|') && !!row.cells[0];

/** The text with other names. When these need bars around them, the rows that start with an empty cell do, too. */
function withHead(code, sheet, names) {
  const text = join(names, { sep: sheet.sep, bars: sheet.bars, head: true });
  const next = put(code, sheet.head.line, 1, text);
  if (sheet.sep !== '|' || sheet.bars || !text.startsWith('|')) return next;
  const lines = next.split('\n');
  for (const { line: at, cells } of [...sheet.rows, ...sheet.foot]) if (!cells[0]) lines[at] = join(cells, { sep: '|', bars: true });
  return lines.join('\n');
}
/** A cell with a new text. */
export function setCell(code, row, col, text) {
  const sheet = parse(code);
  const r = rowNow(sheet, row);
  const c = colNow(sheet, col);
  if (r < 0 || c < 0) return null;
  const at = (row.foot ? sheet.foot : sheet.rows)[r];
  const cells = padded(at.cells, c + 1);
  if (cells[c] === text.trim()) return code;
  cells[c] = text;
  return put(code, at.line, 1, line(sheet, cells, sheet.bars || barsOf(at)));
}
/**
 * Several cells at once, from this column on: rows of texts (what someone pasted, or '' to empty them). rows: the rows they go
 * in, in the order they show; texts for more rows than that make new ones, and name(i) names a new column. A text
 * of undefined leaves its cell alone.
 */
export function fill(code, rows, col, texts, name = () => '') {
  let sheet = parse(code);
  const c = colNow(sheet, col);
  if (c < 0) return null;
  const wide = Math.max(...texts.map((cells) => cells.length)) + c;
  if (wide > sheet.width) {
    code = withHead(code, sheet, Array.from({ length: wide }, (_, i) => sheet.head.cells[i]?.text || (i < sheet.width ? '' : name(i))));
    sheet = parse(code);
  }
  const lines = code.split('\n');
  const more = [];
  texts.forEach((cells, k) => {
    const r = rows[k] ? rowNow(sheet, rows[k]) : -1;
    const at = r < 0 ? null : (rows[k].foot ? sheet.foot : sheet.rows)[r];
    if (!at && rows[k]?.foot) return;
    const now = padded(at?.cells || [], sheet.width);
    cells.forEach((text, i) => text !== undefined && (now[c + i] = text));
    if (at) lines[at.line] = line(sheet, now, sheet.bars || barsOf(at));
    else if (now.some(Boolean)) more.push(line(sheet, now));
  });
  lines.splice(endOf(sheet), 0, ...more);
  return lines.join('\n');
}
/** The line a new last row goes on. */
const endOf = (sheet) => (sheet.rows.at(-1)?.line ?? sheet.rule ?? sheet.head?.line ?? -1) + 1;

/** Where the rows of formulas are when one is put in, taken out or moved. now(i): the new number of row i, or null. */
function withRows(code, sheet, now) {
  return withFormulas(code, sheet, { row: (n) => (n < 2 || n - 2 >= sheet.rows.length + sheet.foot.length ? n : ((k) => (k == null ? null : k + 2))(now(n - 2))) });
}
/** The text with every formula in it rewritten (see rewrite() in formula.js). */
function withFormulas(code, sheet, changes) {
  const options = { names: namesOf(sheet) };
  const heads = sheet.head.cells.map((h, i) => (h.formula ? h.text.slice(0, h.text.length - h.formula.length) + rewrite(h.formula, changes, { ...options, own: ownAt(false, i) }) : h.text));
  const lines = (heads.some((text, i) => text !== sheet.head.cells[i].text) ? withHead(code, sheet, heads) : code).split('\n');
  for (const row of [...sheet.rows, ...sheet.foot]) {
    const cells = row.cells.map((text, i) => (formulaOf(text) ? `=${rewrite(formulaOf(text), changes, { ...options, own: ownAt(sheet.foot.includes(row), i) })}` : text));
    if (cells.some((text, i) => text !== row.cells[i])) lines[row.line] = line(sheet, cells, sheet.bars || barsOf(row));
  }
  return lines.join('\n');
}

/** A new row with these cells, after that one (null: before the first; undefined: at the end). */
export function addRow(code, cells, after) {
  const sheet = parse(code);
  if (!sheet.head) return null;
  const r = after === undefined ? sheet.rows.length - 1 : after === null ? -1 : rowNow(sheet, after);
  if (after && r < 0) return null;
  const at = r < 0 ? (sheet.rows[0]?.line ?? endOf(sheet)) : r === sheet.rows.length - 1 ? endOf(sheet) : sheet.rows[r].line + 1;
  const text = line(sheet, padded(cells, sheet.width));
  return put(withRows(code, sheet, (i) => (i > r ? i + 1 : i)), at, 0, text);
}
export function removeRow(code, row) {
  const sheet = parse(code);
  const r = rowNow(sheet, row);
  if (r < 0) return null;
  const list = row.foot ? sheet.foot : sheet.rows;
  const k = row.foot ? r + sheet.rows.length : r;
  let next = withRows(code, sheet, (i) => (i === k ? null : i > k ? i - 1 : i));
  next = put(next, list[r].line, 1);
  // The line over the totals goes with the last of them.
  return row.foot && list.length === 1 ? put(next, sheet.ends, 1) : next;
}
/** Move a row to the place of another (both among the rows, or both under the line). */
export function moveRow(code, row, to) {
  const sheet = parse(code);
  const r = rowNow(sheet, row);
  const list = row.foot ? sheet.foot : sheet.rows;
  if (r < 0) return null;
  if (to < 0 || to >= list.length || to === r) return code;
  const first = row.foot ? sheet.rows.length : 0;
  const order = list.map((_, i) => i);
  order.splice(to, 0, ...order.splice(r, 1));
  const next = withRows(code, sheet, (i) => (i < first || i >= first + list.length ? i : first + order.indexOf(i - first)));
  const lines = next.split('\n');
  const texts = list.map(({ line: at }) => lines[at]);
  list.forEach(({ line: at }, i) => (lines[at] = texts[order[i]]));
  return lines.join('\n');
}

/** Every row with its cells changed by edit(cells, head): head for the line of names. */
function eachRow(code, edit) {
  const sheet = parse(code);
  const { head, rule, width } = sheet;
  const lines = withHead(code, sheet, edit(padded(head.cells.map((h) => h.text), width), true)).split('\n');
  if (rule != null && lines[rule].includes('|')) lines[rule] = join(edit(padded(split(lines[rule], '|'), width), false).map((c) => c || '---'), { sep: '|', bars: sheet.bars, rule: true });
  for (const row of [...sheet.rows, ...sheet.foot]) lines[row.line] = line(sheet, edit(padded(row.cells, width), false), sheet.bars || barsOf(row));
  return lines.join('\n');
}
/** A new column with this name (and formula) in place i. */
export function addColumn(code, i, text) {
  const sheet = parse(code);
  if (!sheet.head) return text;
  const at = Math.max(0, Math.min(i, sheet.width));
  const next = withFormulas(code, sheet, { col: (c) => (c >= at ? c + 1 : c) });
  return eachRow(next, (cells, head) => [...cells.slice(0, at), head ? text : '', ...cells.slice(at)]);
}
export function removeColumn(code, col) {
  const sheet = parse(code);
  const c = colNow(sheet, col);
  if (c < 0 || sheet.width < 2) return c < 0 ? null : code;
  const next = withFormulas(code, sheet, { col: (i) => (i === c ? null : i > c ? i - 1 : i) });
  return about(eachRow(next, (cells) => cells.filter((_, i) => i !== c)), sheet, col.name, null);
}
export function moveColumn(code, col, to) {
  const sheet = parse(code);
  const c = colNow(sheet, col);
  if (c < 0) return null;
  if (to < 0 || to >= sheet.width || to === c) return code;
  const order = Array.from({ length: sheet.width }, (_, i) => i);
  order.splice(to, 0, ...order.splice(c, 1));
  return eachRow(withFormulas(code, sheet, { col: (i) => (i < order.length ? order.indexOf(i) : i) }), (cells) => order.map((i) => cells[i]));
}
/** A column with another name or formula. Formulas and settings with the old name follow. */
export function setHead(code, col, text) {
  const sheet = parse(code);
  const c = colNow(sheet, col);
  if (c < 0) return null;
  const { name } = headOf(text.trim());
  const key = nameKey(col.name);
  let next = code;
  const first = namesOf(sheet).find((n) => n.key === key)?.i === c;
  if (key && first && nameKey(name) && name !== col.name) next = about(withFormulas(code, sheet, { name: (k) => (k === key ? name : undefined) }), sheet, col.name, name);
  const heads = padded(parse(next).head.cells.map((h) => h.text), c + 1);
  heads[c] = text;
  return withHead(next, parse(next), heads);
}
/** The settings with a column's new name in them, or without it. */
function about(code, sheet, was, name) {
  const key = nameKey(was);
  if (!key) return code;
  let next = code;
  const { x, y, sort } = sheet.settings;
  if (x && nameKey(x) === key) next = setSetting(next, 'x', name);
  const ys = y ? listOf(sheet, y) : [];
  if (ys.some((n) => nameKey(n) === key)) next = setSetting(next, 'y', ys.map((n) => (nameKey(n) === key ? name : n)).filter(Boolean).join(', '));
  const by = sortOf(sheet, sort);
  if (by && by.col === namesOf(sheet).find((n) => n.key === key)?.i) next = setSetting(next, 'sort', name && `${name}${by.down ? ', down' : ''}`);
  return next;
}
/** "Rent, Food" -> the names in it. Names may have commas themselves. */
export function listOf(sheet, setting) {
  const names = sheet.head ? sheet.head.cells.map((c) => c.name).filter(Boolean) : [];
  const out = [];
  let rest = (setting || '').slice(0, 4000).trim(); // (nobody writes more names than that)
  while (rest) {
    const name = names.filter((n) => nameKey(rest).startsWith(nameKey(n)) && /^\s*(?:,|$)/.test(rest.slice(n.length))).sort((a, b) => b.length - a.length)[0];
    const cut = name ? name.length : rest.indexOf(',') < 0 ? rest.length : rest.indexOf(',');
    if (name) out.push(name);
    rest = rest.slice(cut).replace(/^\s*,?\s*/, '');
  }
  return out;
}

/** What a column's total is: 'sum', 'average'..., 'other' for a formula of one's own, or ''. */
export function totalOf(sheet, c) {
  const formula = formulaOf(sheet.foot.map((row) => row.cells[c]).find((text) => formulaOf(text)));
  const word = nameKey(formula).replace(/\(\)$/, '');
  return !formula ? '' : isFunction(word) || 'other';
}
/** Put a total (a function's name, or '' for none) under a column. label: what a new row of totals is called. */
export function setTotal(code, col, name, label = 'Total') {
  const sheet = parse(code);
  const c = colNow(sheet, col);
  if (c < 0) return null;
  const had = sheet.foot.findIndex((row) => formulaOf(row.cells[c]));
  if (had < 0 && !name) return code;
  if (had >= 0) {
    const cells = padded(sheet.foot[had].cells, sheet.width);
    cells[c] = name ? `=${name}` : '';
    // A row with nothing but its label goes.
    if (!name && !cells.some((text, i) => text && i) && !formulaOf(cells[0])) return removeRow(code, rowAt(sheet, had, true));
    return put(code, sheet.foot[had].line, 1, line(sheet, cells, sheet.bars || barsOf(sheet.foot[had])));
  }
  // In the first row of totals that has room, or in a new one.
  const free = sheet.foot.findIndex((row) => !row.cells[c]);
  if (free >= 0) return setCell(code, rowAt(sheet, free, true), col, `=${name}`);
  const cells = padded([], sheet.width);
  if (c) cells[0] = label;
  cells[c] = `=${name}`;
  const text = line(sheet, cells);
  if (sheet.foot.length) return put(code, sheet.foot.at(-1).line + 1, 0, text);
  const at = sheet.ends ?? endOf(sheet);
  // (Under the names a line of dashes is only decoration, so a table without rows needs two.)
  const rules = sheet.ends != null ? [] : sheet.rows.length || sheet.rule != null ? ['---'] : ['---', '---'];
  return put(code, sheet.ends != null ? at + 1 : at, 0, ...rules, text);
}

/** A setting with another value; '' or null takes it out. */
export function setSetting(code, key, value) {
  const sheet = parse(code);
  const at = sheet.set[key];
  if (at != null) return value ? put(code, at, 1, `${key}: ${value}`) : put(code, at, 1);
  if (!value) return code;
  // After the others, or under the table with an empty line between.
  const lines = Object.values(sheet.set);
  if (lines.length) return put(code, Math.max(...lines) + 1, 0, `${key}: ${value}`);
  const text = code.trimEnd();
  return `${text}${text ? '\n\n' : ''}${key}: ${value}`;
}

// ---- Other forms -----------------------------------------------------------------------------------------------------

/** Text from a spreadsheet, a web page or a CSV file as rows of texts, or null when it is just some words. */
export function pasted(text) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n').filter((l) => !isRule(l));
  const sep = lines.some((l) => l.includes('\t')) ? '\t' : separatorOf(lines);
  if (lines.length < 2 && !lines[0]?.includes('\t')) return null;
  // (Commas in sentences aren't cells: every line has as many of them.)
  const bars = lines[0].trim().startsWith('|');
  const rows = lines.map((l) => split(l, sep, bars));
  if (sep !== '\t' && rows.some((r) => r.length !== rows[0].length)) return lines.map((l) => [l.trim()]);
  return rows;
}
/** The table as a Markdown one, with results in place of the formulas. */
export function toMarkdown(grid, rows = grid.rows) {
  // (Markdown takes \\| for a backslash and the end of a cell: before a bar each backslash is written twice.)
  const row = (cells) => `| ${cells.map((c) => c.replace(/(\\*)\|/g, '$1$1\\|').replace(/\n/g, ' ')).join(' | ')} |`;
  return [
    row(grid.cols.map((c) => c.name)),
    row(grid.cols.map((c) => (c.kind === 'number' ? '---:' : '---'))),
    ...[...rows, ...grid.foot].map((cells) => row(cells.map((c) => (c.error ? '?' : c.text)))),
  ].join('\n');
}
/** The table as text for a spreadsheet. */
export const toTabs = (rows) => rows.map((cells) => cells.map((c) => c.replace(/[\t\n]/g, ' ')).join('\t')).join('\n');
export { quoted };
