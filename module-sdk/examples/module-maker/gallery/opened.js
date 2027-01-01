// What is in something shared, as a project that can be shown and taken. Somebody else made it, perhaps with a newer maker or by hand, so nothing in it is counted on.
import { unknownIn } from '../model/own.js';
import { FORMAT, tidy } from '../model/project.js';
import { unpack } from '../state/packed.js';

const KINDS = ['module', 'part'];
const MOST = 25_000; // objects in its screens and blocks: with more it would hold up the maker (the largest template has about 500)
const sizeOf = (value) => (value && typeof value === 'object' ? Object.values(value).reduce((sum, one) => sum + sizeOf(one), 1) : 0);

/** It is called as its item is, and does what that says: share.js leaves both out of what is in it. */
function named(project, { title, title_localized, description = '', description_localized }) {
  const words = Object.fromEntries(Object.entries(project.words).map(([l, all]) => [l, { ...(description_localized?.[l] && { [description]: description_localized[l] }), ...(title_localized?.[l] && { [title]: title_localized[l] }), ...all }]));
  return { ...project, name: title, summary: description, words };
}

/** item: what gallery.get() gave. Gives { project, isLess: some of it isn't known here }, or { why }: 'newer' (made with a newer maker) or 'broken'. */
export async function openShared(item) {
  const { kind, content } = item;
  if (!KINDS.includes(kind)) return { why: 'newer' };
  try {
    const raw = await unpack(content);
    if (raw.format > FORMAT) return { why: 'newer' };
    if (typeof raw.format !== 'number' || !raw.screens || sizeOf([raw.screens, raw.logic]) > MOST) return { why: 'broken' };
    const unknown = unknownIn(raw);
    if (kind === 'part' && unknown.root) return { why: 'newer' };
    const project = named(tidy(raw), item);
    structuredClone(project.logic); // (Thousands of blocks in each other can't be drawn nor kept.)
    if (kind === 'part' && project.screens.main?.parts.length !== 1) return { why: 'broken' };
    return { project, isLess: unknown.parts + unknown.blocks > 0 };
  } catch {
    return { why: 'broken' };
  }
}
