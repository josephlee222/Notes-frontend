// Pictures for a project: they are kept with it, so they have to be small.
import { bare } from '../model/bare.js';
import { PICTURES_MOST } from '../state/store.js';

const SIDE = 1000; // px at most
const WANTED = 60 * 1024; // bytes that one picture should have at most, if it still looks good
const KEPT = ['image/webp', 'image/jpeg', 'image/png', 'image/gif', 'image/svg+xml'];
const ENDS = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/svg+xml': 'svg' };

/** How much all pictures of a project take. */
export const sizeOfPictures = (project) => Object.values(project.pictures).reduce((n, url) => n + url.length, 0);
export const roomForPictures = (project) => Math.max(PICTURES_MOST - sizeOfPictures(project), 0);
/** The name of a picture: 'My cat (2).PNG' as a webp is 'my-cat-2.webp', and another one if that is taken. (Plain letters only: it is a part of an address.) */
export function pictureName(file, type, taken = []) {
  const base = String(file || '').replace(/\.[^.]*$/, '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '') || 'picture';
  for (let n = 1; ; n++) {
    const name = `${base}${n > 1 ? `-${n}` : ''}.${ENDS[type] || 'webp'}`;
    if (!taken.includes(name)) return name;
  }
}

const readAs = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
async function load(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw Object.assign(new Error('Not a picture'), { code: 'not_a_picture' });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}
const write = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));
function draw(image, side) {
  const [w, h] = [image.naturalWidth || 300, image.naturalHeight || 300];
  const by = Math.min(1, side / Math.max(w, h));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(Math.round(w * by), 1), height: Math.max(Math.round(h * by), 1) });
  const pen = canvas.getContext('2d');
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}
const seeThrough = (canvas) => {
  const small = draw(Object.assign(canvas, { naturalWidth: canvas.width, naturalHeight: canvas.height }), 64);
  const { data } = small.getContext('2d').getImageData(0, 0, small.width, small.height);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
};

/** A file as { url, type }: a data: address that fits into `room` bytes. Rejects with code 'not_a_picture' or 'too_big'. */
export async function shrink(file, room = PICTURES_MOST) {
  const image = await load(file);
  const fits = (blob) => blob && blob.size * 1.37 + 60 <= room; // (as base64)
  // (A small one stays as one sees it: nothing is lost, and what moves goes on moving.)
  if (KEPT.includes(file.type) && file.size <= WANTED && fits(file) && Math.max(image.naturalWidth, image.naturalHeight) <= SIDE) {
    const own = bare(new Uint8Array(await file.arrayBuffer()));
    return { url: await readAs(new Blob([own], { type: file.type })), type: file.type };
  }
  let best = null;
  for (const side of [SIDE, 720, 480, 320, 160]) {
    const canvas = draw(image, side);
    const clear = seeThrough(canvas);
    for (const quality of [0.82, 0.65, 0.5]) {
      let blob = await write(canvas, 'image/webp', quality);
      // (Some browsers can't write WebP and give a PNG.)
      if (blob?.type !== 'image/webp' && !clear) blob = await write(canvas, 'image/jpeg', quality);
      if (blob && (!best || blob.size < best.size)) best = blob;
      if (fits(blob) && blob.size <= WANTED) return { url: await readAs(blob), type: blob.type };
      if (blob?.type === 'image/png') break;
    }
    if (side <= 480 && fits(best)) return { url: await readAs(best), type: best.type };
  }
  if (fits(best)) return { url: await readAs(best), type: best.type };
  throw Object.assign(new Error('Too big'), { code: 'too_big' });
}
