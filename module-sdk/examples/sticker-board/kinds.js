// The kinds of things that can be on a board. Everything else on the page works with any of them; a new kind is one more entry in
// KINDS. A thing is kept as
//
//   { kind, x, y, turn, size, z, flip?, ... }      its middle on the board, turned by so many degrees, `size` times as big as it is by
//                                                  nature; z: what is higher lies on top; the rest belongs to the kind
//
// and its kind says of it:
//   box(item)        how big it is by nature: { w, h }
//   parts(item)      what it looks like (parts.js)
//   name(item)       for people who can't see it
//   hit(item, p, near)  whether a finger at p, from its middle and in its own steps, touches it; near: how far off is close enough
//   air              how much of its box, on each side, is there for the edge and the shadow only
//   flips            whether it can be mirrored
//   tools(item)      buttons of its own while it is selected: [{ id, icon, label, change?(item) -> item, act? }]. act: what page.js does
import EDGE from 'notes-kit/icons/BorderOuterRounded';
import DRAW from 'notes-kit/icons/BrushOutlined';
import EDIT from 'notes-kit/icons/EditOutlined';
import FRAME from 'notes-kit/icons/FilterFramesOutlined';
import { named, t } from 'notes-kit';
import { penColour, sheetOf } from './colours.js';
import { EMOJI_BOX } from './emoji.js';
import { stickerOf } from './packs/index.js';
import { boxPath, shadowOf } from './parts.js';
import { along, distance, pathOf } from './strokes.js';
import { urlOf } from './art.js';
import { linesOf, WRITING, widthOf } from './writing.js';

const inBox = ({ w, h }, p, near) => Math.abs(p.x) <= w / 2 + near && Math.abs(p.y) <= h / 2 + near;
const inRound = ({ w, h }, p, near) => (p.x / (w / 2 + near)) ** 2 + (p.y / (h / 2 + near)) ** 2 <= 1;

// ---- Stickers ------------------------------------------------------------------------------------------------------------

// (One that this version doesn't know: another device has a newer one.)
const UNKNOWN = { w: 120, h: 120 };
const sticker = {
  box: (item) => {
    const it = stickerOf(item.name) || UNKNOWN;
    return { w: it.w || 120, h: it.h || 120 };
  },
  parts(item) {
    const it = stickerOf(item.name);
    const { w, h } = this.box(item);
    if (it) return [{ src: urlOf(it), x: 0, y: 0, w, h }];
    return [{ d: boxPath(14, 14, w - 28, h - 28, 46), fill: '#fff' }, { text: '?', x: w / 2, y: h / 2 + 15, size: 44, fill: '#98a1ae' }];
  },
  name: (item) => named(stickerOf(item.name)?.name || { en: t('Sticker') }),
  hit(item, p, near) {
    const { w, h } = this.box(item);
    // (The drawing has room around it; long ones, like tape, fill their box better than round ones.)
    const box = { w: w - 20, h: h - 20 };
    return w > h * 1.4 || h > w * 1.4 ? inBox(box, p, near) : inRound({ w: box.w * 1.08, h: box.h * 1.08 }, p, near) && inBox(box, p, near);
  },
  air: 8,
  flips: true,
  tools: () => [],
};

const emoji = {
  box: () => EMOJI_BOX,
  parts: (item) => [{ emoji: String(item.name), x: 0, y: 0, ...EMOJI_BOX }],
  name: (item) => String(item.name),
  hit: (item, p, near) => inRound({ w: 84, h: 84 }, p, near),
  air: 6,
  flips: true,
  tools: () => [],
};

// ---- Drawings ------------------------------------------------------------------------------------------------------------

// What was worked out for a drawing is kept as long as the drawing is.
const lines = new WeakMap();
const linesOfDoodle = (item) => {
  if (!lines.has(item.strokes)) lines.set(item.strokes, item.strokes.map(([, , width, line]) => ({ width, points: along(line) })));
  return lines.get(item.strokes);
};
/** Which of its lines are at p, from its middle and in its own steps. */
export const strokesAt = (item, p, near) => linesOfDoodle(item).flatMap(({ width, points }, i) => (distance(points, p) <= width / 2 + near ? [i] : []));

