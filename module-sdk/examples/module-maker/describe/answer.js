// What there is to show for the field with the answer: that nothing is in it, or all that is known of it. Fetched with the first answer, as it takes the icons and what reads code.
import { makeIcons } from '../ui/icons/find.js';
import { changesOf, titleOf } from './changes.js';
import { filesIn } from './filesIn.js';
import { laidOver } from './laid.js';
import { resultOf } from './result.js';
import { restFor } from './wrong.js';

let icons = null;

/** What isn't right, was left out or is called differently, for people: [{ level, text, where }], the worst first. (Mere ideas come up once it is open.) */
function toldOf({ notes, problems, project }) {
  const all = [...problems.filter(({ level }) => level !== 'hint'), ...notes.map(({ level, text, file }) => ({ level, text, where: titleOf(project, file) }))];
  return ['error', 'warning', 'hint'].flatMap((wanted) => all.filter(({ level }) => level === wanted)).map(({ level, text, where }) => ({ level, text, where }));
}

/**
 * { why }: 'asked' (it is the request itself) or 'nothing'. Or { all, told, changes, rest } with all that resultOf() gives:
 *   all       { files, gone, cut }, with those of the answers before it
 *   told      [{ level, text, where }], see above
 *   changes   of a project that is there, see changes.js
 *   rest      what to ask for when it was cut off, or ''
 * talk: { text, had, more, sent, wish } of talk.js; options: { languages, places, base, known }, as for resultOf()
 */
export async function answerOf(talk, options) {
  const found = talk.text.trim() ? filesIn(talk.text) : null;
  if (found && !Object.keys(found.files).length && !found.gone.length) return { why: found.asked ? 'asked' : 'nothing' };
  const all = laidOver(talk, found);
  icons ||= makeIcons();
  const result = await resultOf(all.files, { ...options, gone: all.gone, wish: talk.wish, icons });
  return { all, ...result, told: toldOf(result), changes: options.base ? changesOf(options.base, result.project, talk.sent) : [], rest: all.cut ? restFor(all.cut) : '' };
}
