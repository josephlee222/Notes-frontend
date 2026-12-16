// Kanban: a sample Notes module. Cards are notes; a note's column is its label (Board/To do, Board/Doing,
// Board/Done). Drag a card to another column (long-press first on touch screens), or focus it and press
// the left or right arrow key; Enter opens the note in the app.
import { connect, notes, ui } from './notes-sdk.js';

const PREFIX = 'Board/';
const COLUMNS = ['To do', 'Doing', 'Done'].map((name) => ({ name, label: PREFIX + name }));
const board = document.getElementById('board');
const status = document.getElementById('status');
const reduced = () => getComputedStyle(document.documentElement).getPropertyValue('--notes-medium').trim() === '0ms';

let cards = COLUMNS.map(() => []); // per column: { id, title, excerpt, tags, updated_at, locked, permission, saving }
let loaded = false;
let busy = 0; // moves and adds in flight: a refresh waits for them
let adding = null; // column index with the new-card box open
let drag = null;
let changes = 0; // bumped by every local change, so a refresh that started before it is thrown away

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const columnOf = (label) => COLUMNS.findIndex((c) => c.label.toLowerCase() === label.toLowerCase());
const canMove = (c) => !c.locked && c.permission !== 'view' && !c.saving;
const open = (c) => !c.saving && ui.openNote(c.id);
const find = (id) => {
  for (let i = 0; i < cards.length; i++) {
    const j = cards[i].findIndex((c) => c.id === id);
    if (j >= 0) return [i, j];
  }
  return [-1, -1];
};

function say(text, action) {
  status.replaceChildren(text);
  if (action) {
    const b = el('button', 'add', action.label);
    b.style.margin = '0 0 0 8px';
    b.style.padding = '2px 8px';
    b.onclick = action.onClick;
    status.append(b);
  }
  status.hidden = !text;
}

// ---- Loading -------------------------------------------------------------------------------------------------------

async function load() {
  const at = changes;
  try {
    const lists = await Promise.all(COLUMNS.map((c) => notes.list({ label: c.label, limit: 50 })));
    // A card moved or added while this was loading: what came back is already out of date.
    if (at !== changes || busy) return;
    // A note with two board labels shows once, in the later column.
    const seen = new Set();
    const next = COLUMNS.map(() => []);
    for (let i = lists.length - 1; i >= 0; i--) {
      for (const n of lists[i].notes) {
        if (seen.has(n.id)) continue;
        seen.add(n.id);
        next[i].push(n);
      }
    }
    cards = next;
    loaded = true;
    say('');
    render();
  } catch (e) {
    if (!loaded) board.setAttribute('aria-busy', 'false');
    say(e.code === 'consent_needed' ? 'Allow Kanban to use your notes to see the board.' : "Couldn't load the board.", {
      label: 'Try again',
      onClick: load,
    });
  }
}

function refresh() {
  if (loaded && !busy && !drag && adding == null && document.visibilityState === 'visible') load();
}

// ---- Drawing ---------------------------------------------------------------------------------------------------------

function cardEl(c, col) {
  const e = el('article', `card${c.locked ? ' locked' : ''}${c.saving ? ' saving' : ''}`);
  e.dataset.id = c.id;
  e.tabIndex = 0;
  e.setAttribute('role', 'button');
  const title = c.locked ? 'Locked note' : c.title?.trim() || 'Untitled';
  e.append(el('div', `title${!c.locked && !c.title?.trim() ? ' untitled' : ''}`, title));
  if (c.excerpt) e.append(el('div', 'excerpt', c.excerpt));
  e.setAttribute('aria-label', `${title}, in ${COLUMNS[col].name}. Enter opens it${canMove(c) ? ', left and right arrows move it' : ''}.`);
  e.addEventListener('pointerdown', (ev) => startPress(ev, c, col, e));
  e.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      open(c);
    } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      ev.preventDefault();
      const to = col + (ev.key === 'ArrowLeft' ? -1 : 1);
      if (to >= 0 && to < COLUMNS.length) move(c.id, to, { focus: true });
    }
  });
  return e;
}

