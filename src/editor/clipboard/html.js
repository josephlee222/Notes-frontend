import { SAFE_URL } from '../extensions/media';
import { looksLikeMarkdown } from './plainText';
import { wordLists } from './wordLists';

// Makes HTML from other programs and pages say plainly what it shows, for the editor's own reader (the schema's parse
// rules), which passes over everything it has no form for: ticks, merged cells, Word's lists, lines that are a <div>
// each. A chunk of its own, fetched when an editor gets the focus.
//
// The HTML is a stranger's: it is only ever read in a document of its own, where nothing runs or loads.

const JUNK = 'style,script,title,meta,link,xml,svg,template,br.Apple-interchange-newline,.EOP,[style*="display:none"],[style*="display: none"]';
const BLOCKS = 'address,article,aside,blockquote,center,dd,details,div,dl,dt,fieldset,figcaption,figure,footer,form,h1,h2,h3,h4,h5,h6,header,hr,li,main,nav,ol,p,pre,section,summary,table,ul';
// Blocks that keep their inside as it is.
const WHOLE = /^(h[1-6]|hr|pre|table)$/;

const all = (el, what) => [...el.querySelectorAll(what)];
const styleOf = (el) => el.getAttribute('style') || '';
const unwrap = (el) => el.replaceWith(...el.childNodes);
const make = (like, tag, ...inside) => {
  const el = like.ownerDocument.createElement(tag);
  el.append(...inside);
  return el;
};
/** The same element as another kind: <td> as <th>, <ol> as <ul>. */
const remake = (el, tag) => {
  const next = make(el, tag, ...el.childNodes);
  next.setAttribute('style', styleOf(el));
  el.replaceWith(next);
  return next;
};
const texts = (el) => [...el.childNodes].flatMap((n) => (n.nodeType === 3 ? (n.data.trim() ? [n] : []) : texts(n)));
const solid = (el) => [...el.childNodes].filter((n) => n.nodeType === 1 || n.data.trim());
const dropComments = (el) => [...el.childNodes].forEach((n) => (n.nodeType === 8 ? n.remove() : dropComments(n)));
const read = (html) => new DOMParser().parseFromString(html, 'text/html');

/** The HTML of a paste, tidied. */
export function cleanHtml(html) {
  if (html.includes('data-pm-slice')) return html; // from this editor, or one like it
  const doc = read(html);
  const { body } = doc;
  classStyles(doc);
  dropComments(body);
  all(body, JUNK).forEach((el) => el.remove());
  // From a shared note or another page of this app, where a picture is a link to itself and may be a smaller copy.
  all(body, 'a.image-full').forEach((el) => {
    all(el, 'img').forEach((img) => img.setAttribute('src', el.getAttribute('href')));
    unwrap(el);
  });
  // Pictures that are only on the other computer (Word's are at file:///C:/...).
  all(body, 'img').forEach((el) => SAFE_URL.test(el.getAttribute('src') || '') || el.remove());
  all(body, 'o\\:p, a[href^="#"]').forEach(unwrap);
  all(body, 'p.MsoTitle').forEach((el) => remake(el, 'h1'));
  all(body, 'annotation[encoding="application/x-tex"]').forEach(formula);
  all(body, 'pre').forEach(tidyCode);
  wordLists(body, make);
  // Copied from a sub-item on: its outer items aren't there.
  all(body, 'li').forEach((li) => !li.previousElementSibling && li.children.length && solid(li).every((n) => /^[uo]l$/.test(n.localName)) && unwrap(li));
  // <ul><li>a</li><ul>…</ul></ul>, as Google Docs writes it: the inner list belongs to the item before it.
  all(body, 'ul > ul, ul > ol, ol > ul, ol > ol').forEach((el) => (el.previousElementSibling?.localName === 'li' ? el.previousElementSibling.append(el) : unwrap(el)));
  all(body, 'table').forEach(tidyTable);
  tickMarks(body);
  tidyLines(body);
  all(body, 'ul,ol').forEach(checkItems);
  all(body, 'p').forEach(checkLines);
  all(body, 'h1,h2,h3,h4,h5,h6,th').forEach(notBold);
  // The editor's reader takes the first <div> in a checklist item for its text, wherever that is.
  all(body, 'li[data-type]').forEach((li) => li.append(make(li, 'div', ...li.childNodes)));
  return body.innerHTML;
}