const doodle = {
  box: ({ w, h }) => ({ w: w + 14, h: h + 14 }), // (with room for a white edge)
  parts(item) {
    const { w, h } = this.box(item);
    const all = item.strokes.map(([pen, colour, width, line]) => ({ d: moveTo(pathOf(line), w / 2, h / 2), stroke: penColour(colour), width, opacity: pen === 'marker' ? 0.5 : 1 }));
    if (!item.edge) return all;
    const under = all.map((part) => ({ ...part, opacity: 1, stroke: '#fff', width: part.width + 11 }));
    return [...under.map((part) => ({ ...part, stroke: '#1b1410', opacity: 0.09, down: 2, width: part.width + 2 })), ...under, ...all];
  },
  name: () => t('Drawing'),
  hit: (item, p, near) => strokesAt(item, p, item.edge ? Math.max(near, 5.5) : near).length > 0,
  air: 7,
  flips: true,
  tools: (item) => [
    { id: 'edit', icon: DRAW, label: t('Edit drawing'), act: 'draw' },
    { id: 'edge', icon: EDGE, label: t('White border'), on: !!item.edge, change: ({ edge, ...rest }) => (edge ? rest : { ...rest, edge: true }) },
  ],
};
/** A path drawn further to the right and down. (pathOf() writes "Mx y" and "Cx y x y x y" with one space between.) */
function moveTo(d, dx, dy) {
  return d.replace(/([MC])([^MCl]+)/g, (_, letter, numbers) => letter + numbers.trim().split(' ').map((n, i) => +(Number(n) + (i % 2 ? dy : dx)).toFixed(2)).join(' '));
}

// ---- Photos --------------------------------------------------------------------------------------------------------------

/** How a photo is framed: how far it is from the edge of its paper (top, sides, bottom), and what the button is called. */
export const FRAMES = [
  { id: 'print', name: 'White border', around: [9, 9, 9] },
  { id: 'instant', name: 'Instant photo', around: [11, 11, 40] },
  { id: 'round', name: 'Round', around: [7, 7, 7] },
  { id: 'bare', name: 'No frame', around: [0, 0, 0] },
];
const frameOf = (item) => FRAMES.find((f) => f.id === item.frame) || FRAMES[0];
/** Of the picture itself: the longest side is this long on the board. */
export const PHOTO = 240;

const photo = {
  box(item) {
    const [top, side, bottom] = frameOf(item).around;
    if (item.frame === 'round') {
      const across = Math.min(item.w, item.h) + side * 2;
      return { w: across, h: across };
    }
    return { w: item.w + side * 2, h: item.h + top + bottom };
  },
  parts(item) {
    const box = this.box(item);
    const [top, side, bottom] = frameOf(item).around;
    const round = item.frame === 'round';
    const inner = { x: side, y: top, w: box.w - side * 2, h: box.h - top - bottom };
    const src = item.url.startsWith('blob:') ? item.url : `${item.url}${item.url.includes('?') ? '&' : '?'}w=960`;
    // (Cut-out pictures lie on the board as they are.)
    if (item.frame === 'bare') return [...(item.cut ? [] : shadowOf(boxPath(0, 0, box.w, box.h, 12))), { src, photo: true, ...inner, round: item.cut ? 0 : 12 }];
    const sheet = boxPath(0, 0, box.w, box.h, round ? box.w / 2 : 5);
    return [...shadowOf(sheet), { d: sheet, fill: '#fff' }, ...(item.cut ? [] : [{ d: boxPath(inner.x, inner.y, inner.w, inner.h, round ? inner.w / 2 : 2), fill: '#ece8e1' }]), { src, photo: true, ...inner, round: round ? inner.w / 2 : 2 }];
  },
  name: () => t('Photo'),
  hit(item, p, near) {
    return (item.frame === 'round' ? inRound : inBox)(this.box(item), p, near);
  },
  flips: true,
  tools: (item) => {
    const next = FRAMES[(FRAMES.indexOf(frameOf(item)) + 1) % FRAMES.length];
    return [{ id: 'frame', icon: FRAME, label: t('Frame: {name}', { name: t(frameOf(item).name) }), change: (it) => ({ ...it, frame: next.id }) }];
  },
};

// ---- Words ---------------------------------------------------------------------------------------------------------------

/** What words are written on. around: how far they are from its edge, sideways and up and down. */
export const STYLES = [
  { id: 'note', name: 'Sticky note', around: [20, 22], least: [132, 118] },
  { id: 'label', name: 'Label', around: [18, 11], least: [44, 0] },
  { id: 'bubble', name: 'Speech bubble', around: [22, 16], least: [70, 0] },
  { id: 'letters', name: 'Text only', around: [12, 6], least: [30, 0] },
];
const styleOf = (item) => STYLES.find((s) => s.id === item.style) || STYLES[0];
const TAIL = 16;