function render({ focus } = {}) {
  // Keep keyboard focus on the same card when the board is drawn again.
  focus = focus || document.activeElement?.closest?.('.card')?.dataset.id;
  const before = new Map([...board.querySelectorAll('.card')].map((n) => [n.dataset.id, n.getBoundingClientRect()]));
  const scrolls = [...board.querySelectorAll('.cards')].map((n) => n.scrollTop);
  board.setAttribute('aria-busy', String(!loaded));
  const total = cards.reduce((n, l) => n + l.length, 0);
  board.replaceChildren(
    ...COLUMNS.map((column, i) => {
      const col = el('section', 'column');
      col.dataset.col = i;
      col.setAttribute('aria-label', column.name);
      const head = el('header');
      head.append(el('span', null, column.name), el('span', 'count', loaded ? String(cards[i].length) : '·'));
      const list = el('div', 'cards');
      if (!loaded) list.append(...[0, 1].slice(0, 2 - (i === 2)).map(() => el('div', 'skeleton')));
      else list.append(...cards[i].map((c) => cardEl(c, i)));
      if (loaded && !total && i === 0 && adding == null) {
        list.append(el('p', 'empty', `Add a card, or give a note the label ${column.label}.`));
      }
      col.append(head, list);
      if (loaded) col.append(adding === i ? newCardBox(i) : addButton(i));
      return col;
    }),
  );
  board.querySelectorAll('.cards').forEach((n, i) => (n.scrollTop = scrolls[i] || 0));
  // Cards that moved slide from where they were (FLIP); new ones fade in by their own CSS animation.
  if (!reduced()) {
    for (const n of board.querySelectorAll('.card')) {
      const was = before.get(n.dataset.id);
      if (!was) continue;
      n.style.animation = 'none';
      const now = n.getBoundingClientRect();
      const dx = was.left - now.left;
      const dy = was.top - now.top;
      if (!dx && !dy) continue;
      n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
        duration: 300,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
      });
    }
  } else board.querySelectorAll('.card').forEach((n) => before.has(n.dataset.id) && (n.style.animation = 'none'));
  if (focus) board.querySelector(`.card[data-id="${CSS.escape(focus)}"]`)?.focus({ preventScroll: false });
}

function addButton(i) {
  const b = el('button', 'add', '+ Add a card');
  b.onclick = () => {
    adding = i;
    render();
  };
  return b;
}

function newCardBox(i) {
  const box = el('div', 'new');
  const text = el('textarea');
  text.placeholder = 'Title, then details on the next lines';
  text.setAttribute('aria-label', `New card in ${COLUMNS[i].name}`);
  const done = (save) => {
    const value = text.value.trim();
    adding = null;
    if (save && value) add(i, value);
    else render();
  };
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      done(true);
    } else if (e.key === 'Escape') done(false);
  });
  text.addEventListener('blur', () => adding === i && done(true));
  box.append(text, el('p', 'hint', 'Enter to add · Shift+Enter for a new line · Esc to cancel'));
  requestAnimationFrame(() => text.focus());
  return box;
}

// ---- Changes ---------------------------------------------------------------------------------------------------------

async function add(i, value) {
  const [title, ...rest] = value.split('\n');
  const temp = { id: `new-${Date.now()}`, title, excerpt: rest.join(' ').trim(), tags: [COLUMNS[i].label], saving: true };
  cards[i] = [temp, ...cards[i]];
  changes++;
  render();
  busy++;
  try {
    const n = await notes.create({ title: title.trim(), content: rest.join('\n').trim(), tags: [COLUMNS[i].label] });
    cards[i] = cards[i].map((c) => (c === temp ? { ...n, excerpt: temp.excerpt } : c));
  } catch (e) {
    cards[i] = cards[i].filter((c) => c !== temp);
    ui.toast(e.code === 'rate_limited' ? e.message : "Couldn't add the card. Try again.");
  } finally {
    busy--;
    render();
  }
}

