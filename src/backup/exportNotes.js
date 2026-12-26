// Export: a zip file with every note as Markdown, and the pictures and files the notes use in files/. The links in the
// notes lead there, so the folder also opens in Obsidian and other Markdown apps.
import { api } from '../api';
import { getMeta } from '../db';
import { t } from '../i18n';
import { getLabelPrefs } from '../labels';
import { isUnlocked } from '../lock';
import { isLocked, readText } from '../lockedText';
import { editedAt } from '../noteFields';
import { allNotes, owns, untouched } from '../notes';
import { sync } from '../sync';
import { saveNow } from '../unsaved';
import { safeName, splitName, uniqueNames } from './fileNames';
import { APP, INFO } from './info';
import { pathsIn, relative, swapUploads, uploadsIn } from './links';
import { toMarkdown } from './noteFile';
import { newZip, ZIP_MAX } from './zip';

/**
 * What an export would hold now:
 *  notes: with their text; locked: the locked notes that can't be read, of which `unsent` are only on this device;
 *  files: name on the server -> { url, label, original_name, size }, the last two when the server says so;
 *  size: bytes of all files, or null when not all are known.
 */
export async function gather() {
  await saveNow();
  // On a device that is new to this account, its notes are still on their way.
  if (!(await getMeta('since'))) await sync();
  const all = await allNotes();
  if (!all.length && !(await getMeta('since'))) throw new Error(t("Couldn't load your notes"));
  const notes = [];
  const locked = [];
  for (const n of all) {
    if (n.deleted || untouched(n)) continue;
    const text = isLocked(n) ? isUnlocked() && (await readText(n)) : n;
    if (text) notes.push({ ...n, title: text.title, content: text.content });
    else locked.push(n);
  }
  const files = new Map();
  for (const n of notes) for (const [name, file] of uploadsIn(n.content || '')) if (!files.get(name)?.label) files.set(name, file);
  if (files.size && navigator.onLine) {
    // Only this person's own: a note someone else shared can have theirs.
    const mine = await api('/api/uploads').catch(() => null);
    for (const { filename, original_name, size } of mine?.images || []) if (files.has(filename)) Object.assign(files.get(filename), { original_name, size });
  }
  const sizes = [...files.values()].map((f) => f.size);
  return { notes, locked, unsent: locked.filter((n) => n.dirty).length, files, size: sizes.includes(undefined) ? null : sizes.reduce((a, b) => a + b, 0) };
}

/** An uploaded file, from what this device keeps of it (vite.config.js) or the server. (A copy that a page showed from
 *  another address can't be read by the app: that one is fetched again, past the service worker and without one more
 *  copy in the browser's cache.) */
export async function fetchFile(url, signal) {
  const kept = await globalThis.caches?.match(url).catch(() => null);
  const res = kept?.ok ? kept : await fetch(`${url}?download=1`, { signal, cache: 'no-store' });
  if (!res.ok) throw new Error(String(res.status));
  return res.blob();
}

function fileName(name, { original_name, label }) {
  const [stored, end] = splitName(name);
  const [base, was] = splitName(safeName(original_name || label));
  // What the server took it for says more than its old ending, unless it couldn't tell.
  return [base || stored, end === '.bin' && base ? was : end];
}

/**
 * Makes the zip file. withFiles: with pictures and files. onProgress({ done, total }) while those are fetched.
 * Resolves to { blob, notes, files, locked, unsent, noFile, tooMuch }: how many notes and files are in it, what was
 * left out, the names of files that couldn't be fetched and of those a zip file has no room for. Rejects when cancelled.
 */
export async function exportNotes({ withFiles = true, signal, onProgress = () => {} } = {}) {
  const { notes, locked, unsent, files } = await gather();
  const zip = newZip();
  const said = notes.map((n) => pathsIn(n.content || '')).join('').toLowerCase();
  const nameFor = uniqueNames((path) => said.includes(path));
  const paths = new Map(); // name on the server -> path in the zip
  const [noFile, tooMuch] = [[], []];
  let done = 0;
  for (const [name, file] of withFiles ? files : []) {
    signal?.throwIfAborted();
    onProgress({ done, total: files.size });
    const [base, end] = fileName(name, file);
    try {
      const blob = await fetchFile(file.url, signal);
      if (zip.fits(blob.size)) {
        const path = nameFor('files/', base, end);
        await zip.add(path, blob, new Date());
        paths.set(name, path);
      } else tooMuch.push(base + end);
    } catch {
      signal?.throwIfAborted();
      noFile.push(base + end);
    }
    onProgress({ done: ++done, total: files.size });
  }
  for (const n of notes) {
    const folder = owns(n) ? '' : `${safeName(t('Shared with me')) || 'Shared'}/`;
    const content = swapUploads(n.content || '', (name) => (paths.has(name) ? relative(paths.get(name), folder) : null));
    const edited = new Date(editedAt(n) || Date.now());
    await zip.add(nameFor(folder, safeName(n.title) || t('Untitled'), '.md'), toMarkdown(n, content), Number.isNaN(edited.getTime()) ? new Date() : edited);
  }
  signal?.throwIfAborted();
  const { colors, pinned, extra } = getLabelPrefs();
  const info = { app: APP, version: 1, exported_at: new Date().toISOString(), labels: { colors, pinned, extra }, files: Object.fromEntries([...paths].map(([name, path]) => [path, files.get(name).url])) };
  await zip.add(INFO, `${JSON.stringify(info, null, 2)}\n`, new Date());
  return { blob: zip.blob(), notes: notes.length, files: paths.size, locked: locked.length, unsent, noFile, tooMuch, max: ZIP_MAX };
}

/** Hands a file to the person: the browser saves it, or asks where. */
export function saveFile(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
