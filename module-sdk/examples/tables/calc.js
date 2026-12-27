// A ```calc code block: lines of sums, each with its result at the right (sums.js reads its text). A press on a result
// copies it. Where the note can be edited, a press on a line puts a field there and typing goes on from line to line as in
// any text; each line goes back into the block's text when it is left. Someone else may change that text at any moment, so
// every change says which line it is about in its own words (changes.js).
import { changesTo } from './changes.js';
import { copyText, h, icon, isComposing, isEnter, isEscape, place } from './dom.js';
import { historyOf } from './history.js';
import { speak, speaksEnglish, t, troubleText } from './i18n.js';
import { block, connect, context, onContext, ui } from './notes-sdk.js';
import { addAfter, insertAt, joinLine, lineNow, placeIn, plainText, readLines, removeLine, setLine, spotOf } from './sums.js';
import { reveal } from './ui.js';

// Someone who is still typing doesn't need to hear that it isn't right yet.
const PATIENCE = 700;
const MOST_LINES = 2000;
const [EMPTY] = readLines('');

const root = document.getElementById('root');
const list = h('ul', { class: 'lines', role: 'list' });
const more = h('p', { class: 'more' });
const add = h('button', { type: 'button', class: 'add', onclick: addLine }, icon('add'), h('span'));
const news = h('p', { class: 'sr', role: 'status' }); // what a line comes to, for whoever can't see it change
root.append(list, more, add, news);

let drawn = ''; // the text on screen: a row's `line` counts in it
let rows = []; // one for each line: { line (-1: not in the text yet), raw, says (of readLines), and its nodes }
let placed = []; // their nodes, as they are on the page
let current = null; // the row the Tab key goes to
// The line being typed in: { row, area, was: what it said, at: the line (spotOf), or null for a new one, which then goes
// after the line `after` (null: above all), with `blanks` empty lines before it }.
let typing = null;
let hush = false; // someone is typing: what isn't right yet waits
let pause = 0;
let unsure = false; // while drawing: a line above waits, so what changes under it isn't right yet either

const editable = () => !!context().editable;
const say = (text) => ui.toast(text).catch(() => {});
const words = () => ({ yes: t('Yes'), no: t('No') });

// ---- Drawing ---------------------------------------------------------------------------------------------------------

function draw() {
  const code = changes.text();
  if (typing && code !== drawn) follow(code);
  drawn = code;
  const items = linesOf(code);
  rows = typing ? aroundTyping(items) : match(rows, items);
  const hint = items.every((item) => !item.raw.trim()) ? t('Write a sum, like 3 * 4.50 or Rent = 1200') : '';
  unsure = false;
  rows.forEach((row, i) => update(row, items[i], i ? '' : hint));
  const nodes = rows.map((row) => row.node);
  if (nodes.length !== placed.length || nodes.some((node, i) => node !== placed[i])) place(list, (placed = nodes));
  root.classList.toggle('editable', editable());
  const long = code.length > MOST_LINES && code.split('\n').length > MOST_LINES;
  more.hidden = !long;
  more.textContent = long ? t('Only the first {n} lines show here.', { n: MOST_LINES.toLocaleString(document.documentElement.lang) }) : '';
  add.hidden = !editable() || !!hint || long;
  add.lastChild.textContent = t('Add a line');
  setTabStop();
}

/** What there is to show, with what is being typed: [{ raw, line, typing, says }]. */
function linesOf(code) {
  // (The line being typed in shows wherever someone else's lines push it.)
  const { at, after, blanks, area } = typing || {};
  const items = code.split('\n', Math.max(MOST_LINES, ((at || after)?.line ?? 0) + 1)).map((raw, line) => ({ raw, line }));
  if (typing) {
    const now = { raw: area.value, line: at ? at.line : -1, typing: true };
    if (!code) items.length = 0;
    if (at) items[at.line] = now;
    else items.splice(after ? after.line + 1 : 0, 0, ...Array.from({ length: blanks }, () => ({ raw: '', line: -1 })), now);
  }
  // (A new line isn't in the text before there is something in it: the empty one ends no list.)
  const none = (item) => item.typing && !typing.at && !item.raw.trim() && !typing.blanks;
  const all = readLines(items.filter((item) => !none(item)).map((item) => item.raw).join('\n'), words());
  let i = 0;
  // (What couldn't be saved may be several lines in one field.)
  for (const item of items) item.says = none(item) ? EMPTY : all[(i += item.typing ? item.raw.split('\n').length : 1) - 1];
  return items;
}

