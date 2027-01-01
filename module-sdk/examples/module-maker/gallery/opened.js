// What is in something shared, as a project that can be shown and taken. Somebody else made it, perhaps with a newer maker or by hand, so nothing in it is counted on.
import { unknownIn } from '../model/own.js';
import { FORMAT, tidy } from '../model/project.js';
import { unpack } from '../state/packed.js';

const KINDS = ['module', 'part'];

/** item: what gallery.get() gave. Gives { project, isLess: some of it isn't known here }, or { why }: 'newer' (made with a newer maker) or 'broken'. */
export async function openShared({ kind, content }) {
  if (!KINDS.includes(kind)) return { why: 'newer' };
  try {
    const raw = await unpack(content);
    if (raw.format > FORMAT) return { why: 'newer' };
    if (typeof raw.format !== 'number' || !raw.screens) return { why: 'broken' };
    const unknown = unknownIn(raw);
    if (kind === 'part' && unknown.root) return { why: 'newer' };
    const project = tidy(raw);
    structuredClone(project.logic); // (Thousands of blocks in each other can't be drawn nor kept.)
    if (kind === 'part' && project.screens.main?.parts.length !== 1) return { why: 'broken' };
    return { project, isLess: unknown.parts + unknown.blocks > 0 };
  } catch {
    return { why: 'broken' };
  }
}
