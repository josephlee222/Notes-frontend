// The tables in a note's text: the Markdown ones and this module's own ```table and ```chart blocks. Where they are, and how
// one turns into the other. Everything here is plain functions of the text, so mdtables.test.js can test them; panel.js
// draws them. At the end: the examples of the panel's cheat sheet.
import { t } from 'notes-kit';
import { isTotal, nodes, read } from './formula.js';
import { number, readNumber, writeNumber } from './numbers.js';
import { compute, formulaOf, namesOf, order, parse, setSetting, sortOf, toMarkdown } from './sheet.js';
import { sameUnit } from './units.js';

// ---- What a line of Markdown starts ----------------------------------------------------------------------------------

const ITEM = /^(?:[-+*]|(\d{1,9})[.)])(?= |$)/;
const FOOTNOTE = /^\[\^[^\]\s]{1,200}\]:/;
const HEADING = /^#{1,6}(?= |$)/;
const RULE = /^(?:(?:\* *){3,}|(?:- *){3,}|(?:_ *){3,})$/;
const UNDERLINE = /^(?:=+|-+) *$/;
const FENCE = /^(?:(`{3,})([^`]*)|(~{3,})(.*)|(\${2,})[^$]*)$/; // (code, or a formula between $$)
const BLOCKS =
  'address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|' +
  'frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul';