async function move(id, to, { focus } = {}) {
  const [from, j] = find(id);
  if (from < 0 || from === to) return;
  const card = cards[from][j];
  if (!canMove(card)) {
    ui.toast(card.locked ? 'Locked notes stay where they are' : 'You can only view this note');
    return;
  }
  const tags = [...card.tags.filter((t) => columnOf(t) < 0 && !t.toLowerCase().startsWith(PREFIX.toLowerCase())), COLUMNS[to].label];
  const moved = { ...card, tags, saving: true };
  cards[from] = cards[from].filter((c) => c.id !== id);
  cards[to] = [moved, ...cards[to]];
  changes++;
  render({ focus: focus && id });
  busy++;
  try {
    const n = await notes.update(id, { tags }, { updatedAt: card.updated_at });
    const [k, m] = find(id);
    if (k >= 0) cards[k][m] = { ...cards[k][m], tags: n.tags, updated_at: n.updated_at, saving: false };
    busy--;
    render({ focus: focus && id });
  } catch (e) {
    busy--;
    if (e.code === 'conflict') {
      ui.toast('That card changed somewhere else. The board is up to date now.');
      await load();
      return;
    }
    // Put it back.
    cards[to] = cards[to].filter((c) => c.id !== id);
    cards[from].splice(j, 0, card);
    render({ focus: focus && id });
    ui.toast(e.code === 'rate_limited' ? e.message : "Couldn't move the card. Try again.");
  }
}

// ---- Dragging (mouse: move a little; touch: press and hold) ----------------------------------------------------------

function startPress(ev, card, col, node) {
  if (ev.button !== 0 || drag) return;
  const touch = ev.pointerType !== 'mouse';
  const start = { x: ev.clientX, y: ev.clientY };
  let timer = null;
  let started = false;
  const begin = (x, y) => {
    if (!canMove(card)) return cleanup();
    started = true;
    node.setPointerCapture?.(ev.pointerId);
    const rect = node.getBoundingClientRect();
    const ghost = node.cloneNode(true);
    ghost.classList.add('ghost');
    Object.assign(ghost.style, { width: `${rect.width}px`, left: `${rect.left}px`, top: `${rect.top}px` });
    document.body.append(ghost);
    node.classList.add('placeholder');
    drag = { card, from: col, ghost, dx: x - rect.left, dy: y - rect.top, over: null, x, y, raf: 0 };
    if (touch) navigator.vibrate?.(10);
    track(x, y);
  };
  const onMove = (e) => {
    if (!started) {
      const far = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (touch) {
        if (far > 8) cleanup(); // a scroll, not a press
      } else if (far > 5) begin(e.clientX, e.clientY);
      return;
    }
    e.preventDefault();
    track(e.clientX, e.clientY);
  };
  const onUp = (e) => {
    const wasDrag = started;
    const to = drag?.over;
    cleanup();
    if (!wasDrag) {
      if (e.type === 'pointerup' && !touch) open(card);
      return;
    }
    if (to != null && to !== col) move(card.id, to);
  };
  // While dragging on a touch screen the page mustn't scroll.
  const noScroll = (e) => started && e.cancelable && e.preventDefault();
  function cleanup() {
    clearTimeout(timer);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    window.removeEventListener('touchmove', noScroll);
    if (drag) {
      cancelAnimationFrame(drag.raf);
      drag.ghost.remove();
      node.classList.remove('placeholder');
      board.querySelectorAll('.drop').forEach((n) => n.classList.remove('drop'));
      drag = null;
    }
  }
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('touchmove', noScroll, { passive: false });
  if (touch) {
    timer = setTimeout(() => begin(start.x, start.y), 350);
    // A quick tap opens the note.
    node.addEventListener('click', () => !started && !drag && open(card), { once: true });
  }
}

function track(x, y) {
  drag.x = x;
  drag.y = y;
  drag.ghost.style.left = `${x - drag.dx}px`;
  drag.ghost.style.top = `${y - drag.dy}px`;
  const col = document.elementFromPoint(x, y)?.closest('.column');
  const over = col ? Number(col.dataset.col) : null;
  if (over !== drag.over) {
    board.querySelectorAll('.drop').forEach((n) => n.classList.remove('drop'));
    if (over != null && over !== drag.from) col.classList.add('drop');
    drag.over = over;
  }
  // Near the left or right edge, scroll the board (phones show one column at a time).
  cancelAnimationFrame(drag.raf);
  const edge = 40;
  const speed = x < edge ? -12 : x > innerWidth - edge ? 12 : 0;
  if (speed) {
    board.style.scrollSnapType = 'none';
    drag.raf = requestAnimationFrame(() => {
      board.scrollLeft += speed;
      if (drag) track(drag.x, drag.y);
    });
  } else board.style.scrollSnapType = '';
}

// ---- Start -----------------------------------------------------------------------------------------------------------

render();
connect()
  .then(load)
  .catch(() => say('Open this page from the Notes app.'));
addEventListener('focus', refresh);
document.addEventListener('visibilitychange', refresh);
