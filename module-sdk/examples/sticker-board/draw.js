// Drawing by hand: the pens, and the line under the finger. A line is drawn on a canvas over the board while it grows, which stays quick
// however long it gets; let go, it becomes a few smooth curves (strokes.js) in a thing on the board.
import MARKER from 'notes-kit/icons/BorderColorOutlined';
import PEN from 'notes-kit/icons/CreateOutlined';
import { button, el, t } from 'notes-kit';
import { penColour, PENS } from './colours.js';
import { clamp, turned } from './geometry.js';
import { strokesAt } from './kinds.js';
import { doodleOf, write } from './strokes.js';

const ERASER = 'm16.24 3.56 4.95 4.94c.78.79.78 2.05 0 2.84L12 20.53a4.01 4.01 0 0 1-5.66 0L2.81 17c-.78-.79-.78-2.05 0-2.84l10.6-10.6c.79-.78 2.05-.78 2.83 0M4.22 15.58l3.54 3.53c.78.79 2.04.79 2.83 0l3.53-3.53-4.95-4.95z';
const WIDTHS = { pen: [3, 6, 12], marker: [12, 20, 34] };
/** A drawing with more lines than this goes on as another one. */
const MOST = 250;
/** The eraser looks for lines this often on its way, in pixels. */
const RUB = 6;

/**
 * canvas: the board on the screen; board(): the open one. id(): a name for a new thing. onEnd(id): someone is done; id: what they drew, or null.
 */
