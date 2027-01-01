// All that there is to know of an answer: the project that it makes, what was left out, what isn't right yet, and how much of it is blocks.
import { codeProblems, problemsOf, sortProblems } from '../model/problems.js';
import { asBlocks } from './blocks.js';
import { projectFrom } from './read.js';
import { wrongFor } from './wrong.js';

/**
 * { project, code, notes, problems, things, asCode, left, wrong }
 *   project         with blocks where that can be; the one to open
 *   code            the same with its code as it came
 *   notes           what was left out or is called differently, see read.js
 *   problems        as ProblemsDialog shows them, the worst first
 *   things, asCode  how many things happen in it, and how many of those have code in them; left: the places, see blocks/read/index.js
 *   wrong           the text for the same chat, or ''
 * files: those of all answers so far; options: as for projectFrom, and known: problems that the base has anyway, and that nobody asked to put right.
 */
export async function resultOf(files, options = {}) {
  const { project: code, notes, called } = projectFrom(files, options);
  const known = new Set((options.known || []).map(({ id }) => id));
  const problems = sortProblems([...problemsOf(code), ...(await codeProblems(code))]).filter(({ id, level }) => level === 'error' || !known.has(id));
  return { ...asBlocks(code, options.base), code, notes, problems, wrong: wrongFor({ project: code, files, notes, problems, called }) };
}
