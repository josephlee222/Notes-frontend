// Kanban: a sample Notes module. Cards are notes; a note's column is its label (Board/To do, Board/Doing,
// Board/Done). Drag a card to its place (long-press first on touch screens), or focus it and use the arrow
// keys; Enter opens the note in the app. The order of the cards is the module's own data (storage), and the
// board follows changes made elsewhere while it is open (notes.onChange).
import { COLUMNS, el, tagsIn } from './board.js';
import { connect, notes, storage, ui } from './notes-sdk.js';

const board = document.getElementById('board');
const status = document.getElementById('status');
const reduced = () => getComputedStyle(document.documentElement).getPropertyValue('--notes-medium').trim() === '0ms';

let cards = COLUMNS.map(() => []); // per column: { id, title, excerpt, tags, updated_at, locked, permission, saving }
let loaded = false;
let busy = 0; // moves and adds in flight: a refresh waits for them
let adding = null; // column index with the new-card box open
let box = null; // that box
let drag = null;
let landed = null; // { id, rect } of the card just let go: it slides from there to its place
let changes = 0; // bumped by every local change, so a refresh that started before it is thrown away
let stale = false; // something changed while a refresh had to wait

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
    const [order, ...lists] = await Promise.all([storage.get('order', []), ...COLUMNS.map((c) => notes.list({ label: c.label, limit: 50 }))]);
    // Something started or changed here while this was loading: what came back is already out of date.
    if (at !== changes || busy || drag || box) {
      refresh();
      return;
    }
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
    // The order cards were left in; ones it doesn't know yet (labelled elsewhere) go on top.
    const rank = new Map(order.flat().map((id, i) => [id, i]));
    next.forEach((list) => list.sort((a, b) => (rank.get(a.id) ?? -1) - (rank.get(b.id) ?? -1)));
    const same = loaded && JSON.stringify(next) === JSON.stringify(cards);
    cards = next;
    loaded = true;
    say('');
    if (!same) render();
  } catch (e) {
    if (!loaded) board.setAttribute('aria-busy', 'false');
    say(e.code === 'consent_needed' ? 'Allow Kanban to use your notes to see the board.' : "Couldn't load the board.", {
      label: 'Try again',
      onClick: load,
    });
  }
}

/** Load again, or once what is going on now (a drag, a card being typed) is over. */
function refresh() {
  if (!loaded) return;
  stale = busy > 0 || !!drag || adding != null || document.visibilityState !== 'visible';
  if (!stale) load();
}
const settled = () => stale && refresh();
// Changes elsewhere can come every second while someone types, so the board follows at most every 3 seconds.
let last = 0;
let soon = 0;
const follow = () => {
  soon ||= setTimeout(() => {
    soon = 0;
    last = Date.now();
    refresh();
  }, Math.max(0, last + 3000 - Date.now()));
};

async function saveOrder() {
  busy++; // or a refresh could still get the order from before
  try {
    await storage.set('order', cards.map((l) => l.map((c) => c.id).filter((id) => !id.startsWith('new-'))));
  } catch (e) {
    ui.toast(e.code === 'rate_limited' ? e.message : "Couldn't keep the order of the cards.");
  } finally {
    busy--;
    settled();
  }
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
  e.setAttribute('aria-label', `${title}, in ${COLUMNS[col].name}. Enter opens it${canMove(c) ? ', arrow keys move it' : ''}.`);
  e.addEventListener('pointerdown', (ev) => startPress(ev, c, col, e));
  e.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      open(c);
    } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      ev.preventDefault();
      const to = col + (ev.key === 'ArrowLeft' ? -1 : 1);
      if (to >= 0 && to < COLUMNS.length) move(c.id, to, 0, { focus: true });
    } else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
      ev.preventDefault();
      const to = cards[col].indexOf(c) + (ev.key === 'ArrowUp' ? -1 : 1);
      if (to >= 0 && to < cards[col].length) move(c.id, col, to, { focus: true });
    }
  });
  return e;
}

