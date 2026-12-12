import { shrinkBlob } from './shrinkCore';

const canvas = (w, h) => new OffscreenCanvas(w, h);
const encode = (c, type, quality) => c.convertToBlob({ type, quality });

self.onmessage = async ({ data: { id, blob, maxEdge } }) => {
  try {
    const r = await shrinkBlob(blob, { canvas, encode, maxEdge });
    self.postMessage({ id, result: r });
  } catch (e) {
    self.postMessage({ id, error: String(e?.message || e) });
  }
};
