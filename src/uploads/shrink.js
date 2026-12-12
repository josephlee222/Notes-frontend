// shrinkPhoto(file) -> a smaller File for big photos, or the same file when shrinking wouldn't help
// (or the user turned it off in Settings). Never throws: on any problem the original is uploaded.
import { getPref } from '../prefs';
import { extensionFor, shrinkBlob, worthTrying } from './shrinkCore';

let worker = null;
let workerBroken = typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined';
let seq = 0;
const waiting = new Map();

function getWorker() {
  if (worker || workerBroken) return worker;
  try {
    worker = new Worker(new URL('./shrink.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const w = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.error) w?.reject(new Error(data.error));
      else w?.resolve(data.result);
    };
    worker.onerror = () => {
      // Couldn't start (old engine, blocked): finish the waiting ones on the page instead.
      workerBroken = true;
      worker = null;
      for (const w of waiting.values()) w.reject(new Error('worker'));
      waiting.clear();
    };
  } catch {
    workerBroken = true;
    worker = null;
  }
  return worker;
}

function inWorker(blob) {
  const w = getWorker();
  if (!w) return Promise.reject(new Error('worker'));
  return new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { resolve, reject });
    w.postMessage({ id, blob });
  });
}

function onPage(blob) {
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const encode = (c, type, quality) => new Promise((r) => c.toBlob(r, type, quality));
  return shrinkBlob(blob, { canvas, encode });
}

export async function shrinkPhoto(file) {
  if (!getPref('shrinkPhotos') || !worthTrying(file)) return file;
  let r = null;
  try {
    r = await inWorker(file).catch((e) => {
      if (e.message === 'worker') return onPage(file);
      throw e;
    });
  } catch {
    return file; // not decodable here (unusual format inside, out of memory...): send it as it is
  }
  if (!r) return file;
  const base = file.name.replace(/\.[^.]+$/, '') || 'photo';
  return new File([r.blob], `${base}.${extensionFor(r.blob.type)}`, { type: r.blob.type, lastModified: file.lastModified });
}