/** The rows for these lines: the same ones where a line stayed the same, so that only what changed is drawn again. */
function match(old, items) {
  const least = Math.min(old.length, items.length);
  let top = 0;
  while (top < least && old[top].raw === items[top].raw) top++;
  let end = 0;
  while (end < least - top && old[old.length - 1 - end].raw === items[items.length - 1 - end].raw) end++;
  return items.map((_, i) => (i >= items.length - end ? old[i + old.length - items.length] : i < old.length - end ? old[i] : makeRow()));
}
/** The one with the field in it stays that. */
function aroundTyping(items) {
  const [i, k] = [rows.indexOf(typing.row), items.findIndex((item) => item.typing)];
  return [...match(rows.slice(0, i), items.slice(0, k)), typing.row, ...match(rows.slice(i + 1), items.slice(k + 1))];
}

function makeRow() {
  const row = { line: -1, raw: '', says: null, look: null, shown: '', loud: false };
  row.words = h('div', { class: 'words' });
  row.text = h('div', { class: 'text' }, row.words);
  // (A press here leaves the caret in the line being typed in.)
  row.result = h('button', { type: 'button', class: 'result', hidden: true, onmousedown: (e) => typing && e.preventDefault(), onclick: () => copy(row) });
  row.mark = h('span', { class: 'mark', role: 'img', hidden: true }, '?');
  row.trouble = h('p', { class: 'trouble', hidden: true });
  row.node = h('li', {}, row.text, row.result, row.mark, row.trouble);
  row.node.row = row;
  return row;
}
function update(row, { raw, line, says, typing: open }, hint) {
  const kind = `line ${says.kind}${says.alone ? ' total' : ''}${hint ? ' hint' : ''}${open ? ' typing' : ''}`;
  if (row.node.className !== kind) row.node.className = kind;
  // `spans` is the same list as long as the line and the names in it are.
  const look = open ? `${raw || hint}\u200b` : hint || says.spans;
  if (row.look !== look || row.raw !== raw) {
    if (typeof look === 'string') row.words.textContent = look;
    else row.words.replaceChildren(...colored(raw, look));
  }
  Object.assign(row, { raw, line, says, look });
  if (open) typing.area.placeholder = hint;
  // The words of a line can be pressed where they can be changed.
  const pressable = editable() && !open;
  set(row.words, 'role', pressable ? 'button' : null);
  set(row.words, 'aria-label', pressable && !raw.trim() ? hint || t('Empty line') : null);
  if (!pressable) set(row.words, 'tabindex', null);
  showResult(row);
}
/** An attribute with this value, or without any. (Most lines stay as they are on a key press.) */
function set(node, name, value) {
  if (node.getAttribute(name) === value) return;
  if (value == null) node.removeAttribute(name);
  else node.setAttribute(name, value);
}
function colored(raw, spans) {
  const out = [];
  let from = 0;
  for (const { type, start, end } of spans) {
    if (start > from) out.push(raw.slice(from, start));
    out.push(h('span', { class: type }, raw.slice(start, end)));
    from = end;
  }
  return [...out, raw.slice(from)];
}
function showResult(row) {
  const { text, error, because } = row.says;
  if (!error) row.loud = false;
  else if (!hush) row.loud = true;
  // While someone is typing, a line that doesn't work out for a moment keeps showing what it came to.
  const waits = error ? !row.loud : unsure && !!row.shown && row.shown !== text;
  unsure ||= waits;
  const { result, mark, trouble } = row;
  if (!waits && row.shown !== text) result.textContent = row.shown = text;
  if (result.disabled !== waits) result.disabled = waits;
  if (result.hidden === !!row.shown) result.hidden = !row.shown;
  set(result, 'aria-label', t('Copy {result}', { result: row.shown }));
  set(result, 'title', t('Copy'));
  // What is wrong is said once, under the line where it is.
  const why = !row.loud ? '' : because ? t('“{name}” doesn’t work out', { name: because }) : troubleText(error);
  if (mark.title === why) return;
  mark.hidden = !why;
  mark.title = why;
  mark.setAttribute('aria-label', why);
  set(mark, 'aria-hidden', because ? null : 'true'); // (it says so itself)
  trouble.hidden = !why || !!because;
  trouble.textContent = trouble.hidden ? '' : why;
}

