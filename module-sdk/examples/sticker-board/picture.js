// The board as one picture: the same parts as on the screen (parts.js), painted on a canvas.
import { around, boundsOf } from './geometry.js';
import { kindOf } from './kinds.js';
import { doubled } from './papers.js';
import { paint } from './parts.js';

const MARGIN = 48;
/** Not more than this: phones run out of memory for one canvas (an iPhone at 16.7 million points). */
const LONGEST = 4096;
const POINTS = 12e6;

const load = (src, ours) =>
  new Promise((done) => {
    const picture = new Image();
    if (!ours) picture.crossOrigin = 'anonymous';
    picture.onload = () => done(picture);
    picture.onerror = () => done(null);
    picture.src = src;
  });

/** items: [[id, item]] from the lowest up; paper: as paperOf() gives it. -> { blob, missing }: missing: how many photos couldn't be read. */
export async function pictureOf(items, paper) {
  const things = items.filter(([, item]) => kindOf(item)).map(([, item]) => ({ item, box: kindOf(item).box(item), parts: kindOf(item).parts(item) }));
  const edges = around(things.map(({ item, box }) => boundsOf(item, box)));
  const [left, top] = [edges.left - MARGIN, edges.top - MARGIN];
  const [w, h] = [edges.right + MARGIN - left, edges.bottom + MARGIN - top];
  const by = Math.min(2, LONGEST / Math.max(w, h), Math.sqrt(POINTS / (w * h)));

  const sources = new Map(things.flatMap(({ parts }) => parts.filter((p) => p.src).map((p) => [p.src, !p.photo || p.src.startsWith('blob:')])));
  const pictures = new Map(await Promise.all([...sources].map(async ([src, ours]) => [src, await load(src, ours)])));
  const missing = [...pictures.values()].filter((p) => !p).length;
  const tile = paper.tile && (await load(paper.tile, true));

  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(w * by), height: Math.round(h * by) });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = paper.colour;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (tile) {
    // (On whole points, so that the tiles join without a seam.)
    const side = Math.max(1, Math.round(paper.size * doubled(by) * by));
    const one = Object.assign(document.createElement('canvas'), { width: side, height: side });
    one.getContext('2d').drawImage(tile, 0, 0, side, side);
    ctx.fillStyle = ctx.createPattern(one, 'repeat');
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  for (const { item, box, parts } of things) {
    ctx.setTransform(by, 0, 0, by, (item.x - left) * by, (item.y - top) * by);
    ctx.rotate((item.turn * Math.PI) / 180);
    ctx.scale(item.size * (item.flip ? -1 : 1), item.size);
    ctx.translate(-box.w / 2, -box.h / 2);
    paint(ctx, parts, { ink: paper.ink, pictures });
  }
  // (A PNG with photos in it is ten times as big, and looks no better.)
  const type = things.some(({ item }) => item.kind === 'photo') ? 'image/jpeg' : 'image/png';
  const blob = await new Promise((done) => canvas.toBlob(done, type, 0.92));
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error('No room to draw it');
  return { blob, missing };
}
