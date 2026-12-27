// The table itself: drawing it, going from cell to cell, selecting, copying and pasting. What a press or a key means for the
// text is up to block.js (`app`); this only knows places: { r, c }, where r is a line on screen (-1: the names) and c a column
// (-1: the handle in front of a row).
import { animate, h, icon, isComposing, isEnter, place, reduced, rich } from './dom.js';
import { composes, t, troubleText } from './i18n.js';
import { pasted, toTabs } from './sheet.js';

/**
 * app: { editable(), edit(place, options), typing(), leave(), wait(place): someone may begin to type there; waiting(): whether the
 *        field has the focus for that, point(place), fill(lines, left, texts, bottom), openColumn(c, button), sort(c), openRow(r, button),
 *        moveRow(r, by), tab(place, back), undo(), redo(), selected() }
 */
export function gridView(app) {
  const names = h('tr', { class: 'names' });
  const body = h('tbody');
  const foot = h('tfoot');
  const table = h('table', { role: 'grid' }, h('thead', {}, names), body, foot);
  // The field for typing (field.js) lies over a cell, and goes sideways with the table.
  const plane = h('div', { class: 'plane' }, table);
  const scroller = h('div', { class: 'scroll', onscroll: () => edges() }, plane);
  const node = h('div', { class: 'sheet' }, scroller);

  let view = { lines: [], cols: [], editable: false };
  let rows = new Map(); // a row's place in the text -> its node
  let lines = []; // the nodes as they are on screen
  let heads = [];
  let at = { r: 0, c: 0 };
  let end = null; // the other corner, when several cells are selected
  let finger = false; // whether the last press was one
  let pressed = false; // whether a press selected the cell

  // ---- Drawing -------------------------------------------------------------------------------------------------------

  /** view: { lines: [{ key, foot, cells, fresh }], cols, editable, sort, typing: { r, c, text: null while it is a formula } | null, label } */
  function draw(next) {
    const before = view.sort !== next.sort && !reduced() ? tops() : null;
    const inside = hasFocus();
    view = next;
    table.setAttribute('aria-label', next.label);
    drawNames();
    const seen = new Map();
    lines = next.lines.map((line) => {
      const row = rows.get(line.key) || h('tr', { class: line.fresh ? 'fresh' : line.foot ? 'foot' : '' });
      seen.set(line.key, row);
      drawRow(row, line);
      return row;
    });
    rows = seen;
    place(body, lines.filter((_, i) => !next.lines[i].foot));
    place(foot, lines.filter((_, i) => next.lines[i].foot));
    foot.hidden = !foot.firstChild;
    at = near(at);
    end = end && near(end);
    mark();
    if (inside && !app.typing()) focus();
    edges();
    if (before) glide(before);
  }
  function drawNames() {
    const { cols, editable, sort, typing } = view;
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
  const corner = h('td', { class: 'handle', role: 'presentation' });
  function makeHead(c) {
    const name = h('span', { class: 'name' });
    const letter = h('span', { class: 'letter', 'aria-hidden': 'true' });
    const sign = h('span', { class: 'sign', 'aria-hidden': 'true' }, '=');
    const arrow = icon('up', 'arrow');
    const button = h('button', { type: 'button', tabIndex: -1 }, letter, sign, name, arrow);
    return { th: h('th', { scope: 'col', 'data-c': c }, button), button, name, letter, mark: sign, arrow };
  }
  function drawRow(row, line) {
    const { cols, editable, typing } = view;
    const r = view.lines.indexOf(line);
    row.r = r;
    if (editable && !row.handle) {
      row.handle = h('td', { class: 'handle' }, h('button', { type: 'button', tabIndex: -1, 'aria-haspopup': 'dialog' }, icon('more'), h('span', { class: 'number', 'aria-hidden': 'true' })));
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
        td = cells[c] = h('td', { role: 'gridcell', tabIndex: -1, 'data-c': c }, h('div', { class: 'in' }));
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
    const key = `${kind}\n${typed != null}\n${!!cell?.formula}\n${error ? `${error.code} ${error.about}` : ''}\n${text}`;
    if (td.key === key) return;
    td.key = key;
    td.className = [kind, typed != null && 'typing', cell?.formula && 'result', error && 'wrong'].filter(Boolean).join(' ');
    const [box] = td.children;
    if (typed != null) box.textContent = `${typed}\u200b`; // (so that an empty one keeps its height)
    else if (error) box.replaceChildren(h('span', { title: troubleText(error) }, h('span', { 'aria-hidden': 'true' }, '?'), h('span', { class: 'sr' }, troubleText(error))));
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
    for (const el of marked) {
      el.classList.remove('in-range', 'at');
      el.tabIndex = -1;
    }
    marked = [];
    const now = elementAt(at) || heads[0]?.button;
    if (!now) return;
    now.tabIndex = 0;
    marked.push(now);
    if (at.r < 0 || at.c < 0) return;
    now.classList.add('at');
    if (!end) return;
    const { top, bottom, left, right } = area();
    for (let r = Math.max(0, top); r <= bottom; r++) {
      for (let c = left; c <= right; c++) {
        const td = lines[r].tds[c];
        td.classList.add('in-range');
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
    pressed = false;
    if (extend && at.r >= 0 && at.c >= 0) end = near({ r: Math.max(0, to.r), c: Math.max(0, to.c) });
    else {
      at = near(to);
      end = null;
    }
    if (end && end.r === at.r && end.c === at.c) end = null;
    mark();
    if (quiet) return;
    focus();
    elementAt(end || at)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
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
    app.leave();
    e.preventDefault();
    select(to, { extend: e.shiftKey });
    pressed = true;
    drag = { again, moved: false };
  });
  table.addEventListener('mousedown', (e) => {
    // (A finger may only want to scroll: this comes once it was a tap.)
    const to = finger && placeOf(e.target);
    if (to && app.point(to)) handled = true;
    if (handled) e.preventDefault();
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
    const to = placeOf(e.target);
    if (!to || handled) return;
    if (to.r < 0) {
      app.leave();
      select(to);
      if (view.editable) app.openColumn(to.c, heads[to.c].button);
      else app.sort(to.c);
    } else if (to.c < 0) {
      app.leave();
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
    else if (ctrl && e.key.toLowerCase() === 'a' && last >= 0) {
      at = { r: 0, c: 0 };
      select({ r: last, c: width() - 1 }, { extend: true });
    } else if (ctrl && e.key.toLowerCase() === 'z' && view.editable) (e.shiftKey ? app.redo : app.undo)();
    else if (ctrl && e.key.toLowerCase() === 'y' && view.editable) app.redo();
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
  // Other apps get what the cells show; pasted here again, their formulas come back.
  let copied = {};
  const copy = (e) => {
    const { left, right } = area();
    const cells = places(area()).map((r) => view.lines[r].cells.slice(left, right + 1));
    copied = { text: toTabs(cells.map((row) => row.map((cell) => cell.text))), own: cells.map((row) => row.map((cell) => cell.own || cell.text)) };
    e.clipboardData.setData('text/plain', copied.text);
    e.preventDefault();
  };
  document.addEventListener('copy', (e) => mine() && !String(getSelection()) && copy(e));
  document.addEventListener('cut', (e) => {
    if (!mine() || !view.editable) return;
    copy(e);
    clear();
  });
  document.addEventListener('paste', (e) => {
    if (!mine() || !view.editable) return;
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;
    e.preventDefault();
    paste(text);
  });
  /** Put a pasted text in, from the selected cell on. */
  function paste(text) {
    const { top: r, left: c, bottom } = area();
    const texts = (text.replace(/\r\n/g, '\n') === copied.text && copied.own) || pasted(text) || [[text.replace(/\s+/g, ' ').trim()]];
    app.fill(texts.map((_, i) => r + i), c, texts, bottom);
    end = texts.length > 1 || texts[0].length > 1 ? near({ r: r + texts.length - 1, c: c + texts[0].length - 1 }) : null;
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