function render({ focus } = {}) {
  // Not under a card being dragged or typed: letting go, or finishing the text, draws the board. Until then only cards
  // that got saved stop looking faint.
  if (drag || box) {
    board.querySelectorAll('.saving').forEach((n) => {
      const [i, j] = find(n.dataset.id);
      n.classList.toggle('saving', !!cards[i]?.[j].saving);
    });
    return;
  }
  // Keep keyboard focus on the same card when the board is drawn again.
  focus = focus || document.activeElement?.closest?.('.card')?.dataset.id;
  const before = new Map([...board.querySelectorAll('.card')].map((n) => [n.dataset.id, n.getBoundingClientRect()]));
  if (landed) before.set(landed.id, landed.rect);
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
      if (loaded) col.append(adding === i ? (box = newCardBox(i)) : addButton(i));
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
      if (n.dataset.id === landed?.id) n.style.zIndex = 1;
      n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
        duration: 300,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
      });
    }
  } else board.querySelectorAll('.card').forEach((n) => before.has(n.dataset.id) && (n.style.animation = 'none'));
  landed = null;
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
  const root = el('div', 'new');
  const text = el('textarea');
  text.placeholder = 'Title, then details on the next lines';
  text.setAttribute('aria-label', `New card in ${COLUMNS[i].name}`);
  const done = (save) => {
    const value = text.value.trim();
    adding = box = null;
    if (save && value) add(i, value);
    else {
      render();
      settled();
    }
  };
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      done(true);
    } else if (e.key === 'Escape') done(false);
  });
  text.addEventListener('blur', () => adding === i && done(true));
  root.append(text, el('p', 'hint', 'Enter to add · Shift+Enter for a new line · Esc to cancel'));
  requestAnimationFrame(() => text.focus());
  return root;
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
    saveOrder();
  } catch (e) {
    cards[i] = cards[i].filter((c) => c !== temp);
    ui.toast(e.code === 'rate_limited' ? e.message : "Couldn't add the card. Try again.");
  } finally {
    busy--;
    render();
    settled();
  }
}

/** Move a card to place `at` in column `to` (counted without the card itself). Says whether there was anything to do;
 *  the server hears about it afterwards. */
function move(id, to, at, { focus } = {}) {
  const [from, j] = find(id);
  if (from < 0 || (from === to && j === at)) return false;
  const card = cards[from][j];
  if (!canMove(card)) {
    ui.toast(card.locked ? 'Locked notes stay where they are' : 'You can only view this note');
    return false;
  }
  const tags = tagsIn(card.tags, to);
  const place = (i, k, c) => {
    cards = cards.map((l) => l.filter((x) => x.id !== id));
    cards[i].splice(k, 0, c);
    changes++;
    render({ focus: focus && id });
  };
  place(to, at, from === to ? card : { ...card, tags, saving: true });
  if (from === to) saveOrder();
  else relabel(card, tags, () => place(from, j, card), focus);
  return true;
}