// What HTML starts with and what it goes on to (null: an empty line).
const HTML = [
  [/^<(?:script|pre|style|textarea)(?=[\s>]|$)/i, /<\/(?:script|pre|style|textarea)>/i],
  [/^<!--/, /-->/],
  [/^<\?/, /\?>/],
  [/^<![a-z]/i, />/],
  [/^<!\[CDATA\[/, /\]\]>/],
  [new RegExp(`^</?(?:${BLOCKS})(?=[\\s/>]|$)`, 'i'), null],
];
// Any other tag alone on its line. (Not in the middle of a text.)
const TAG = /^<(?:[a-z][a-z\d-]*(?:\s+[a-z_:][\w.:-]*(?:\s*=\s*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?)*\s*\/?|\/[a-z][a-z\d-]*\s*)>\s*$/i;

/** The block that starts with these words of a line: { type, … }, or null for a text. inText: whether the line before is one. */
function blockAt(words, inText) {
  if (!/^[#*\-_`~$<]/.test(words)) return null;
  if (HEADING.test(words)) return { type: 'heading' };
  if (RULE.test(words)) return { type: 'rule' };
  const [, ticks, info, tildes, info2, dollars] = FENCE.exec(words) || [];
  const sign = ticks || tildes || dollars;
  if (sign) return { type: 'fence', sign, language: (info || info2 || '').trim().split(' ')[0].toLowerCase() };
  const html = HTML.find(([begin]) => begin.test(words)) || (!inText && TAG.test(words) && [TAG, null]);
  return html ? { type: 'html', end: html[1] } : null;
}
/** A line with spaces for its tabs, which go to the next fourth column. */
const untab = (line) => line.split('\t').reduce((text, part) => text + ' '.repeat(4 - (text.length % 4)) + part);
const indentOf = (text) => text.search(/[^ ]/); // (-1: an empty line)

/** The cells of a line of a Markdown table. */
function cellsOf(line) {
  const text = line.trim();
  const cells = [];
  let cell = '';
  let from = 0;
  for (const { 0: sign, index } of text.matchAll(/\\[\\|]|\|/g)) {
    if (sign === '\\\\') continue;
    cell += text.slice(from, index);
    from = index + sign.length;
    if (sign !== '|') cell += '|';
    else if (index) {
      cells.push(cell.trim());
      cell = '';
    }
  }
  if (from < text.length || !cells.length) cells.push((cell + text.slice(from)).trim());
  return cells;
}
/** Whether a line can be the one under a table's names: | :--- | ---: | */
const isUnder = (words) => /[|:]/.test(words) && /^[-:| ]+$/.test(words) && cellsOf(words).every((c) => /^:?-+:?$/.test(c));

/** A cell's text without the backslashes that only Markdown needs: "\$4.50" is $4.50. (Where one keeps a star from making
 *  bold letters it stays, or the text would change.) */
function bare(text) {
  if (!text.includes('\\') || text.includes('`')) return text;
  const all = text.replace(/\\([!-/:-@[-`{-~])/g, '$1');
  return /\*[^\s*]|~~|\]\(/.test(all) ? text.replace(/\\([!-')+-/:-@^_{-}])/g, '$1') : all;
}

// ---- Finding the tables ----------------------------------------------------------------------------------------------

const DEEPEST = 50; // lists and quotes in each other

/**
 * The tables of a note in their order: { kind: 'markdown' | 'table' | 'chart', start, end, text, title, cells and aligns, or code }. start and
 * end are its place in the content (whole lines), text is its source with \n for the line ends, title the heading above it.
 * cells: the rows of a Markdown table, its names first, and aligns: the line under them (:---, ---:); code: the text in one of our blocks. This goes through the lines the
 * way the app's own reader of Markdown does. Tables in lists and quotes are left out: what comes in their place would have to
 * be written like the lines around it.
 */
export function tablesIn(content) {
  const found = [];
  const around = []; // the lists and quotes the line before is in: { quote } or { width, empty }
  let leaf = null; // the block it is part of: { type: 'text' | 'table' | 'fence' | 'html', … }
  let title = '';

  const parts = content.split(/(\r\n?|\n)/); // a line, what ends it, the next line…
  for (let i = 0, start = 0; i < parts.length; i += 2) {
    if (i && i === parts.length - 1 && !parts[i]) break; // (a line end at the end starts no other line)
    readLine({ raw: parts[i], start, end: start + parts[i].length });
    start += parts[i].length + (parts[i + 1]?.length || 0);
  }
  return placed(found.map(({ cells, lines, ...table }) => ({
    ...table,
    title: bare(table.title),
    text: content.slice(table.start, table.end).replace(/\r\n?/g, '\n'),
    ...(cells ? { cells: cells.map((row) => row.map(bare)) } : { code: lines.join('\n') }),
  })));

  function readLine(line) {
    let rest = line.raw.includes('\t') ? untab(line.raw) : line.raw;
    let indent = indentOf(rest);
    const skip = (n) => {
      rest = rest.slice(n);
      indent = indentOf(rest);
    };
    // The lists and quotes that go on in this line…
    let depth = 0;
    for (; depth < around.length; depth++) {
      const it = around[depth];
      if (it.quote) {
        if (indent < 0 || indent > 3 || rest[indent] !== '>') break;
        skip(indent + (rest[indent + 1] === ' ' ? 2 : 1));
      } else {
        // (An item that starts with an empty line ends with the second one.)
        if (it.empty === 2 || (indent >= 0 && indent < it.width)) break;
        if (it.empty) it.empty = indent < 0 ? 2 : 0;
        if (indent >= 0) skip(it.width);
      }
    }
    // …and the ones that start in it.
    while (indent >= 0 && indent < 4 && depth < DEEPEST && !(depth === around.length && /fence|html/.test(leaf?.type))) {
      const words = rest.slice(indent);
      const note = FOOTNOTE.exec(words);
      const [mark, number] = (!RULE.test(words) && ITEM.exec(words)) || [];
      const space = mark ? indentOf(words.slice(mark.length)) : 0;
      if (mark) {
        // In the middle of a text only an item with words starts a list, and only number 1.
        if (leaf?.type === 'text' && depth === around.length && (space < 0 || (number && Number(number) !== 1))) break;
      } else if (!note && words[0] !== '>') break;
      around.length = depth++;
      leaf = null;
      if (mark) {
        const width = indent + mark.length + (space < 0 || space > 4 ? 1 : space);
        around.push({ width, empty: space < 0 ? 1 : 0 });
        skip(width);
      } else {
        around.push(note ? { width: 4 } : { quote: true });
        skip(indent + (note ? note[0].length : words[1] === ' ' ? 2 : 1));
      }
    }
    const words = rest.slice(Math.max(indent, 0));
    if (depth < around.length) {
      // More text right under the text of an item or a quote goes on with it, also when it looks like a table.
      if (leaf?.type === 'text' && indent >= 0 && (indent > 3 || !blockAt(words, true))) {
        leaf.head = null;
        if (TAG.test(words)) leaf = null;
        return;
      }
      around.length = depth;
      leaf = null;
    }
    readBlock(words, indent, line);
  }

  /** What the line says when the lists and quotes around it are taken off. */
  function readBlock(words, indent, { raw, start, end }) {
    const top = !around.length;
    if (leaf?.type === 'fence') {
      const { table, sign } = leaf;
      const last = words.trimEnd();
      if (table) table.end = end;
      if (indent < 4 && last.length >= sign.length && last === sign[0].repeat(last.length)) leaf = null;
      else table?.lines.push(raw.slice(Math.min(leaf.indent, Math.max(raw.search(/[^ ]|$/), 0))));
      return;
    }
    if (leaf?.type === 'html') {
      if (leaf.end ? leaf.end.test(words) : indent < 0) leaf = null;
      return;
    }
    const inText = leaf?.type === 'text';
    if (indent < 0 || (indent > 3 && !inText)) {
      leaf = null;
      return;
    }
    if (inText && indent < 4) {
      if (UNDERLINE.test(words)) {
        // (Settings between two lines of dashes at the top of a note look like a heading, too.)
        if (top && !(leaf.start < 10 && /^---[ \t]*[\r\n]/.test(content))) title = leaf.words.join(' ');
        leaf = null;
        return;
      }
      const { head } = leaf;
      if (head && isUnder(words) && head.cells().length === cellsOf(words).length) {
        leaf = TAG.test(head.words) ? { type: 'html' } : { type: 'table', table: { kind: 'markdown', start: head.start, end, title, cells: [head.cells()], aligns: cellsOf(words) } };
        if (top && leaf.table) found.push(leaf.table);
        return;
      }
    }
    const block = indent < 4 ? blockAt(words, inText) : null;
    if (block) {
      leaf = block.type === 'fence' || (block.type === 'html' && !block.end?.test(words)) ? { ...block, indent } : null;
      if (top && block.type === 'heading') title = headingOf(words);
      if (top && block.type === 'fence' && /^(?:table|chart)$/.test(block.language)) found.push((leaf.table = { kind: block.language, start, end, title, lines: [] }));
    } else if (leaf?.type === 'table') {
      leaf.table.end = end;
      if (top) leaf.table.cells.push(cellsOf(raw));
    } else {
      if (!inText) leaf = { type: 'text', start, words: [] };
      if (top) leaf.words.push(words.trim());
      leaf.head = indent < 4 && words.trim() !== '|' ? { words, start, cells: () => cellsOf(top ? raw : words) } : null;
    }
  }
}
/** "## Trip ##" -> "Trip" */
function headingOf(words) {
  const text = words.replace(/^#+/, '').trim();
  let end = text.length;
  while (text[end - 1] === '#') end--;
  return end && text[end - 1] !== ' ' ? text : text.slice(0, end).trim();
}

// ---- Finding one again -----------------------------------------------------------------------------------------------
// The note may have changed since its tables were looked for: a table is then known by its text, and among several with the
// same text by its heading and its place.

const firstLine = ({ cells, code }) => (cells ? cells[0].join('|') : code.trim().split('\n', 1)[0]);
// What tables have in common, the most first.
const COMMON = [(x) => [x.kind, x.title, x.text], (x) => [x.kind, x.text], (x) => [x.kind, x.title, firstLine(x)]].map((of) => (x) => of(x).join('\0'));
/** The tables, each with its place among the ones like it: `like`, a { key, i, n } for each of COMMON. */
function placed(tables) {
  const groups = COMMON.map((keyOf) => {
    const group = new Map();
    for (const table of tables) {
      const key = keyOf(table);
      if (!group.has(key)) group.set(key, []);
      group.get(key).push(table);
    }
    return group;
  });
  const like = (table) => groups.map((group, k) => ((key) => ({ key, i: group.get(key).indexOf(table), n: group.get(key).length }))(COMMON[k](table)));
  return tables.map((table) => Object.defineProperty(table, 'like', { value: like(table) }));
}
/** The table that was in this place among the ones like it; null when one of those is gone or different now: it may be this one. */
function again(tables, table, k) {
  const { key, i, n } = table.like[k];
  const now = tables.filter((x) => x.like[k].key === key);
  if (now.length <= n) return now.length === n ? now[i] : null;
  return k > 1 ? null : now.sort((a, b) => Math.abs(a.start - table.start) - Math.abs(b.start - table.start))[0];
}
/** The same table among these, or null. */
const find = (tables, table) => again(tables, table, 0) || again(tables, table, 1);

/** This table as the content has it now, also when someone typed in it since; null when it is gone. */
export function tableNow(content, table) {
  const tables = tablesIn(content);
  return find(tables, table) || again(tables, table, 2);
}
/** The content with this text in the table's place, or null when the table isn't there any more. */
export function replaceTable(content, table, text) {
  const now = find(tablesIn(content), table);
  if (!now) return null;
  const end = /\r\n?|\n/.exec(content)?.[0] || '\n';
  const [before, after] = [content.slice(0, now.start), content.slice(now.end)];
  let put = text.replace(/\n/g, end);
  // A Markdown table needs an empty line above and below, or it is taken for more of the text there (and the text for a row).
  if (!/^[`~]{3}/.test(text)) {
    const above = before.replace(/(?:\r\n?|\n)$/, '');
    if (/[^ \t\r\n]/.test(above.slice(Math.max(above.lastIndexOf('\n'), above.lastIndexOf('\r')) + 1))) put = end + put;
    if (/^(?:\r\n?|\n)[ \t]*[^ \t\r\n]/.test(after)) put += end;
  }
  return before + put + after;
}

// ---- One kind to the other -------------------------------------------------------------------------------------------

/** A cell's text without the stars of **bold**. */
const unmarked = (text) => (text.length > 60 ? text : text.replace(/^[*_]+|[*_]+$/g, '').trim());
const numberIn = (text) => {
  const v = readNumber(unmarked(text));
  return v && !v.unit.date ? v : null;
};

/** Cells as the line of a block that says the same, or undefined for a row of nothing but dashes, which a block has no line for.
 *  bars: whether the line of names has | at both ends; without it, this is the line of names. */
function lineOf(cells, bars) {
  const head = bars == null;
  const want = cells.map((text) => text.replace(/\t/g, ' '));
  if (!head) while (want.length > 1 && !want.at(-1)) want.pop();
  const text = want.map((c) => (c ? ` ${c.replace(/\|/g, '\\|')} ` : ' ')).join('|');
  // With | at both ends like the names, or when sheet.js would read something else without them.
  const lines = [text.trim(), `|${text}|`];
  return (bars ? lines.reverse() : lines).find((line) => {
    const sheet = parse(head ? line : `${bars ? '| a | b |' : 'a | b'}\n${line}`);
    const got = head ? sheet.head?.cells.map((c) => c.text) : sheet.rows[0]?.cells;
    return sheet.sep === '|' && got?.length === want.length && got.every((c, i) => c === want[i]);
  });
}
/** A table's cells for a block. In "Speed (v = d/t)" or "=> next" comes no formula after the =, so that is written \=. */
function cellsFor([names, ...rows]) {
  const { head } = parse(lineOf(names));
  const known = { names: namesOf({ head }) };
  const calculates = (formula, head) => {
    try {
      const all = [...nodes(read(formula, known))];
      // (“n=30” over a column says how many there were.)
      return !all.some((node) => node.type === 'unknown') && (!head || all.some((node) => /^(?:name|cell|cells|columns|call)$/.test(node.type)));
    } catch {
      return false;
    }
  };
  const signs = (text) => text.replace(/(?=[=＝])/g, '\\');
  return [
    names.map((text, i) => (!head.cells[i].formula || calculates(head.cells[i].formula, true) ? text : signs(text))),
    ...rows.map((cells) => cells.map((text) => (!/^[=＝]/.test(text) || calculates(formulaOf(text)) ? text : signs(text)))),
  ];
}
/** The cells of a last row that adds up the ones above, with =sum for each number that is the sum of its column; or null. */
function totalsOf(head, rows, bars) {
  const cells = rows.at(-1).cells;
  if (rows.length < 2 || !isTotal(cells.find(Boolean) || '') || !cells.some((text, c) => c && numberIn(text))) return null;
  const sums = cells.map((text, c) => (c && numberIn(text) ? '=sum' : text));
  const sheet = parse([head, ...rows.slice(0, -1).map((row) => row.line), '---', lineOf(sums, bars)].join('\n'));
  if (sheet.big) return cells;
  const { cols, foot } = compute(sheet);
  if (!cols.some((col, c) => col.kind === 'number' && sums[c] === '=sum')) return null;
  return cells.map((text, c) => {
    const { v } = foot[0][c] || {};
    const own = numberIn(text);
    const same = sums[c] === '=sum' && cols[c].kind === 'number' && v && Math.abs(v.n - own.n) <= Math.abs(own.n) * 1e-12 && sameUnit(v.unit, own.unit);
    return same ? '=sum' : text;
  });
}

/** The line under the names that keeps the columns on the side they are on (:--- | :---: | ---:), or '' when they are there
 *  anyway: numbers at the right, all else at the left. */
function sidesOf(text, aligns) {
  const sheet = aligns.some((c) => c.includes(':')) && parse(text);
  if (!sheet || sheet.big) return '';
  const { cols } = compute(sheet);
  const own = aligns.map((c, i) => (c.includes(':') && !(cols[i]?.kind === 'number' && /^-+:$/.test(c)) ? c.replace(/-+/, '---') : '---'));
  return own.some((c) => c.includes(':')) ? own.join(' | ') : '';
}
/** A Markdown table as a ```table block with the same cells. chart: with a chart of its numbers. */
export function toBlock({ cells: all, aligns = [] }, { chart = false } = {}) {
  const [names, ...body] = cellsFor(all);
  const head = lineOf(names);
  const { bars } = parse(head);
  const rows = body.map((cells) => ({ cells, line: lineOf(cells, bars) })).filter((row) => row.line);
  const totals = rows.length ? totalsOf(head, rows, bars) : null;
  const lines = rows.map((row) => row.line);
  if (totals) lines.splice(-1, 1, '---', lineOf(totals, bars));
  const under = sidesOf([head, ...lines].join('\n'), aligns);
  const text = [head, ...(under ? [bars ? `| ${under} |` : under] : []), ...lines].join('\n');
  const code = chart ? setSetting(text, 'chart', 'columns') : text;
  const fence = '`'.repeat((code.match(/`{3,}/g) || []).reduce((most, run) => Math.max(most, run.length), 2) + 1);
  return `${fence}table\n${code}\n${fence}`;
}

/** One of our blocks as a Markdown table with its results, in the order it shows; null when there is nothing in it. words:
 *  { yes, no, compareText } in the reader's language. */
export function toPlain(table, { compareText, ...words } = {}) {
  const sheet = parse(table.code);
  if (!sheet.head || sheet.big) return null;
  const grid = compute(sheet, words);
  return toMarkdown(grid, order(grid, sortOf(sheet), compareText).map((i) => grid.rows[i]));
}

// ---- The cheat sheet -------------------------------------------------------------------------------------------------

/** The table its examples are about. */
export const SAMPLE = 'Item | Price | Qty | Shop\nRice | $4.50 | 2 | Market\nEggs | $3.20 | 3 | Farm\nTea | $5.50 | 1 | Market';

/** What a formula comes to in the first row of the sample, or under its prices. */
function resultOf(formula, under) {
  const [names, first, ...rest] = SAMPLE.split('\n');
  const lines = under ? [SAMPLE, '---', `Total | ${formula}`] : [names, `${first} | ${formula}`, ...rest];
  const { rows, foot } = compute(parse(lines.join('\n')), { yes: t('Yes'), no: t('No') });
  return (under ? foot[0][1] : rows[0][4]).text;
}
const example = (code, text) => ({ code, text, result: resultOf(code) });
const other = (code, text, result = '') => ({ code, text, result }); // (not about the sample)

/** The parts of the cheat sheet: [{ title, hint, intro, sample, examples: [{ code, text, result }], note }]. hint: the
 *  functions in it; sample: show the table, with the names of its columns or the letters of its cells. */
export const guide = () => [
  {
    title: t('Formulas'),
    intro: t('Start with = and use the names of the columns. The results here are for the first row of this table:'),
    sample: 'names',
    examples: [
      example('=Price * Qty', t('In a cell: the price times the quantity in its row')),
      other('Total = Price * Qty', t('In the name of a column: every row works it out')),
      other('=sum', t('In a row under a line (---): everything above it in the column'), resultOf('=sum', true)),
      example('=(Price + 1) * Qty', t('+ - * / and brackets work as in school')),
    ],
    note: t('For a total you can also press the name of a column and pick one.'),
  },
  {
    title: t('Percent'),
    examples: [
      example('=Price + 9%', t('9% more, such as tax')),
      example('=Price - 20%', t('20% off')),
      example('=20% of Price', t('A part of it')),
      example('=percent(Price / sum(Price))', t('Its share of the whole column')),
    ],
  },
  {
    title: t('Other cells'),
    intro: t('Every cell has a name of its own: the letter of its column and the number of its row.'),
    sample: 'letters',
    examples: [
      example('=B2', t('The cell in column B, row 2')),
      example('=sum(B2:B4)', t('All cells from B2 to B4')),
      example('=sum(B:B)', t('The whole column B, just like sum(Price)')),
      other('=sum(Jan, Feb, Mar)', t('Several columns: only their cells in this row')),
      other('=[Price/kg] * 2', t('A name with signs in it, or a number at its start, goes in square brackets')),
    ],
  },
  {
    title: t('Adding up'),
    hint: 'sum, average, median, min, max, count, product, stdev',
    examples: [
      example('=sum(Price)', t('The whole column added up')),
      example('=average(Price)', t('The average')),
      example('=median(Price)', t('The one in the middle')),
      example('=min(Price)', t('The smallest')),
      example('=max(Price)', t('The largest')),
      example('=count(Item)', t('How many cells have something in them')),
      example('=product(Qty)', t('All of them multiplied')),
      example('=stdev(Price)', t('How far they are spread (standard deviation)')),
    ],
  },
  {
    title: t('Rounding and more'),
    hint: 'round, floor, ceil, roundup, rounddown, abs, sqrt, mod',
    examples: [
      example('=round(Price / 7, 2)', t('Rounded to 2 decimals. Without the 2: to a whole number')),
      example('=floor(Price)', t('Rounded down')),
      example('=ceil(Price)', t('Rounded up')),
      example('=roundup(Price / 7, 1)', t('Rounded up to 1 decimal')),
      example('=rounddown(Price / 7, 1)', t('Rounded down to 1 decimal')),
      example('=Qty ^ 2', t('The quantity times itself (to the power of 2)')),
      example('=abs(Qty - 5)', t('Without the minus sign')),
      example('=sqrt(Qty)', t('The square root')),
      example('=mod(7, Qty)', t('What is left when 7 is divided by the quantity')),
      example('=Item & " x" & Qty', t('Words and numbers put together')),
    ],
  },
  {
    title: t('Only if…'),
    hint: 'if, and, or, not, countif, sumif, averageif',
    examples: [
      example('=if(Qty > 1, "many", "one")', t('The first when it is true, otherwise the second')),
      example('=and(Qty > 1, Price < 5)', t('Yes when all of them are true')),
      example('=or(Qty > 5, Price < 5)', t('Yes when at least one of them is true')),
      example('=not(Qty > 1)', t('Yes when it isn’t true')),
      example('=countif(Shop, "Market")', t('How many rows have this word')),
      example('=countif(Price, ">5")', t('How many are more than 5')),
      example('=sumif(Shop, "Market", Price)', t('The prices of the rows with this word added up')),
      example('=averageif(Shop, "Market", Price)', t('And their average')),
    ],
  },
  {
    title: t('Dates'),
    hint: 'today',
    intro: t('Write a date with the year first, like {date}.', { date: '2026-12-31' }),
    examples: [
      example('=today()', t('The day it is')),
      example('=today() + 30', t('30 days from now')),
      other('=Due - today()', t('How many days there are until the date under Due')),
    ],
  },
  {
    title: t('Lines of sums'),
    intro: t('“{name}” in the Insert menu is like a paper with a calculator in it: every line has its result beside it.', { name: t('Calculation') }),
    examples: [
      other('Rent = 1200', t('A line with a name, to use further down'), writeNumber(number(1200))),
      other('Food = 85 * 4', '', writeNumber(number(340))),
      other('total', t('Everything above it'), writeNumber(number(1540))),
      other('Left = 2500 - Rent - Food', '', writeNumber(number(960))),
      other('20% of 350', '', writeNumber(number(70))),
    ],
  },
];
