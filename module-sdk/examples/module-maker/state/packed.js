// A project as it is kept, and as it is shared: packed tightly, { z } (base64 of deflated JSON), or { json } where a browser can't pack.
import { deflate } from '../../../zip.mjs';

const MOST = 8 * 1024 * 1024; // letters that may come out of a packed one: nothing but spaces packs into a thousandth, and may come from anyone

const text = new TextEncoder();
/** (In pieces: a long list of arguments is too much for some browsers.) */
export function base64(bytes) {
  let all = '';
  for (let i = 0; i < bytes.length; i += 8192) all += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(all);
}
const bytesOf = (code) => Uint8Array.from(atob(code), (c) => c.charCodeAt(0));

export async function shrink(project) {
  const json = JSON.stringify(project);
  const packed = await deflate(text.encode(json));
  return packed ? { z: base64(packed) } : { json };
}
/** What is in there, as it was put in: nothing is put right yet. Rejects when it is broken, or much too large. */
export async function unpack({ z, json }) {
  if (json) return JSON.parse(json);
  const reader = new Blob([bytesOf(z)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder();
  let all = '';
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    all += decoder.decode(part.value, { stream: true });
    if (all.length <= MOST) continue;
    reader.cancel().catch(() => {});
    throw Object.assign(new Error('This is too large'), { code: 'too_big' });
  }
  return JSON.parse(all + decoder.decode());
}
