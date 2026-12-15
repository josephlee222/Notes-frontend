// Content modules: Maths, Diagrams, File attachments and Voice notes and drawing. Turning one off never
// changes a note. Its content shows as plain text (a formula as its $source$, a diagram as its code, a
// file or a recording as a plain link) and its insert actions go, until it is switched back on.
import { useMemo } from 'react';
import { useAuth } from '../AuthContext';
import { moduleOn } from './state';

export const CONTENT_MODULES = ['math', 'diagrams', 'attachments', 'media'];
const ALL_ON = Object.freeze(Object.fromEntries(CONTENT_MODULES.map((id) => [id, true])));

/** { math, diagrams, attachments, media }: which content modules are on for the signed-in user. */
export function contentModules(user) {
  if (!user?.modules) return ALL_ON;
  return Object.fromEntries(CONTENT_MODULES.map((id) => [id, moduleOn(user, id)]));
}

/** contentModules() for the signed-in user, the same object until a switch changes. */
export function useContentModules() {
  const user = useAuth()?.user;
  const key = CONTENT_MODULES.map((id) => (moduleOn(user, id) ? 1 : 0)).join('');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is what the result depends on
  return useMemo(() => contentModules(user), [key]);
}

/** The module an upload belongs to, by file type: recordings are Voice notes, other files are attachments. */
export function uploadModule(file) {
  const type = file?.type || '';
  if (type.startsWith('audio/')) return 'media';
  if (/^image\/(jpeg|png|gif|webp)$/.test(type)) return null;
  return 'attachments';
}

/** Splits files into the ones that can be uploaded now and the module names that stopped the rest. */
export function allowedUploads(files, on) {
  const ok = [];
  const off = new Set();
  for (const f of files) {
    const mid = uploadModule(f);
    if (!mid || on[mid]) ok.push(f);
    else off.add(mid);
  }
  return { ok, off: [...off] };
}