const MONO = /font-family:[^;]*(mono|menlo|monaco|consolas|courier|cascadia|fira code|source code|hack)/i;
const CODE = /[;{}]\s*$|^\s*(?:[\w.]+ = \S|def \w+\(|import \w|from \S+ import |return\b|#include|#!\/)/m;

/**
 * What was copied from a code editor (VS Code, IntelliJ), which puts every line in a box with its colours:
 * { text, code }, code: whether it reads as program text rather than as notes. null for any other HTML.
 */
export function editorCopy(html) {
  const { body } = read(html);
  let box = body.firstElementChild;
  while (box && !/font-family/.test(styleOf(box))) box = box.firstElementChild;
  if (!box || !/^(div|pre)$/.test(box.localName) || !MONO.test(styleOf(box)) || body.textContent.trim() !== box.textContent.trim()) return null;
  const pre = box.localName === 'pre';
  if ((!pre && !/white-space:\s*pre/.test(styleOf(box))) || body.querySelector('[class]') || all(box, '*').some((el) => !/^(div|span|br|b|i|u|em|strong|font)$/.test(el.localName))) return null;
  const text = (box.querySelector('div') ? [...box.children].map((line) => line.textContent).join('\n') : lineText(box)).replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  // (A page's own <pre> has its line ends in the text; it stays a code block.)
  if (pre && text.includes('\n') && !box.querySelector('br')) return null;
  return { text, code: text.includes('\n') && (CODE.test(text) || (pre && !looksLikeMarkdown(text))) };
}
const lineText = (el) => [...el.childNodes].map((n) => (n.localName === 'br' ? '\n' : n.nodeType === 3 ? n.data : /^(div|p|li)$/.test(n.localName) ? lineText(n).replace(/\n?$/, '\n') : lineText(n))).join('');

// Code on a page: its text alone, without the last line end. Where it sits in boxes (chats with an AI), those around it
// hold the name of its language and a button to copy it.
const LANGUAGE = /(?:^|\s)(?:language|lang|highlight-source)-([\w+#-]+)/;
function tidyCode(pre) {
  const inside = all(pre, 'code');
  const from = inside.length === 1 && all(pre, 'div').includes(inside[0].closest('div')) ? inside[0] : pre;
  const code = make(pre, 'code', lineText(from).replace(/\n+$/, ''));
  const [, language] = LANGUAGE.exec([inside[0], pre, pre.parentElement].map((el) => el?.getAttribute('class')).join(' ')) || [];
  if (language) code.setAttribute('class', `language-${language}`);
  pre.replaceChildren(code);
}

// A formula drawn by KaTeX holds every sign two or three times, and what was written for it.
function formula(tex) {
  const written = tex.textContent.trim();
  const el = tex.closest('.katex');
  if (!el || !written) return;
  const math = make(el, 'span', written);
  math.setAttribute('data-math', written);
  el.replaceWith(math);
}

// Bold, italics and strikethrough that only a style sheet gives: cells from Excel, text from Mac programs.
function classStyles(doc) {
  const css = all(doc, 'style').map((el) => el.textContent).join('\n');
  for (const rule of css.split('}')) {
    const [names, looks = ''] = rule.split('{');
    const own = looks.match(/(font-weight|font-style|text-decoration)\s*:[^;]+/g);
    if (!own) continue;
    for (const name of names.split(',').map((s) => s.trim()))
      if (/^[a-z]*\.[\w-]+$/i.test(name)) all(doc.body, name).forEach((el) => el.setAttribute('style', `${own.join(';')};${styleOf(el)}`));
  }
}

// ---- Tables

const MOST = 100; // columns: a cell may say it is a thousand wide
const LOOKS = /(font-weight|font-style|text-decoration)[^;]*/g;

// Markdown has no merged cells: empty ones fill their room, so every column stays in its place. The first row is the
// header. A table of one cell is what is in it, one of none is nothing.
function tidyTable(table) {
  if (table.parentElement.closest('table')) return; // in a cell: its lines go in there
  const rows = all(table, 'tr').filter((tr) => tr.closest('table') === table);
  const cellsOf = (tr) => [...tr.children].filter((el) => /^t[dh]$/.test(el.localName));
  const cells = rows.flatMap(cellsOf);
  if (cells.length < 2) {
    table.replaceWith(make(table, 'div', ...(cells[0]?.childNodes || [])));
    return;
  }
  const covered = []; // for each column: how many more rows a cell from above reaches into
  rows.forEach((tr, r) => {
    const kind = r ? 'td' : 'th';
    let col = 0;
    const fill = (before) => {
      for (; covered[col]; col++) {
        covered[col]--;
        tr.insertBefore(make(tr, kind), before);
      }
    };
    for (const was of cellsOf(tr)) {
      fill(was);
      const wide = Math.min(Number(was.getAttribute('colspan')) || 1, MOST - col);
      const tall = Number(was.getAttribute('rowspan')) || 1;
      const cell = remake(was, kind);
      const looks = r && styleOf(cell).match(LOOKS);
      if (looks) {
        const inside = make(cell, 'span', ...cell.childNodes);
        inside.setAttribute('style', looks.join(';'));
        cell.append(inside);
      }
      covered[col++] = tall - 1;
      for (let i = 1; i < wide; i++) {
        cell.after(make(cell, kind));
        covered[col++] = tall - 1;
      }
    }
    fill(null);
  });
}

// Headings and header cells are bold as they are: not twice.
const BOLD = /font-weight:\s*(bold|[5-9]\d\d)[^;]*;?/;
function notBold(el) {
  const bold = (n) => /^(b|strong)$/.test(n.localName) || BOLD.test(styleOf(n));
  const isBold = (n) => bold(n) || (n !== el && isBold(n.parentElement));
  if (!texts(el).every((t) => isBold(t.parentElement))) return;
  for (const n of [el, ...all(el, '*')]) n.setAttribute('style', styleOf(n).replace(BOLD, ''));
  all(el, 'b,strong').forEach(unwrap);
}

// ---- Lines and paragraphs

const isBreak = (n) => n.localName === 'br';
const isPicture = (nodes) => nodes.some((n) => n.localName === 'img' || (n.nodeType === 1 && n.querySelector('img')));
const isEmpty = (nodes) => !isPicture(nodes) && !nodes.some((n) => n.textContent.trim());
const isMark = (nodes) => /^\s*[☐☑☒]\s*$/.test(nodes.map((n) => n.textContent).join(''));

// What an element holds: lines (arrays of nodes; [] is an empty one), blocks (elements), and null where a box starts or
// ends. `line`: what already stands on the first one.
function rowsOf(box, line = []) {
  const rows = [];
  const end = (atBreak) => {
    if (isMark(line)) return; // a tick on its own stands before the text that follows
    if (!isEmpty(line)) rows.push(line);
    else if (atBreak) rows.push([]);
    line = [];
  };
  for (const n of [...box.childNodes]) {
    if (isBreak(n)) end(true);
    else if (n.nodeType !== 1 || !(n.matches(BLOCKS) || n.querySelector(BLOCKS))) {
      if (n.nodeType === 1 || line.length || n.data?.trim()) line.push(n);
    } else {
      end(false);
      if (/^(p|li|ul|ol|blockquote)$/.test(n.localName) || WHOLE.test(n.localName) || !n.matches(BLOCKS)) {
        if (n.localName === 'p') n.prepend(...line);
        else if (line.length) rows.push(line);
        rows.push(n);
      } else if (n.querySelector(BLOCKS)) rows.push(null, ...linesOf(n, line), null);
      else rows.push(...linesOf(n, line));
      line = [];
    }
  }
  if (!isEmpty(line)) rows.push(line);
  return rows;
}

// The same for an element whose own bold or italics have to go along.
function linesOf(el, line) {
  const rows = rowsOf(el, line);
  if (!rows.length && (el.querySelector('br') || el.textContent.includes('\u00a0'))) return [[]];
  const looks = styleOf(el).match(LOOKS);
  if (!looks) return rows;
  return rows.map((row) => {
    if (!row?.length) return row;
    const span = make(el, 'span', ...row);
    span.setAttribute('style', looks.join(';'));
    return [span];
  });
}

// Text that isn't in a paragraph, and lines that are a <div> each (mail programs, notes on the web), become paragraphs:
// a line end is a line break, an empty line starts a new one. Empty paragraphs stay when the source shows them.
function tidyLines(box) {
  const rows = rowsOf(box);
  box.replaceChildren();
  let p = null; // the paragraph the next line goes on in
  let gap = 0;
  const put = (el) => {
    for (; gap > 0; gap--) if (box.firstChild) box.append(make(box, 'p'));
    gap = 0;
    box.append(el);
  };
  for (const row of rows) {
    if (!row) p = null;
    else if (row.localName) {
      if (row.localName === 'p') paragraphs(row).forEach((el) => (el ? put(el) : gap++));
      else {
        if (!WHOLE.test(row.localName)) (/^[uo]l$/.test(row.localName) ? [...row.children] : [row]).forEach(tidyLines);
        put(row);
      }
      p = null;
    } else if (!row.length) {
      if (!p) gap++;
      p = null;
    } else if (p && !isPicture(row)) p.append(make(box, 'br'), ...row);
    else {
      put(make(box, 'p', ...row));
      p = isPicture(row) ? null : box.lastChild;
    }
  }
}

// One <p>: null for an empty one, [] when it doesn't show, more than one when it has empty lines or a table in it.
function paragraphs(p) {
  const rows = rowsOf(p);
  if (rows.length && rows.every((r) => r?.length)) return [p];
  const box = make(p, 'div', ...linesOf(p).flatMap((r) => (!r ? [] : r.localName ? [r] : [...r, make(p, 'br')])));
  if (!rows.some((r) => r?.length || r?.localName)) return box.firstChild ? [null] : [];
  tidyLines(box);
  return [...box.children].map((el) => (el.childNodes.length ? el : null));
}

// ---- Checklists

// Every kind of checkbox as its character, in front of the text it belongs to.
function tickMarks(body) {
  for (const el of all(body, 'input[type="checkbox"],[role="checkbox"],li[aria-checked]')) {
    const mark = el.getAttribute('aria-checked') === 'true' || el.hasAttribute('checked') ? '☑ ' : '☐ ';
    if (el.localName === 'li' || el.textContent.trim()) el.prepend(mark);
    else el.replaceWith(mark);
  }
}

// Takes the tick off the start of a line: true, false, or null when there is none ("☐ Yes ☐ No" is a form).
const MARK = /^\s*(?:([☐☑☒])\s*|\[([ xX\u00a0]?)\]\s+)/;
function takeTick(nodes) {
  const own = nodes.flatMap((n) => (n.nodeType === 3 ? (n.data.trim() ? [n] : []) : texts(n)));
  const m = MARK.exec(own[0]?.data || '');
  if (!m || own.some((n, i) => /[☐☑☒]/.test(i ? n.data : n.data.slice(m[0].length)))) return null;
  own[0].data = own[0].data.slice(m[0].length);
  if (!own[0].data && own[1]) own[1].data = own[1].data.trimStart();
  const done = m[1] ? m[1] !== '☐' : /x/i.test(m[2]);
  if (done) notStruck(own);
  return done;
}

// The crossing out that shows a ticked item (Google Docs) goes: the tick says it.
const STRUCK = 's,del,strike,[style*="line-through"]';
function notStruck(own) {
  const through = own.filter((n) => n.data.trim()).map((n) => n.parentElement.closest(STRUCK));
  if (!through.every(Boolean)) return;
  for (const el of new Set(through)) {
    if (styleOf(el).includes('line-through')) el.setAttribute('style', styleOf(el).replace(/line-through/g, 'none'));
    else unwrap(el);
  }
}

const task = (li, done) => {
  li.setAttribute('data-type', 'taskItem');
  li.setAttribute('data-checked', String(!!done));
};

// A list with a tick in it is a checklist: the notes' lists are all one or the other.
function checkItems(list) {
  const items = [...list.children].filter((el) => el.localName === 'li');
  const ticks = items.map((li) => (li.firstElementChild?.localName === 'p' ? takeTick([li.firstElementChild]) : null));
  if (ticks.every((x) => x === null)) return;
  items.forEach((li, i) => ticks[i] !== null && task(li, ticks[i]));
  // (A list with numbers, or with plain items between, keeps them.)
  if (list.localName === 'ul' && !ticks.includes(null)) list.setAttribute('data-type', 'taskList');
}

// Lines that start with a tick (Word, plain pages), one item each.
function checkLines(p) {
  if (p.closest('li,td,th') || !/[☐☑☒[]/.test(p.textContent)) return;
  const lines = rowsOf(p);
  const ticks = lines.map(takeTick);
  if (ticks.every((x) => x === null)) return;
  let last = null; // the paragraph that the lines without a tick go to
  for (const [i, line] of lines.entries()) {
    if (ticks[i] === null) {
      if (last) last.append(make(p, 'br'), ...line);
      else p.before((last = make(p, 'p', ...line)));
      continue;
    }
    last = null;
    let list = p.previousElementSibling;
    if (list?.getAttribute('data-type') !== 'taskList') {
      list = make(p, 'ul');
      list.setAttribute('data-type', 'taskList');
      p.before(list);
    }
    const li = make(p, 'li', make(p, 'p', ...line));
    task(li, ticks[i]);
    list.append(li);
  }
  p.remove();
}