/** Tab goes to one of the lines and to its result, the arrow keys to the others. */
function setTabStop() {
  const all = editable() ? rows : rows.filter((row) => !row.result.hidden);
  if (!all.includes(current)) current = all[0];
  for (const row of rows) {
    const to = row === current ? 0 : -1;
    set(row.result, 'tabindex', `${to}`);
    if (editable() && row !== typing?.row) set(row.words, 'tabindex', `${to}`);
  }
}
const rowOf = (node) => node.closest?.('.line')?.row || null;

function copy({ says }) {
  say(copyText(plainText(says.value, words())) ? t('Copied') : t('Couldn’t copy it'));
}

// ---- Changes ---------------------------------------------------------------------------------------------------------

// What there is to a change besides its edit. typed: words of the person's own in it; back(): put them in a field again.
const changes = changesTo({
  read: () => context().code ?? '',
  write: (code) => block.update(code),
  saved(change, code, next) {
    keep();
    history.saved(change, code, next);
  },
  lost(change) {
    history.lost();
    draw();
    change.back?.();
    say(change.back ? t('Couldn’t save that. What you typed is still here.') : t('Couldn’t save that. Try again.'));
    keep();
  },
});
/** Change the block's text: shown at once, made again on the newest text when that changed meanwhile. */
function change(edit, more) {
  changes.make({ edit, ...more });
  draw();
  keep();
}

/** What is typed in a field, as a change to the text; null when that is nothing new. */
function changeOf({ area, was, at, after, blanks }) {
  const { value } = area;
  if (value === was || (!at && !value.trim())) {
    // Empty lines at the end say nothing, but between others they do.
    const between = !at && !value && blanks && after && after.line < drawn.split('\n').length - 1;
    return between ? { edit: (code) => addAfter(code, after, '\n'.repeat(blanks - 1)) ?? code } : null;
  }
  const text = '\n'.repeat(blanks) + value;
  // The line it is about may be gone by then: what was typed is a new one in its place.
  const before = drawn;
  const edit = (code) => (at ? setLine(code, at, text) : addAfter(code, after, text)) ?? (value.trim() ? insertAt(code, placeIn(code, before, at ? at.line : after.line + 1), text) : code);
  const back = () => {
    const i = lineNow(drawn, at || after || { line: 0 });
    if (typing) {
      typing.area.value = [value, typing.area.value].filter(Boolean).join('\n');
      draw();
    } else if (at && i >= 0) begin(rows[i], { value, focus: false });
    else beginNew(after ? (i < 0 ? rows.length - 1 : i) : -1, { value, focus: false });
  };
  return { edit, ...(value.trim() ? { typed: value, back } : {}) };
}

let kept = '';
/** Tell the app what is typed but not in the note yet, and the block's text with that in it: this page can go away at any
 *  moment (the person leaves the note, someone deletes the block). */
function keep() {
  const now = typing && changeOf(typing);
  const typed = [...changes.waiting, now].map((c) => c?.typed).filter(Boolean).join('\n');
  if (!typed && !kept) return;
  kept = typed;
  block.draft(typed, now ? now.edit(changes.text()) : changes.text());
}

const history = historyOf({
  changes: () => changes,
  change,
  /** Go to the line that is different now. */
  took({ code, next }) {
    if (typing) return;
    const [a, b] = [code.split('\n'), next.split('\n')];
    let line = 0;
    while (line < a.length - 1 && a[line] === b[line]) line++;
    rows[line]?.words.focus();
  },
});
document.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (!(key === 'z' || (key === 'y' && !e.shiftKey)) || e.altKey || !(e.ctrlKey || e.metaKey) || !editable()) return;
  // In a field it is the browser's, as long as there is something of it to take back.
  if (typing && typing.area.value !== typing.was) return;
  e.preventDefault();
  finish(false);
  (key === 'y' || e.shiftKey ? history.redo : history.undo)();
});

// ---- Typing ----------------------------------------------------------------------------------------------------------