/** Save a moved card's label; putBack undoes the move when that fails. */
async function relabel(card, tags, putBack, focus) {
  const { id } = card;
  busy++;
  try {
    const n = await notes.update(id, { tags }, { updatedAt: card.updated_at });
    const [k, m] = find(id);
    if (k >= 0) cards[k][m] = { ...card, tags: n.tags, updated_at: n.updated_at }; // as a refresh would have it
    busy--;
    render({ focus: focus && id });
    saveOrder();
    settled();
  } catch (e) {
    busy--;
    if (e.code === 'conflict') {
      ui.toast('That card changed somewhere else. The board is up to date now.');
      await load();
      return;
    }
    putBack();
    ui.toast(e.code === 'rate_limited' ? e.message : "Couldn't move the card. Try again.");
    settled();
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
    // (The cards' own fade-in would win over the transforms that make room.)
    board.querySelectorAll('.card').forEach((n) => (n.style.animation = 'none'));
    board.classList.add('dragging');
    drag = { node, ghost, height: rect.height, dx: x - rect.left, dy: y - rect.top, to: null, at: 0, x, y, raf: 0 };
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
    const d = drag;
    cleanup();
    if (!d) {
      if (e.type === 'pointerup' && !touch) open(card);
      return;
    }
    landed = { id: card.id, rect: { left: d.x - d.dx, top: d.y - d.dy } };
    // Drawing the board again also puts away the room the other cards made.
    if (e.type !== 'pointerup' || d.to == null || !move(card.id, d.to, d.at)) render();
    settled();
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
      board.classList.remove('dragging');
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

const GAP = 8; // between cards, as in style.css

/** Where the dragged card, with its middle at height `y`, belongs in a column: before the first card whose own middle
 *  is lower. Worked out from the layout without the dragged card, not from where cards are drawn just now. */
function placeAt(list, y) {
  const middle = y - list.getBoundingClientRect().top + list.scrollTop + list.offsetTop;
  let above = 0; // what the dragged card takes up above
  let k = 0;
  for (const n of list.querySelectorAll('.card')) {
    if (n === drag.node) above = drag.height + GAP;
    else if (middle < n.offsetTop - above + n.offsetHeight / 2) return k;
    else k++;
  }
  return k;
}

/** Slide the other cards apart where the dragged one would land, and together where it came from. */
function makeRoom() {
  const room = drag.height + GAP;
  board.querySelectorAll('.cards').forEach((list, i) => {
    let shift = 0;
    let k = 0;
    for (const n of list.querySelectorAll('.card')) {
      if (n === drag.node) {
        shift = -room;
        continue;
      }
      const dy = shift + (i === drag.to && k >= drag.at ? room : 0);
      n.style.transform = dy ? `translateY(${dy}px)` : '';
      k++;
    }
  });
}

function track(x, y) {
  drag.x = x;
  drag.y = y;
  drag.ghost.style.left = `${x - drag.dx}px`;
  drag.ghost.style.top = `${y - drag.dy}px`;
  const col = document.elementFromPoint(x, y)?.closest('.column');
  const list = col?.querySelector('.cards');
  const to = col ? Number(col.dataset.col) : null;
  const at = list ? placeAt(list, y - drag.dy + drag.height / 2) : 0;
  if (to !== drag.to || at !== drag.at) {
    if (to !== drag.to) {
      board.querySelectorAll('.drop').forEach((n) => n.classList.remove('drop'));
      col?.classList.add('drop');
    }
    Object.assign(drag, { to, at });
    makeRoom();
  }
  // Near an edge, scroll: the board sideways (phones show one column at a time), a long column up and down.
  cancelAnimationFrame(drag.raf);
  const edge = 40;
  const speed = (pos, start, end) => (pos < start + edge ? -12 : pos > end - edge ? 12 : 0);
  const sideways = speed(x, 0, innerWidth);
  const area = list?.getBoundingClientRect();
  const down = area && list.scrollHeight > list.clientHeight ? speed(y, area.top, area.bottom) : 0;
  if (sideways || down) {
    board.style.scrollSnapType = 'none';
    drag.raf = requestAnimationFrame(() => {
      board.scrollLeft += sideways;
      if (down) list.scrollTop += down;
      if (drag) track(drag.x, drag.y);
    });
  } else board.style.scrollSnapType = '';
}

// ---- Start -----------------------------------------------------------------------------------------------------------

render();
connect()
  .then(() => {
    // Nothing to do for a change the board already shows: its own.
    notes.onChange((list) => {
      const known = new Map(cards.flat().map((c) => [c.id, c.updated_at]));
      if (list.some((n) => known.get(n.id) !== n.updated_at)) follow();
    });
    return load();
  })
  .catch(() => say('Open this page from the Notes app.'));
addEventListener('focus', refresh);
document.addEventListener('visibilitychange', refresh);