export function createDrawing({ canvas, board, newId, ink, onEnd }) {
  const wet = el('canvas', { class: 'wet', 'aria-hidden': 'true' });
  const ctx = wet.getContext('2d');
  let on = false;
  let mine = null; // the id of the drawing that lines are added to
  let tool = 'pen';
  let colour = 'ink';
  let width = { pen: 1, marker: 1 };
  let points = [];
  let gone = null; // what the eraser took so far: id -> the drawing without it
  let rubbing = null; // where it is

  // ---- Its bar ----

  const pick = (name, path, label) => button(label, { icon: path, round: true, 'data-tool': name, onclick: () => set({ tool: name }) });
  const tools = [pick('pen', PEN, t('Pen')), pick('marker', MARKER, t('Marker')), pick('eraser', ERASER, t('Eraser'))];
  const colours = PENS.map((p) => el('button', { type: 'button', class: 'dot', 'aria-label': t(p.name), title: t(p.name), 'data-colour': p.id, style: { '--dot': p.colour === 'ink' ? 'var(--ink)' : p.colour }, onclick: () => set({ colour: p.id }) }));
  const names = [t('Thin'), t('Medium'), t('Thick')];
  const widths = names.map((label, i) => el('button', { type: 'button', class: 'button round width', 'aria-label': label, title: label, onclick: () => set({ width: i }) }, el('span', { style: { '--thick': `${[4, 8, 14][i]}px` } })));
  const node = el('div', { class: 'float pens', role: 'group', 'aria-label': t('Drawing'), hidden: true }, el('div', { class: 'row colours' }, colours), el('div', { class: 'row' }, tools, el('span', { class: 'line' }), widths, button(t('Done'), { class: 'primary', onclick: () => drawing.stop() })));

  function set(next) {
    if (next.tool) tool = next.tool;
    if (next.colour) {
      colour = next.colour;
      if (tool === 'eraser') tool = 'pen';
    }
    if (next.width != null && tool !== 'eraser') width = { ...width, [tool]: next.width };
    for (const b of tools) b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
    for (const b of colours) b.setAttribute('aria-pressed', String(b.dataset.colour === colour && tool !== 'eraser'));
    widths.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(tool !== 'eraser' && i === width[tool]));
      b.disabled = tool === 'eraser';
    });
    canvas.node.dataset.tool = on ? tool : '';
  }

  // ---- The line under the finger ----

  const zoom = () => canvas.view.zoom;
  /** Drawn from near, a line is thin on the board: it looks the same under the finger however close the board is. */
  const wide = () => WIDTHS[tool][width[tool]] / Math.max(0.25, zoom());

  function clear() {
    const { width: w, height: h } = canvas.screen;
    const sharp = Math.min(3, devicePixelRatio || 1);
    if (wet.width !== Math.round(w * sharp) || wet.height !== Math.round(h * sharp)) Object.assign(wet, { width: Math.round(w * sharp), height: Math.round(h * sharp) });
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
    ctx.clearRect(0, 0, w, h);
  }
  function begin(p) {
    if (tool === 'eraser') {
      gone = new Map();
      rubbing = p;
      return rub(p);
    }
    points = [p];
    clear();
    // (See-through as one: a marker that goes over its own line doesn't get darker there.)
    wet.style.opacity = tool === 'marker' ? 0.5 : 1;
    const c = penColour(colour);
    ctx.strokeStyle = ctx.fillStyle = c === 'ink' ? ink() : c;
    ctx.lineWidth = wide() * zoom();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(p.x, p.y, ctx.lineWidth / 2, 0, 7);
    ctx.fill();
  }
  function go(more) {
    if (tool === 'eraser') return more.forEach(rubTo);
    for (const p of more) {
      const a = points.at(-1);
      if (Math.hypot(p.x - a.x, p.y - a.y) < 1.2) continue;
      // From the middle of the last step to the middle of this one, around the point between them.
      const b = points.at(-2) || a;
      ctx.beginPath();
      ctx.moveTo((b.x + a.x) / 2, (b.y + a.y) / 2);
      ctx.quadraticCurveTo(a.x, a.y, (a.x + p.x) / 2, (a.y + p.y) / 2);
      ctx.stroke();
      points.push(p);
    }
  }
  function end() {
    if (tool === 'eraser') return rubbed();
    if (!points.length) return;
    const was = mine && board().get(mine);
    const more = was && was.strokes.length < MOST;
    if (!more) mine = newId();
    // The line is told in the drawing's own steps, however that was turned or made bigger. (Those of a new one are smaller when it is drawn
    // from near, so that it keeps what a hand can do there.)
    const item = more ? was : { kind: 'doodle', x: 0, y: 0, turn: 0, size: Math.round(clamp(1 / zoom(), 0.5, 2) * 1000) / 1000, z: board().top + 1, strokes: [] };
    const line = write(points.map((p) => canvas.within(item, p)), 0.7 / zoom() / item.size);
    points = [];
    const next = withLines(item, [...item.strokes, [tool, colour, Math.round((wide() / item.size) * 100) / 100, line]]);
    if (next) board().change({ [mine]: next }, { quick: true });
    clear();
  }

  // ---- The eraser takes whole lines, of any drawing ----

  /** A quick hand is far away from one event to the next. */
  function rubTo(p) {
    const from = rubbing;
    const steps = Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / RUB);
    for (let i = 1; i <= steps; i++) rub({ x: from.x + ((p.x - from.x) * i) / steps, y: from.y + ((p.y - from.y) * i) / steps });
    rubbing = p;
  }
  function rub(p) {
    for (const [id, was] of board().items.toReversed()) {
      if (was.kind !== 'doodle') continue;
      const item = gone.has(id) ? gone.get(id) : was;
      if (!item) continue;
      const near = 9 / zoom() / item.size;
      const at = canvas.within(item, p);
      if (Math.abs(at.x) > item.w / 2 + near || Math.abs(at.y) > item.h / 2 + near) continue;
      const hit = strokesAt(item, at, near);
      if (!hit.length) continue;
      const next = without(item, hit);
      gone.set(id, next);
      canvas.preview(id, next);
    }
  }
  function rubbed() {
    const all = Object.fromEntries(gone);
    gone = null;
    if (Object.keys(all).length) board().change(all, { quick: true });
  }

  const drawing = {
    node,
    wet,
    get on() {
      return on;
    },
    /** Start to draw, or go on with this drawing. */
    start(id = null) {
      mine = id && board().get(id) ? id : null;
      on = true;
      node.hidden = false;
      set(tool === 'eraser' ? { tool: 'pen' } : {});
      clear();
    },
    stop() {
      if (!on) return;
      drawing.pen.cancel(); // (a line that wasn't finished, and what the eraser only began to take)
      on = false;
      node.hidden = true;
      canvas.node.dataset.tool = '';
      const id = mine && board().get(mine) ? mine : null;
      mine = null;
      onEnd(id);
    },
    focus: () => tools.find((b) => b.dataset.tool === tool).focus({ preventScroll: true }),
    pen: {
      begin,
      go,
      end,
      cancel() {
        points = [];
        if (gone) for (const id of gone.keys()) canvas.preview(id, board().get(id));
        gone = null;
        clear();
      },
    },
  };
  return drawing;
}

/** A drawing with these lines, told in its own steps, all of them staying where they are on the board; null without any. */
export function withLines(item, strokes) {
  const next = doodleOf(strokes);
  if (!next) return null;
  const middle = turned({ x: next.x * item.size * (item.flip ? -1 : 1), y: next.y * item.size }, item.turn);
  return { ...item, ...next, x: item.x + middle.x, y: item.y + middle.y };
}
/** A drawing without some of its lines. */
export const without = (item, gone) => withLines(item, item.strokes.filter((_, i) => !gone.includes(i)));