/** Type in a line. caret: where; value: what is typed there already. */
function begin(row, { caret = Infinity, value = row?.raw, focus = true } = {}) {
  if (!row) return; // (past the last line that shows)
  start({ row, was: row.raw, at: spotOf(drawn, row.line), after: null, blanks: 0 }, { caret, value, focus });
}
/** Type in a new line after that one (-1: above all). It isn't in the text before there is something in it. */
function beginNew(line, { value = '', focus = true } = {}) {
  const row = makeRow();
  rows.splice(line + 1, 0, row);
  start({ row, was: '', at: null, after: line < 0 ? null : spotOf(drawn, line), blanks: 0 }, { caret: value.length, value, focus });
}
function start(what, { caret, value, focus }) {
  const area = h('textarea', {
    class: 'field',
    rows: 1,
    'aria-label': t('Line'),
    autocomplete: 'off',
    autocorrect: 'off',
    autocapitalize: 'sentences',
    spellcheck: 'false',
    enterkeyhint: 'enter',
    oninput: typed,
    onkeydown: (e) => {
      if (isComposing(e) || !onKey(e)) return;
      e.preventDefault();
      e.stopPropagation();
    },
    // (Some phones' keyboards don't say which key it was.)
    onbeforeinput: (e) => e.inputType === 'deleteContentBackward' && !e.isComposing && !caretOf(area) && joinUp() && e.preventDefault(),
    // A press somewhere else in here is dealt with once it is over: until then nothing moves away under it.
    onblur: () => {
      if (typing?.area !== area) return;
      if (press) waitFor(1000);
      else finish(true);
    },
  });
  area.value = value;
  typing = { ...what, area };
  typing.row.text.append(area);
  draw();
  if (!focus) return;
  area.focus();
  reveal(typing.row.node);
  const at = Math.min(caret, value.length);
  area.setSelectionRange(at, at);
}
/** Where the caret is, or -1 when something is selected. */
const caretOf = (area) => (area.selectionStart === area.selectionEnd ? area.selectionStart : -1);

/** End the typing, with `made` as what becomes of it. Its field is still there, without a meaning: whoever calls this takes it
 *  away, after opening the next one if there is one (or a phone's keyboard would close and open again). */
function leave(made = changeOf(typing)) {
  const was = typing;
  typing = null;
  hush = false;
  clearTimeout(pause);
  news.textContent = '';
  // A new line that comes to nothing was never there.
  if (!made && !was.at) rows = rows.filter((row) => row.line >= 0);
  if (made) change(made.edit, made);
  else {
    draw();
    keep();
  }
  return was;
}
/** Leave the line being typed in, if there is one, for what go() opens. */
function moveOn(go, made) {
  const was = typing && leave(made);
  go(was);
  was?.area.remove();
}
function finish(save, focus) {
  if (!typing) return;
  const { area, row, after } = leave(save ? undefined : null);
  area.remove();
  if (focus) (row.node.isConnected ? row : rows[after?.line ?? 0])?.words.focus();
}

function typed(e) {
  if (!typing) return;
  if (typing.area.value.includes('\n') && !e?.isComposing) return splitUp();
  column = null;
  hush = true;
  clearTimeout(pause);
  pause = setTimeout(() => {
    hush = false;
    draw();
    const { text, error } = typing.row.says;
    news.textContent = error ? troubleText(error) : text && `= ${text}`;
  }, PATIENCE);
  draw();
  return keep();
}

/** Someone else changed the text: where the line being typed in is now. */
function follow(code) {
  const before = drawn.split('\n');
  const lines = code.split('\n');
  const { at, after, area, was } = typing;
  if (at) {
    const line = lineNow(code, at);
    if (line >= 0) typing.at = { line, raw: at.raw };
    else if (area.value === was && lines.length === before.length) {
      // It says something else now, and nothing was typed in it yet.
      const caret = caretOf(area);
      Object.assign(typing, { at: spotOf(code, at.line), was: lines[at.line] });
      area.value = typing.was;
      if (document.activeElement === area) area.setSelectionRange(Math.max(caret, 0), Math.max(caret, 0));
    } else {
      const line = placeIn(code, drawn, at.line);
      Object.assign(typing, { at: null, after: line ? spotOf(code, line - 1) : null });
    }
  } else if (after) {
    const line = placeIn(code, drawn, after.line + 1);
    typing.after = line ? spotOf(code, line - 1) : null;
  }
}

// ---- From line to line -----------------------------------------------------------------------------------------------

/** The field has several lines in it (Enter, or something that was pasted): each becomes one of its own. */
function splitUp() {
  const { area, at, after, blanks } = typing;
  const { value } = area;
  const before = value.slice(0, area.selectionStart).split('\n');
  const lines = value.split('\n');
  const last = lines.length - 1;
  const first = at ? at.line : drawn ? (after ? after.line + 1 : 0) + blanks : 0;
  if (!lines[last] && before.length === lines.length) {
    // The caret is in an empty line at the end: that one is new.
    lines.pop();
    if (!lines.some((line) => line.trim())) {
      area.value = '';
      if (!at && drawn) typing.blanks += lines.length;
      if (!at || !drawn.trim()) return draw();
    }
    area.value = lines.join('\n');
    return moveOn(() => beginNew(first + last - 1));
  }
  return moveOn(() => begin(rows[first + before.length - 1], { caret: before.at(-1).length }));
}