const layouts = new WeakMap();
/** { w, h, lines: [{ text, x, y }] } */
function layoutOf(item) {
  const key = `${WRITING.known}/${item.text}/${item.style}`;
  if (layouts.get(item)?.key === key) return layouts.get(item);
  const { around, least: usual } = styleOf(item);
  const least = item.snug ? [62, 50] : usual; // (snug: a sample in the form for writing)
  const rows = linesOf(String(item.text), WRITING.widest, widthOf);
  const w = Math.ceil(Math.max(least[0], Math.max(...rows.map(widthOf)) + around[0] * 2));
  const h = Math.ceil(Math.max(least[1], rows.length * WRITING.line + around[1] * 2));
  const top = (h - rows.length * WRITING.line) / 2 + 22;
  const out = { key, w, h: h + (item.style === 'bubble' ? TAIL : 0), sheet: h, lines: rows.map((text, i) => ({ text, x: w / 2, y: top + i * WRITING.line })) };
  layouts.set(item, out);
  return out;
}

const words = {
  box: (item) => {
    const { w, h } = layoutOf(item);
    return { w, h };
  },
  parts(item) {
    const { w, sheet: h, lines: rows } = layoutOf(item);
    const { soft, strong, on } = sheetOf(item.colour);
    const write = (fill, edge) => rows.filter((r) => r.text).map((r) => ({ ...r, size: WRITING.size, fill, edge }));
    const onSoft = item.colour === 'dark' ? '#ffffff' : '#3a2a22';
    if (item.style === 'label') {
      const round = rows.length > 1 ? 16 : h / 2;
      return [...shadowOf(boxPath(0, 0, w, h, round)), { d: boxPath(0, 0, w, h, round), fill: '#fff' }, { d: boxPath(4, 4, w - 8, h - 8, round - 4), fill: strong }, ...write(on)];
    }
    if (item.style === 'bubble') {
      const box = (by) => boxPath(by, by, w - 2 * by, h - 2 * by, Math.min(26, h / 2) - by);
      const tail = `M26 ${h - 8}q2 ${TAIL} -8 ${TAIL + 6}q20 -2 30 -${TAIL + 4}z`;
      const whole = [
        { d: box(0), fill: '#fff' },
        { d: tail, fill: '#fff', stroke: '#fff', width: 4 },
        { d: box(4), fill: soft },
        { d: `M30 ${h - 8}q1 ${TAIL - 5} -6 ${TAIL - 1}q14 -2 21 -${TAIL - 1}z`, fill: soft },
      ];
      return [...shadowOf(box(0)), ...shadowOf(tail), ...whole, ...write(onSoft)];
    }
    if (item.style === 'letters') return write(item.colour === 'white' ? '#98a1ae' : strong, true);
    // A sheet with the lower right corner coming off.
    const curl = 20;
    const sheet = `M0 0h${w}v${h - curl}q-${curl * 0.55} ${curl * 0.65} -${curl} ${curl}H0z`;
    return [...shadowOf(sheet), { d: sheet, fill: soft }, { d: `M0 0h${w}v14H0z`, fill: '#1b1410', opacity: 0.045 }, { d: `M${w} ${h - curl}q-${curl * 0.55} ${curl * 0.65} -${curl} ${curl}q${curl * 0.5} -${curl * 0.6} ${curl * 0.22} -${curl * 0.9}q${curl * 0.4} ${curl * 0.1} ${curl * 0.78} -${curl * 0.1}z`, fill: '#1b1410', opacity: 0.13 }, ...write(onSoft)];
  },
  name: (item) => String(item.text),
  hit(item, p, near) {
    return inBox(this.box(item), p, near);
  },
  flips: false,
  tools: () => [{ id: 'edit', icon: EDIT, label: t('Edit text'), act: 'write' }],
};

export const KINDS = { sticker, emoji, doodle, photo, words };

const isText = (v) => typeof v === 'string' && v !== '';
const WHOLE = {
  sticker: (item) => isText(item.name),
  emoji: (item) => isText(item.name),
  doodle: (item) => item.w > 0 && item.h > 0 && Array.isArray(item.strokes) && item.strokes.every(Array.isArray),
  photo: (item) => item.w > 0 && item.h > 0 && isText(item.url),
  words: (item) => isText(item.text),
};
/** The kind of a thing; null for one that can't be shown, because a newer version put it there: it is left alone. */
export function kindOf(item) {
  const known = item && Object.hasOwn(KINDS, item.kind) && [item.x, item.y, item.turn, item.size].every(Number.isFinite) && WHOLE[item.kind](item);
  return known ? KINDS[item.kind] : null;
}
