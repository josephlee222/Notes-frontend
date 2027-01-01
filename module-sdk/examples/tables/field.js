// Typing in a cell or a name: a field that lies over it, and under it, for formulas, what they come to and buttons with the
// names and functions to put in.
import DOWN from 'notes-kit/icons/ArrowDownward';
import RIGHT from 'notes-kit/icons/ArrowForward';
import CALCULATE from 'notes-kit/icons/CalculateOutlined';
import EDIT from 'notes-kit/icons/EditOutlined';
import { button, el, isEnter, isEscape, reveal, t } from 'notes-kit';
import { cellName, quoted } from './formula.js';
import { troubleText } from './i18n.js';

const FUNCTIONS = ['sum', 'average', 'min', 'max', 'count', 'round', 'if', 'percent'];
const SIGNS = ['+', '-', '*', '/'];
// Someone who is still typing doesn't need to hear that it isn't right yet.
const PATIENCE = 900;

/**
 * app: { cover(): the element of the cell being typed in; result(): { text, error } what it comes to by now; names(): the
 *        columns' names; begin(): a word was begun while it waited; typed(): something was typed; done({ save, go }): it is over;
 *        pasted(text): several cells were pasted }
 */
export function fieldView(app, { plane, sheet }) {
  let now = null; // { was, head, own, foot, hint }
  let quiet = 0;
  let telling = 0;
  let tall = 0; // how tall the help was
  const area = el('textarea', { class: 'editor', rows: 1, autocomplete: 'off', autocapitalize: 'sentences', spellcheck: 'false' });
  const ghost = el('div', { 'aria-hidden': 'true' }); // the same text in the same clothes, to measure it
  const says = el('p', { class: 'says' });
  const chips = el('div', { class: 'chips' });
  // (What a screen reader says of it: once the fingers rest, not at every key.)
  const news = el('p', { class: 'sr', role: 'status' });
  const help = el('div', { class: 'help' }, says, chips, news);
  // (A press here leaves the caret, and a phone's keyboard, where they are. Stopping pointerdown would lose the click in Safari.)
  help.addEventListener('mousedown', (e) => e.preventDefault());

  /** Whether what is typed is a formula, or has one. */
  const formula = () => (now.head ? /[=＝]/.test(area.value) : /^\s*[=＝]/.test(area.value));

  /**
   * Open it. text: what is there; value: what to put in it (the text); over: typing goes over what was there; label; head: it is
   * a column's name; right: its text is on that side; pad: numbers go in it, which are quicker with a phone's number pad;
   * hint: { text, shown, action, onAction }, words about the cell; pick: [from, to] of what is selected. After wait() what is
   * being typed already stays.
   */
  function open({ text, value = text, over = false, finger = false, label, head = false, foot = false, right = false, pad = false, hint = null, pick }) {
    const begun = over && waits();
    now = { was: text, head, foot, over, hint };
    if (!begun) area.value = over ? '' : value;
    area.setAttribute('aria-label', label);
    area.enterKeyHint = finger && !head ? 'next' : 'done';
    area.placeholder = hint?.shown || '';
    // (The = button brings the letters back.)
    area.inputMode = finger && pad && !formula() ? 'decimal' : 'text';
    area.className = ['editor', right && 'number', head && 'head'].filter(Boolean).join(' ');
    if (!area.isConnected) plane.append(area);
    draw();
    if (!begun) {
      area.focus({ preventScroll: true });
      area.setSelectionRange(...(pick || [area.value.length, area.value.length]));
    }
    reveal(area);
  }
  /** Lie over a cell out of sight, with the focus, for a word that someone may begin there. label: the cell and what is in it. */
  function wait(cell, label) {
    const [a, b] = [cell, plane].map((node) => node.getBoundingClientRect());
    area.value = '';
    area.className = 'editor waiting';
    area.inputMode = 'text';
    area.enterKeyHint = 'done';
    area.placeholder = '';
    area.setAttribute('aria-label', label);
    Object.assign(area.style, { left: `${a.left - b.left}px`, top: `${a.top - b.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    if (!area.isConnected) plane.append(area);
    area.focus({ preventScroll: true });
  }
  const waits = () => !now && area.isConnected && document.activeElement === area;
  function close() {
    now = null;
    clearTimeout(quiet);
    clearTimeout(telling);
    news.textContent = '';
    area.remove();
    ghost.remove();
    help.remove();
    document.documentElement.style.minHeight = '';
  }

  /** Lay it over its cell again, and say what it comes to. */
  function draw() {
    if (!now) return;
    const cell = app.cover();
    if (!cell) return;
    const [a, b, all] = [cell, plane, sheet].map((node) => node.getBoundingClientRect());
    // As wide as its cell, or as what is typed in it: a long formula lies over the cells beside it.
    ghost.textContent = `${area.value}\u200b`;
    ghost.className = area.className;
    ghost.style.width = '';
    if (!ghost.isConnected) plane.append(ghost);
    // (A narrow column gets some room to type in, but not over its neighbours as long as the text fits.)
    const own = ghost.offsetWidth + 4;
    const width = Math.min(all.width, area.value && own <= a.width ? a.width : Math.max(a.width, 80, own));
    ghost.style.width = `${width}px`;
    const left = area.classList.contains('number') ? a.right - width : a.left;
    Object.assign(area.style, {
      left: `${Math.max(all.left, Math.min(left, all.right - width)) - b.left}px`,
      top: `${a.top - b.top}px`,
      width: `${width}px`,
      height: `${Math.max(a.height, ghost.offsetHeight)}px`,
    });
    drawHelp(area.getBoundingClientRect());
  }
  function drawHelp(a) {
    const calculates = formula();
    if (!calculates && !now.hint && !(area.inputMode === 'decimal')) {
      help.remove();
      document.documentElement.style.minHeight = '';
      return;
    }
    if (calculates) {
      const { text = '', error } = app.result() || {};
      clearTimeout(quiet);
      says.classList.toggle('waiting', !!error);
      if (!error) says.textContent = text === '' ? t('Nothing yet') : `= ${text}`;
      else quiet = setTimeout(() => now && ((says.textContent = troubleText(error)), says.classList.remove('waiting')), says.textContent && !says.classList.contains('waiting') ? 0 : PATIENCE);
      if (error && says.classList.contains('waiting')) says.textContent = '=';
    } else says.textContent = now.hint?.text || '';
    clearTimeout(telling);
    telling = setTimeout(() => (news.textContent = says.textContent === '=' ? '' : says.textContent), PATIENCE + 50);
    says.hidden = !says.textContent;
    drawChips(calculates);
    if (!help.isConnected) {
      sheet.append(help);
      tall = 0;
    }
    // (Also when it grows: "Calculate" brings the names. What is typed in stays in sight, whatever fits under it.)
    if (help.offsetHeight > tall + 8) {
      setTimeout(() => help.isConnected && reveal(help), 200); // (once the app has made the frame as tall as the page)
      setTimeout(() => now && reveal(area), 210);
    }
    tall = help.offsetHeight;
    // Under the cell, and with its side.
    const all = sheet.getBoundingClientRect();
    const left = area.classList.contains('number') ? a.right - help.offsetWidth : a.left;
    help.style.top = `${a.bottom - all.top + 6}px`;
    help.style.left = `${Math.max(0, Math.min(left - all.left, all.width - help.offsetWidth))}px`;
    // (The frame is as tall as the page: it has to have room for this, too.)
    document.documentElement.style.minHeight = `${Math.ceil(help.getBoundingClientRect().bottom + scrollY + 8)}px`;
  }
  function drawChips(calculates) {
    const names = app.names();
    const key = calculates ? `${names.join('\n')}\n${area.inputMode}` : `${now.hint?.action || ''} ${area.inputMode}`;
    if (chips.key === key) return;
    chips.key = key;
    if (!calculates) {
      chips.replaceChildren(
        ...[
          area.inputMode === 'decimal' && button('−', { class: 'sign-key', 'aria-label': t('Minus'), onclick: minus }),
          area.inputMode === 'decimal' && button(t('Calculate'), { icon: CALCULATE, onclick: letters }),
          // (An iPhone's number pad has no keys for these.)
          area.inputMode === 'decimal' && button(t('Next'), { icon: RIGHT, round: true, onclick: () => app.done({ save: true, go: 'tab' }) }),
          area.inputMode === 'decimal' && button(t('Below'), { icon: DOWN, round: true, onclick: () => app.done({ save: true, go: 'down' }) }),
          now.hint?.action && button(now.hint.action, { icon: EDIT, onclick: now.hint.onAction }),
        ].filter(Boolean),
      );
      return;
    }
    chips.replaceChildren(
      ...names.map((name) => button(name, { onclick: () => putName(name) })),
      ...SIGNS.map((sign) => button({ '-': '−', '*': '×', '/': '÷' }[sign] || sign, { class: 'sign-key', 'aria-label': { '+': t('Plus'), '-': t('Minus'), '*': t('Times'), '/': t('Divided by') }[sign], onclick: () => put(sign) })),
      ...FUNCTIONS.map((name) => button(name, { class: 'text function', onclick: () => put(`${name}()`, -1) })),
    );
  }
  /** From the number pad to letters, with a formula begun. */
  function letters() {
    area.inputMode = 'text';
    // (Safari changes the keyboard only when the field gets the focus again.)
    leaving = false;
    area.blur();
    area.focus({ preventScroll: true });
    leaving = true;
    area.value = `=${area.value.trim()}`;
    area.setSelectionRange(area.value.length, area.value.length);
    typed();
  }
  function minus() {
    area.value = /^[-−]/.test(area.value) ? area.value.slice(1) : `-${area.value}`;
    typed();
  }

  // ---- Putting names in ----------------------------------------------------------------------------------------------

  const before = () => area.value.slice(0, area.selectionStart);
  const inBrackets = () => (before().match(/\(/g) || []).length > (before().match(/\)/g) || []).length;
  /** Whether a name or a cell can come where the caret is. */
  const wants = () => formula() && /[=＝+\-−*×/÷(,^<>&;]\s*$/.test(before());
  /** Put a text where the caret is, with a space around names and signs. back: how far the caret stays behind its end. */
  function put(text, back = 0) {
    const { selectionStart: from, selectionEnd: to, value } = area;
    const space = from > 0 && !/[\s(]$/.test(value.slice(0, from)) && !/^[=＝]$/.test(value.slice(0, from).trim()) ? ' ' : '';
    area.value = value.slice(0, from) + space + text + value.slice(to);
    const caret = from + space.length + text.length + back;
    area.setSelectionRange(caret, caret);
    typed();
  }
  /** Under the line of a table a column's name alone is its last result, so its sum is what someone wants there. */
  const putName = (name) => put(now.foot && !inBrackets() ? `sum(${quoted(name)})` : quoted(name));
  /** A press on another cell while a formula waits for one goes in: row, c: its place, name: its column's, inNames: it is the
   *  name itself, sameRow, foot. A column's formula is for all rows, so there it is always the name. */
  function point({ row, c, name, inNames, sameRow, foot }) {
    if (!now || !wants()) return false;
    if (name && (inNames || (sameRow && !foot) || (now.head && !foot))) putName(name);
    else if (inNames) return false;
    else put(cellName(row, c));
    return true;
  }

  // ---- Keys ----------------------------------------------------------------------------------------------------------

  const typed = () => app.typed();
  let leaving = true;
  area.addEventListener('compositionstart', () => waits() && app.begin());
  area.addEventListener('input', () => {
    if (waits()) app.begin();
    if (!now) return;
    if (/[\r\n]/.test(area.value)) {
      const { selectionStart: at } = area;
      area.value = area.value.replace(/[\r\n]+/g, ' ');
      area.setSelectionRange(at, at);
    }
    typed();
  });
  area.addEventListener('keydown', (e) => {
    if (!now) return;
    const arrow = now.over && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && !formula() && { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (isEnter(e)) app.done({ save: true, go: e.shiftKey ? 'up' : 'enter' });
    else if (e.key === 'Tab') app.done({ save: true, go: e.shiftKey ? 'back' : 'tab' });
    else if (isEscape(e)) app.done({ save: false });
    else if (arrow && !e.isComposing) app.done({ save: true, go: arrow });
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  area.addEventListener('paste', (e) => {
    const text = e.clipboardData.getData('text/plain');
    if (!now || now.head || !/[\t\n]/.test(text.trim()) || (area.value && area.value !== now.was)) return;
    e.preventDefault();
    e.stopPropagation(); // (or the table pastes it once more)
    app.pasted(text, e.clipboardData.getData('text/html'));
  });
  area.addEventListener('blur', () => leaving && now && document.activeElement !== area && app.done({ save: true }));

  return {
    open,
    wait,
    close,
    draw,
    point,
    /** What is typed, while it is open. */
    get value() {
      return now && area.value.trim();
    },
    get text() {
      return area.value;
    },
    /** Whether it has the focus without being open: see wait(). */
    get waits() {
      return waits();
    },
    get calculates() {
      return !!now && formula();
    },
    /** Whether that is anything new. */
    get changed() {
      return !!now && (now.over && !area.value ? false : area.value.trim() !== now.was.trim());
    },
  };
}