const isThere = (row) => row?.line >= 0;
/** The line above or under the one being typed in. */
const beside = (by) => {
  let i = rows.indexOf(typing.row) + by;
  while (rows[i] && !isThere(rows[i])) i += by;
  return rows[i];
};
/** Backspace at the start of a line: put it at the end of the one above. */
function joinUp() {
  const { area, at, blanks } = typing;
  const above = beside(-1);
  if (!at && blanks) {
    typing.blanks--;
    draw();
    return true;
  }
  if (!above) return false;
  const { value } = area;
  const { line, raw } = above;
  const up = spotOf(drawn, line);
  const typedHere = changeOf(typing);
  const edit = (code) => (at ? joinLine(code, at, value) : setLine(code, up, raw + value)) ?? typedHere?.edit(code) ?? code;
  moveOn(() => begin(rows[line], { caret: raw.length }), at || value ? { ...typedHere, edit } : null);
  return true;
}
/** Delete at the end of a line: put the next one there. */
function joinDown() {
  const { area, at, blanks } = typing;
  const under = beside(1);
  if (!under) return false;
  const { value } = area;
  const { line, raw } = under;
  const next = spotOf(drawn, line);
  const typedHere = changeOf(typing);
  const edit = (code) => {
    const set = at ? setLine(code, at, value) : setLine(code, next, '\n'.repeat(blanks) + value + raw);
    if (set == null) return typedHere?.edit(code) ?? code;
    return at ? (joinLine(set, next) ?? set) : set;
  };
  moveOn(() => begin(rows[at ? at.line : line + (value ? blanks : 0)], { caret: value.length }), at || value ? { ...typedHere, edit } : null);
  return true;
}

let column = null; // where the caret was across the page before the arrow keys took it up or down
/** To the line above or under. x: about there across the page. */
function step(by, { caret, x }) {
  const to = beside(by);
  if (!to) return false;
  moveOn(() => {
    // (Of a line that wraps, the end that is nearest.)
    begin(to, { caret: x == null ? caret : caretAt(to, x, by < 0 ? Infinity : 0) });
  });
  column = x ?? null;
  return true;
}

