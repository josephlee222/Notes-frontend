// What to look at before a module is packed: mistakes that keep it from working, things that are likely wrong, and ideas. Quick enough to run after every change.
//
//   problemsOf(project)            [{ id, level, text, where, icon, at, fix? }], the worst first
//     level   'error': it can't be packed like this; 'warning': something won't work as it looks; 'hint': could be better
//     where   the part, screen or file, in words; icon: what it is, see problems/icons.js
//     at      fields for setView, to go there
//     fix     { label, run(project) => project }: what puts it right by itself
//   await codeProblems(project)    the same about code that people wrote. It needs a parser, which is fetched when there is code
//   sortProblems(list)             the worst first, each once
import { aboutProblems, blockProblems, dataProblems, fileProblems, screenProblems, wordProblems } from '../problems/wholeChecks.js';
import { factsOf } from '../problems/codeFacts.js';
import { partProblems } from '../problems/partChecks.js';
import { ruleProblems } from '../problems/rules.js';
import { PLACES } from './catalogue.js';

const LEVELS = ['error', 'warning', 'hint'];
export function sortProblems(all) {
  const seen = new Set();
  const once = all.filter(({ id }) => !seen.has(id) && seen.add(id));
  return LEVELS.flatMap((level) => once.filter((p) => p.level === level));
}

export function problemsOf(project) {
  const facts = factsOf(project);
  const screens = PLACES.flatMap(({ id }) => project.places[id]?.screens || []);
  return sortProblems([
    ...ruleProblems(project),
    ...fileProblems(project, facts),
    ...blockProblems(project),
    ...screenProblems(project, facts),
    ...screens.flatMap((name) => partProblems(project, name, facts)),
    ...dataProblems(project),
    ...aboutProblems(project),
    ...wordProblems(project),
  ]);
}

export async function codeProblems(project) {
  const written = Object.values(project.logic).some((l) => l.use === 'code' && l.text.trim()) || Object.keys(project.files).some((name) => name.endsWith('.js'));
  return written ? (await import('../problems/codeChecks.js')).codeChecks(project) : [];
}
