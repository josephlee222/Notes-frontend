// The table itself: drawing it, going from cell to cell, selecting, copying and pasting. What a press or a key means for the
// text is up to block.js (`app`); this only knows places: { r, c }, where r is a line on screen (-1: the names) and c a column
// (-1: the handle in front of a row).
import UP from 'notes-kit/icons/ArrowUpward';
import MORE from 'notes-kit/icons/MoreVert';
import { animate, el, icon, isComposing, isEnter, letterOf, place, reduced, reveal, t, undoKey } from 'notes-kit';
import { nameKey } from './formula.js';
import { composes, troubleText } from './i18n.js';
import { rich } from './rich.js';
import { pasted, sinceThen, toTabs } from './sheet.js';

/**
 * app: { editable(), edit(place, options), typing(), leave(place), unfold(), wait(place): someone may begin to type there; waiting():
 *        whether the field has the focus for that, point(place), fill(lines, left, texts, { bottom, from }), fillNames(left, texts),
 *        openColumn(c, button), sort(c), openRow(r, button), moveRow(r, by), tab(place, back), undo(), redo(), selected() }
 */
export function gridView(app) {
  const names = el('tr', { class: 'names' });
  const body = el('tbody');
  const foot = el('tfoot');
  const table = el('table', { role: 'grid' }, el('thead', null, names), body, foot);
  // The field for typing (field.js) lies over a cell, and goes sideways with the table.
  const plane = el('div', { class: 'plane' }, table);
  const scroller = el('div', { class: 'scroll', onscroll: () => edges() }, plane);
  const node = el('div', { class: 'sheet' }, scroller);

  let view = { lines: [], cols: [], editable: false };
  let rows = new Map(); // a row's place in the text -> its node
  let lines = []; // the nodes as they are on screen
  let heads = [];
  let at = { r: 0, c: 0 };
  let end = null; // the other corner, when several cells are selected
  let finger = false; // whether the last press was one
  let pressed = false; // whether a press selected the cell
  let whole = false; // whether Ctrl+A selected everything

  // ---- Drawing -------------------------------------------------------------------------------------------------------

  /** view: { lines: [{ key, foot, number, cells, fresh }], cols, editable, sort: a word for the order, sorted: { col, down } | null, typing: { r,
   *  c, text: null while it is a formula } | null, now(place): where that is by now, or null, label } */
  function draw(next) {
    const before = view.sort !== next.sort && !reduced() ? tops() : null;
    const inside = hasFocus();
    view = next;
    table.setAttribute('aria-label', next.label);
    table.setAttribute('aria-multiselectable', 'true');
    drawNames();
    const seen = new Map();
    lines = next.lines.map((line) => {
      const row = rows.get(line.key) || el('tr', { class: line.fresh ? 'fresh' : line.foot ? 'foot' : '' });
      seen.set(line.key, row);
      drawRow(row, line);
      return row;
    });
    rows = seen;
    place(body, lines.filter((_, i) => !next.lines[i].foot));
    place(foot, lines.filter((_, i) => next.lines[i].foot));
    foot.hidden = !foot.firstChild;
    at = near(next.now?.(at) || at);
    end = end && near(next.now?.(end) || end);
    mark();
    if (inside && !app.typing()) focus();
    edges();
    if (before) glide(before);
  }
  function drawNames() {
    const { cols, editable, sorted: sort, typing } = view;
    heads.length = Math.min(heads.length, cols.length);
    cols.forEach((col, c) => {
      const head = (heads[c] ||= makeHead(c));
      const { th, button, name, letter, mark: sign, arrow } = head;
      const typed = typing?.r === -1 && typing.c === c;
      th.className = [col.kind, typed && 'typing'].filter(Boolean).join(' ');
      name.textContent = typed ? (typing.text ?? col.name) || ' ' : col.name || (editable ? t('Name') : ' ');
      name.classList.toggle('none', !col.name && !typed);
      letter.textContent = col.letter;
      sign.hidden = !col.formula || typed;
      arrow.toggleAttribute('hidden', sort?.col !== c || typed);
      arrow.classList.toggle('turned', !!sort?.down);
      if (sort?.col === c) th.setAttribute('aria-sort', sort.down ? 'descending' : 'ascending');
      else th.removeAttribute('aria-sort');
      button.title = col.formula ? `= ${col.formula}` : editable ? '' : t('Sort');
      if (editable) button.setAttribute('aria-haspopup', 'dialog');
      else button.removeAttribute('aria-haspopup');
    });
    corner.hidden = !editable;
    place(names, [corner, ...heads.map((head) => head.th)]);
  }
  const corner = el('td', { class: 'handle', role: 'presentation' });
  function makeHead(c) {
    const name = el('span', { class: 'name' });
    const letter = el('span', { class: 'letter', 'aria-hidden': 'true' });
    const sign = el('span', { class: 'sign', 'aria-hidden': 'true' }, '=');
    const arrow = icon(UP, 'arrow');
    const button = el('button', { type: 'button', tabIndex: -1 }, letter, sign, name, arrow);
    return { th: el('th', { scope: 'col', 'data-c': c }, button), button, name, letter, mark: sign, arrow };
  }
  function drawRow(row, line) {
    const { cols, editable, typing } = view;
    const r = view.lines.indexOf(line);
    row.r = r;
    if (editable && !row.handle) {
      row.handle = el('td', { class: 'handle' }, el('button', { type: 'button', tabIndex: -1, 'aria-haspopup': 'dialog' }, icon(MORE), el('span', { class: 'number', 'aria-hidden': 'true' })));
      row.prepend(row.handle);
    } else if (!editable && row.handle) {
      row.handle.remove();
      row.handle = null;
    }
    if (row.handle) {
      const [button] = row.handle.children;
      button.disabled = !!line.fresh;
      button.lastChild.textContent = line.number ?? '';
      button.setAttribute('aria-label', t('Row {n}', { n: line.number ?? '' }));
    }
    const cells = (row.tds ||= []);
    while (cells.length > cols.length) cells.pop().remove();
    cols.forEach((col, c) => {
      let td = cells[c];
      if (!td) {
        td = cells[c] = el('td', { role: 'gridcell', tabIndex: -1, 'data-c': c }, el('div', { class: 'in' }));
        row.append(td);
      }
      drawCell(td, line.cells[c], col, typing?.r === r && typing.c === c ? (typing.text ?? line.cells[c]?.text ?? '') : null);
    });
  }
  function drawCell(td, cell, col, typed) {
    const text = typed ?? cell?.text ?? '';
    const v = cell?.v;
    // (A column's cells are all on the same side; only words go on in a second line.)
    const kind = `${col.kind === 'number' ? 'number ' : ''}${typed == null && v != null && typeof v !== 'string' ? 'value' : 'text'}`;
    const error = typed == null && cell?.error;
    const odd = typed == null && cell?.odd;
    const key = `${kind}\n${typed != null}\n${!!cell?.formula}\n${!!odd}\n${error ? `${error.code} ${error.about}` : ''}\n${text}`;
    if (td.key === key) return;
    td.key = key;
    td.className = [kind, typed != null && 'typing', cell?.formula && 'result', error && 'wrong', odd && 'odd'].filter(Boolean).join(' ');
    const [box] = td.children;
    td.title = odd ? t('Not counted: this isn’t read as a number') : '';
    if (typed != null) box.textContent = `${typed}\u200b`; // (so that an empty one keeps its height)
    else if (error) box.replaceChildren(el('span', { title: troubleText(error) }, el('span', { 'aria-hidden': 'true' }, '?'), el('span', { class: 'sr' }, troubleText(error))));
    else box.replaceChildren(...(typeof v === 'string' ? rich(text) : [text]));
  }

  /** Rows on their way to a new place slide there. */
  const tops = () => new Map(lines.map((row) => [row, row.getBoundingClientRect().top]));
  function glide(before) {
    for (const row of lines.slice(0, 60)) {
      const by = before.has(row) ? before.get(row) - row.getBoundingClientRect().top : 0;
      if (by) animate(row, [{ transform: `translateY(${by}px)` }, { transform: 'none' }]);
    }
  }
  /** Two rows change places. */
  function swap(r, by) {
    const [a, b] = [lines[r], lines[r + by]];
    select({ r: r + by, c: at.c });
    if (!a || !b) return;
    animate(b, [{ transform: `translateY(${-by * a.offsetHeight}px)` }, { transform: 'none' }], { duration: 180 });
    animate(a, [{ transform: `translateY(${by * b.offsetHeight}px)` }, { transform: 'none' }], { duration: 180 });
  }
  /** Fade the side there is more on. */
  function edges() {
    const more = scroller.scrollWidth - scroller.clientWidth;
    scroller.classList.toggle('more-left', scroller.scrollLeft > 2);
    scroller.classList.toggle('more-right', scroller.scrollLeft < more - 2);
  }
  new ResizeObserver(edges).observe(scroller);

  // ---- Places --------------------------------------------------------------------------------------------------------

  const width = () => view.cols.length;
  const near = ({ r, c }) => ({ r: Math.max(-1, Math.min(r, view.lines.length - 1)), c: Math.max(view.editable && r >= 0 ? -1 : 0, Math.min(c, width() - 1)) });
  /** The element at a place: a cell, or the button of a name or a row. */
  function elementAt({ r, c }) {
    if (r < 0) return heads[c]?.button;
    return c < 0 ? lines[r]?.handle?.firstChild : lines[r]?.tds[c];
  }
  /** The place an event was at, or null. */
  function placeOf(target) {
    const cell = target.closest?.('td, th');
    if (!cell || !table.contains(cell) || cell === corner) return null;
    const row = cell.parentNode;
    return { r: row === names ? -1 : row.r, c: cell.classList.contains('handle') ? -1 : Number(cell.dataset.c) };
  }
  /** The selected cells: { top, bottom, left, right }. */
  const area = () => {
    const b = end || at;
    return { top: Math.min(at.r, b.r), bottom: Math.max(at.r, b.r), left: Math.max(0, Math.min(at.c, b.c)), right: Math.max(at.c, b.c) };
  };

  let marked = [];
  /** Show what is selected, and let Tab come back to it. */
  function mark() {
    for (const node of marked) {
      node.classList.remove('in-range', 'at');
      node.removeAttribute('aria-selected');
      node.tabIndex = -1;
    }
    marked = [];
    const now = elementAt(at) || heads[0]?.button;
    if (!now) return;
    now.tabIndex = 0;
    marked.push(now);
    if (at.r < 0 || at.c < 0) return;
    now.classList.add('at');
    now.setAttribute('aria-selected', 'true');
    if (!end) return;
    const { top, bottom, left, right } = area();
    for (let r = Math.max(0, top); r <= bottom; r++) {
      for (let c = left; c <= right; c++) {
        const td = lines[r].tds[c];
        td.classList.add('in-range');
        td.setAttribute('aria-selected', 'true');
        marked.push(td);
      }
    }
  }
  const hasFocus = () => table.contains(document.activeElement) || app.waiting();
  const focus = () => elementAt(at)?.focus({ preventScroll: true });
  // An input method begins a word only in a field, so where someone may use one, the field takes the focus over from the cell.
  let composed = false;
  plane.addEventListener('compositionstart', () => (composed = true));
  table.addEventListener('focusin', (e) => {
    if ((composed || composes()) && view.editable && !finger && !app.typing() && at.r >= 0 && at.c >= 0 && e.target === elementAt(at)) app.wait(at);
  });
  function select(to, { extend = false, quiet = false } = {}) {
    pressed = whole = false;
    if (extend && at.r >= 0 && at.c >= 0) end = near({ r: Math.max(0, to.r), c: Math.max(0, to.c) });
    else {
      at = near(to);
      end = null;
    }
    if (end && end.r === at.r && end.c === at.c) end = null;
    mark();
    if (quiet) return;
    focus();
    const now = elementAt(end || at);
    if (now) reveal(now);
    app.selected();
  }

  // ---- Presses -------------------------------------------------------------------------------------------------------

  let drag = null; // { again: whether the cell was selected before, moved }
  let handled = false; // the press did what it was for: no click
  table.addEventListener('pointerdown', (e) => {
    finger = e.pointerType === 'touch';
    handled = false;
    const to = placeOf(e.target);
    if (!to || e.button) return;
    if (finger) return;
    // While a formula is being typed, a press on a cell puts it in.
    if (app.point(to)) {
      handled = true;
      e.preventDefault();
      return;
    }
    if (to.r < 0 || to.c < 0) return;
    // A second press on a cell types in it; not the first one on the cell that Enter went to.
    const again = pressed && hasFocus() && elementAt(at) === elementAt(to) && !end && !e.shiftKey;
    const now = app.leave(to);
    e.preventDefault();
    select(now, { extend: e.shiftKey });
    pressed = true;
    drag = { again, moved: false };
  });
  table.addEventListener('mousedown', (e) => {
    // (A finger may only want to scroll: this comes once it was a tap.)
    const to = finger && placeOf(e.target);
    if (to && app.point(to)) handled = true;
    if (handled || (app.typing() && placeOf(e.target))) e.preventDefault();
  });
  table.addEventListener('pointermove', (e) => {
    if (!drag || !(e.buttons & 1)) return;
    const to = placeOf(e.target);
    const b = end || at;
    if (!to || to.r < 0 || to.c < 0 || (to.r === b.r && to.c === b.c)) return;
    drag.moved = true;
    select(to, { extend: true });
  });
  addEventListener('pointerup', () => {
    if (drag?.again && !drag.moved) app.edit(at);
    drag = null;
  });
  addEventListener('pointercancel', () => (drag = null));
  table.addEventListener('click', (e) => {
    const on = placeOf(e.target);
    if (!on || handled) return;
    // (A cell pressed with the mouse was dealt with when the press began.)
    const to = on.r < 0 || on.c < 0 || finger ? app.leave(on) : on;
    if (to.r < 0) {
      select(to);
      if (view.editable) app.openColumn(to.c, heads[to.c].button);
      else app.sort(to.c);
    } else if (to.c < 0) {
      select(to);
      app.openRow(to.r, elementAt(to));
    } else if (finger) {
      if (view.editable) app.edit(to, { finger: true });
      else select(to);
    }
  });

  // ---- Keys ----------------------------------------------------------------------------------------------------------

  plane.addEventListener('keydown', (e) => {
    if (app.typing() || !(table.contains(e.target) || app.waiting())) return;
    const { r, c } = end && e.shiftKey ? end : at;
    const ctrl = e.ctrlKey || e.metaKey;
    const last = view.lines.length - 1;
    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (e.altKey && step?.[0] && at.r >= 0 && view.editable) app.moveRow(at.r, step[0]);
    else if (e.altKey) return;
    else if (step) select(ctrl ? { r: step[0] ? (step[0] < 0 ? 0 : last) : r, c: step[1] ? (step[1] < 0 ? 0 : width() - 1) : c } : { r: r + step[0], c: c + step[1] }, { extend: e.shiftKey });
    else if (e.key === 'Home' || e.key === 'End') select({ r: ctrl ? (e.key === 'Home' ? 0 : last) : r, c: e.key === 'Home' ? 0 : width() - 1 }, { extend: e.shiftKey });
    else if (ctrl && letterOf(e) === 'a' && last >= 0) {
      app.unfold();
      at = { r: 0, c: 0 };
      select({ r: view.lines.length - 1, c: width() - 1 }, { extend: true });
      whole = true;
    } else if (undoKey(e) && view.editable) app[undoKey(e)]();
    else if (e.key === 'Escape') select(at);
    else if (e.key === 'Tab') {
      if (!app.tab(at, e.shiftKey)) {
        // (It leaves the table, but not in the middle of a new row. The field that waits lies after the cell: not back to that.)
        if (app.waiting() && e.shiftKey) elementAt(at).tabIndex = -1;
        setTimeout(mark);
        return;
      }
    }
    else if (at.r < 0 || at.c < 0 || !view.editable || ctrl) return; // (the buttons there have keys of their own)
    else if (isEnter(e) || e.key === 'F2') app.edit(at);
    else if (e.key === 'Delete' || e.key === 'Backspace') clear();
    else if ([...e.key].length === 1 || isComposing(e)) {
      // The field is there before the letter is, so it goes in.
      if (e.key === ' ') e.preventDefault();
      else if (app.waiting()) return;
      app.edit(at, { over: true });
      return;
    } else return;
    e.preventDefault();
    e.stopPropagation();
  });

  const places = ({ top, bottom }) => Array.from({ length: bottom - top + 1 }, (_, i) => top + i);
  function clear() {
    const range = area();
    app.fill(places(range), range.left, places(range).map(() => Array.from({ length: range.right - range.left + 1 }, () => '')));
  }
  const mine = () => !app.typing() && at.r >= 0 && at.c >= 0 && hasFocus();
  const minus = ({ v, text }) => (v && typeof v === 'object' ? text.replace('−', '-') : text); // (as a spreadsheet writes it)
  // Other apps get what the cells show; pasted here again, their formulas come back.
  let copied = {}; // { text, own: the cells' own texts, from: where they were, { rows, left }, heads: whether the names come first }
  const copy = (e, { cut = false } = {}) => {
    const { left, right } = area();
    const rows = places(area()).map((r) => view.lines[r]);
    const cells = rows.map((line) => line.cells.slice(left, right + 1));
    const heads = whole ? [view.cols] : [];
    copied = {
      text: toTabs([...heads.map((cols) => cols.map((col) => col.name)), ...cells.map((row) => row.map(minus))]),
      own: [...heads.map((cols) => cols.map(({ name, formula }) => (formula ? `${name} = ${formula}` : name))), ...cells.map((row) => row.map((cell) => cell.own || cell.text))],
      was: app.sheet(),
      heads: whole,
      feet: rows.filter((line) => line.foot).length,
      // (What is taken away and put somewhere else goes on about the same cells.)
      from: cut ? {} : { rows: rows.map((line) => line.number), left },
    };
    e.clipboardData.setData('text/plain', copied.text);
    // (To know it again: the same text could come from anywhere.)
    copied.html = `data-copy="${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}"`;
    const texts = copied.text.split('\n').map((line) => line.split('\t').map((x) => x.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`)));
    e.clipboardData.setData('text/html', texts.length > 1 || texts[0].length > 1 ? `<table ${copied.html}>${texts.map((line) => `<tr>${line.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>` : `<span ${copied.html}>${texts[0][0]}</span>`);
    e.preventDefault();
  };
  document.addEventListener('copy', (e) => mine() && !String(getSelection()) && copy(e));
  document.addEventListener('cut', (e) => {
    if (!mine() || !view.editable) return;
    copy(e, { cut: true });
    clear();
  });
  document.addEventListener('paste', (e) => {
    if (!(mine() || (at.r < 0 && !app.typing() && hasFocus())) || !view.editable) return;
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;
    e.preventDefault();
    paste(text, e.clipboardData.getData('text/html'));
  });
  /** Put a pasted text in, from the selected cell or name on. */
  function paste(text, html, fresh) {
    const own = text.replace(/\r\n/g, '\n') === copied.text && !!html?.includes(copied.html);
    // (The table may have changed since: what a formula is about has moved, then.)
    if (own && copied.was !== app.sheet()) copied = { ...copied, ...sinceThen(copied.was, app.sheet(), copied.own, copied.from), was: app.sheet() };
    let texts = own ? copied.own : pasted(text, html) || [[text.replace(/\s+/g, ' ').trim()]];
    let from = own ? copied.from : null;
    // The rows under the line of a copied table don't go among the others: the table has its own, or they are empty and come back.
    const label = (cells) => nameKey(cells[0] || '');
    const foot = view.lines.filter((line) => line.foot);
    const c0 = fresh ? fresh.c : Math.max(0, at.c);
    const feet = !foot.length ? 0 : own ? copied.feet : Number(c0 === 0 && texts.length > 1 && texts[0].length > 1 && !!label(texts.at(-1)) && foot.some((line) => nameKey(line.cells[c0]?.own || '') === label(texts.at(-1))));
    let under = [];
    if (feet && feet < texts.length && (fresh || at.r < 0 || !view.lines[at.r].foot) && !(end && texts.length === area().bottom - area().top + 1)) {
      if (own && foot.every((line) => line.cells.every((cell) => !cell.own))) under = texts.slice(-feet);
      texts = texts.slice(0, -feet);
      if (from?.rows) from = { ...from, rows: from.rows.slice(0, -feet) };
    }
    if (!fresh && at.r < 0) {
      app.fillNames(at.c, texts, under, own);
      app.selected();
      return;
    }
    if (fresh) {
      if (texts.length > 1 && texts[0].some(Boolean) && (own ? copied.heads : texts[0].every((name, k) => nameKey(name) === nameKey(view.cols[c0 + k]?.name || '')))) texts = texts.slice(1);
      const r = app.fillNew(fresh, c0, texts, from);
      if (r !== false) {
        select({ r, c: c0 });
        end = texts.length > 1 || texts[0].length > 1 ? near({ r: r + texts.length - 1, c: c0 + texts[0].length - 1 }) : null;
        mark();
      }
      app.selected();
      return;
    }
    // (More than what is selected goes on in the rows after it, also in those that don't show yet.)
    if (end) {
      const { top, bottom, left, right } = area();
      [at, end] = [{ r: top, c: left }, { r: bottom, c: right }];
      if (at.r === end.r && at.c === end.c) end = null;
    }
    if (texts.length > area().bottom - area().top + 1 && !view.lines[at.r].foot) {
      end = null;
      app.unfold();
    }
    const range = area();
    const { top: r, left: c, bottom } = range;
    // (Names that stand over these columns already aren't a row.)
    if (texts.length > 1 && texts[0].some(Boolean) && (own ? copied.heads : texts[0].every((name, k) => nameKey(name) === nameKey(view.cols[c + k]?.name || '')))) texts = texts.slice(1);
    if (end && texts.length === 1 && texts[0].length === 1) {
      // One value goes in every cell that is selected.
      const rows = places(range);
      if (from?.rows) from = { ...from, rows: rows.map(() => from.rows[0]) };
      const wide = Array.from({ length: range.right - c + 1 }, (_, k) => k);
      app.fill(rows, c, rows.map(() => wide.map(() => texts[0][0])), { bottom, from, same: true });
      app.selected();
      return;
    }
    if (app.fill([...texts.map((_, i) => r + i), ...under.map((_, i) => view.lines.length - foot.length + i)], c, [...texts, ...under], { bottom, from, under: under.length })) end = texts.length > 1 || texts[0].length > 1 ? near({ r: Math.min(at.r, area().top) + texts.length - 1, c: c + texts[0].length - 1 }) : null;
    mark();
    app.selected();
  }

  return {
    node,
    plane,
    draw,
    select,
    focus,
    paste,
    swap,
    elementAt,
    /** Keep the columns as wide as they are, while the letters are there. */
    hold(on) {
      const wide = heads.map(({ th }) => th.getBoundingClientRect().width);
      heads.forEach(({ th }, c) => (th.style.width = on ? `${wide[c]}px` : ''));
    },
    get at() {
      return at;
    },
    /** The selected cells, when there are several. */
    get range() {
      return end && at.r >= 0 ? area() : null;
    },
    get finger() {
      return finger;
    },
    hasFocus,
  };
}