/** A key pressed in the field. Whether it was for us. */
function onKey(e) {
  const { area } = typing;
  if (isEscape(e)) {
    finish(false, true);
    return true;
  }
  if (isEnter(e)) {
    area.setRangeText('\n', area.selectionStart, area.selectionEnd, 'end');
    splitUp();
    return true;
  }
  const caret = caretOf(area);
  if (caret < 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return false;
  const atEnd = caret === area.value.length;
  switch (e.key) {
    case 'Backspace':
      return !caret && joinUp();
    case 'Delete':
      return atEnd && joinDown();
    case 'ArrowLeft':
      return !caret && step(-1, { caret: Infinity });
    case 'ArrowRight':
      return atEnd && step(1, { caret: 0 });
    case 'ArrowUp':
    case 'ArrowDown': {
      const by = e.key === 'ArrowUp' ? -1 : 1;
      const { top, left } = boxOf(typing.row, caret);
      // (In a line that wraps, the browser moves the caret.)
      if (Math.abs(boxOf(typing.row, by < 0 ? 0 : area.value.length).top - top) > 4) return false;
      return step(by, { x: column ?? left });
    }
    default:
      column = null;
      return false;
  }
}
/** Where the caret is on screen: the words under the field are in the same place. */
function boxOf({ words: node }, caret) {
  const range = document.createRange();
  range.setStart(node.firstChild, caret);
  range.setEnd(node.firstChild, caret + 1);
  return range.getClientRects()[0] || node.getBoundingClientRect();
}
/** Which place in a line's words is at this point on screen, or nearest to it. */
function caretAt({ words: node, raw }, x, y) {
  const box = node.getBoundingClientRect();
  // (Over the first line of its words some browsers say the start, and under the last one the end.)
  const at = [Math.min(Math.max(x, box.left + 8), box.right - 8), Math.min(Math.max(y, box.top + 14), box.bottom - 14)];
  const spot = document.caretPositionFromPoint?.(...at);
  const near = spot ? null : document.caretRangeFromPoint?.(...at);
  const inside = spot ? spot.offsetNode : near?.startContainer;
  if (!raw || !inside || !node.contains(inside)) return raw.length;
  const range = document.createRange();
  range.setStart(node, 0);
  range.setEnd(inside, spot ? spot.offset : near.startOffset);
  return Math.min(range.toString().length, raw.length);
}

/** A new line at the end, or the empty one that is there. */
function addLine() {
  moveOn(() => {
    const last = rows.at(-1);
    if (last && !last.raw.trim()) begin(last);
    else beginNew(rows.length - 1);
  });
}

// ---- Presses and keys ------------------------------------------------------------------------------------------------

// Where a press began: { row, caret, x, y }. The lines may move before it ends, when it takes the focus from one that is
// being typed in.
let press = null;
let over = 0;
function settle() {
  press = null;
  if (typing && document.activeElement !== typing.area) finish(true);
}
/** Not every press ends with a click. */
function waitFor(ms) {
  clearTimeout(over);
  over = setTimeout(settle, ms);
}
document.addEventListener(
  'pointerdown',
  (e) => {
    clearTimeout(over);
    const row = e.button ? null : rowOf(e.target);
    press = { row, caret: row && row !== typing?.row ? caretAt(row, e.clientX, e.clientY) : 0, x: e.clientX, y: e.clientY };
  },
  true,
);
for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => waitFor(400));
// Beside the words of the line being typed in: the caret stays.
list.addEventListener('mousedown', (e) => typing && rowOf(e.target) === typing.row && e.target !== typing.area && e.preventDefault());
root.addEventListener('click', (e) => {
  clearTimeout(over);
  const { row, caret, x, y } = press || { row: rowOf(e.target) };
  const still = !press || Math.hypot(e.clientX - x, e.clientY - y) < 8;
  press = null;
  const free = editable() && isThere(row) && row !== typing?.row && !e.target.closest('button');
  // (Words that were selected are for copying.)
  if (free && still && getSelection().isCollapsed) moveOn(() => begin(row, { caret }));
  else settle();
});
document.addEventListener('copy', (e) => {
  const picked = getSelection();
  if (e.target === typing?.area || picked.isCollapsed) return;
  // (A whole line that is selected ends at the start of the next one, which has no part in it.)
  const range = picked.getRangeAt(0);
  const some = rows.filter(({ text }) => {
    if (picked.containsNode(text)) return true;
    if (!picked.containsNode(text, true)) return false;
    const part = document.createRange();
    part.selectNodeContents(text);
    if (part.compareBoundaryPoints(Range.START_TO_START, range) < 0) part.setStart(range.startContainer, range.startOffset);
    if (part.compareBoundaryPoints(Range.END_TO_END, range) > 0) part.setEnd(range.endContainer, range.endOffset);
    return part.toString() !== '';
  });
  if (some.length < 2) return;
  e.clipboardData.setData('text/plain', some.map((row) => row.raw).join('\n'));
  e.preventDefault();
});
list.addEventListener('focusin', (e) => {
  current = rowOf(e.target);
  setTabStop();
});
list.addEventListener('keydown', (e) => {
  if (e.target === typing?.area || e.ctrlKey || e.metaKey || e.altKey) return;
  const row = rowOf(e.target);
  const part = e.target === row?.result ? 'result' : 'words';
  const all = part === 'result' ? rows.filter((r) => !r.result.hidden) : rows;
  const i = all.indexOf(row);
  const to = { ArrowUp: all[i - 1], ArrowDown: all[i + 1], Home: all[0], End: all.at(-1) };
  if (e.key in to) {
    const go = to[e.key];
    if (go) {
      go[part].focus();
      reveal(go.node);
    }
  } else if (part === 'result' || !editable()) return;
  else if (isEnter(e) || e.key === ' ' || e.key === 'F2') moveOn(() => begin(row));
  else if (e.key === 'Delete' || e.key === 'Backspace') {
    const at = spotOf(drawn, row.line);
    change((code) => removeLine(code, at) ?? code);
    rows[Math.min(at.line, rows.length - 1)].words.focus();
  } else return;
  e.preventDefault();
  e.stopPropagation();
});

connect().then(async ({ language }) => {
  // (Drawn before the language's words are there, so the block opens at its own height.)
  const spoken = speak(language);
  onContext(() => {
    changes.heard();
    draw();
    keep();
  });
  await spoken;
  if (!speaksEnglish()) draw();
});
