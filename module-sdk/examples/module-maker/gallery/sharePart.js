// "Share with others here…" for a part of one's own.
import { tidy } from '../model/project.js';
import { changePart, partBody, parts } from '../state/parts.js';
import { startSharing } from './sharing.js';

export function sharePart(key) {
  const { name, icon, at, shared } = parts.value[key];
  return startSharing({ kind: 'part', key, name, icon, at, shared, note: (now) => changePart(key, { shared: now }) }, partBody(key).then(tidy));
}
