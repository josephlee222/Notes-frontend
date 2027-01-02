// Code in a file that isn't called like a screen, such as people.js beside members.json: it would never run. It goes where the parts are that it is about.
import { t } from '../../../kit/texts.js';
import { importsOf } from '../code/imports.js';
import { codePieces, joinCode } from '../model/ownCode.js';
import { allParts } from '../model/project.js';
import { codeFrom } from './code.js';
import { isCode, nameOf, SHARED } from './format.js';

const namesOn = ({ parts, bar }) => [...allParts(parts), ...bar].map(({ name }) => name);
/** What its handlers are about: Map of the words for one -> { id, part }. */
const handlersIn = (pieces) => new Map((pieces?.tops || []).filter(({ block }) => block).map(({ id, block, part }) => [JSON.stringify(block), { id, part }]));

/**
 * The files with such code at its place. project: with the screens that there are; before: the files of the project that is changed.
 * Where a screen has the same handlers, it was sent again under the right name: then only what isn't there is taken from it.
 */
export function withoutStrays(files, { project, before, say }) {
  const now = { ...files };
  const codeOf = (file) => now[file] ?? before[file] ?? '';
  const imported = new Set(Object.values({ ...before, ...files }).flatMap((text) => importsOf(text).map(({ source }) => source.replace('./', ''))));
  for (const file of Object.keys(files)) {
    if (!isCode(file) || file === SHARED || project.screens[nameOf(file)] || before[file] != null || imported.has(file)) continue;
    const code = codeFrom(files[file]);
    const pieces = codePieces(code);
    const own = handlersIn(pieces);
    if (!own.size) continue;
    const parts = [...own.values()].map(({ part }) => part).filter(Boolean);
    const on = Object.keys(project.screens).filter((screen) => !parts.length || namesOn(project.screens[screen]).some((name) => parts.includes(name)));
    const empty = on.filter((screen) => !codeOf(`${screen}.js`).trim());
    const left = (screen) => {
      const there = handlersIn(codePieces(codeFrom(codeOf(`${screen}.js`))));
      return [...own].filter(([words]) => !there.has(words)).map(([, one]) => one);
    };
    const isAgain = (screen) => left(screen).filter(({ part }) => part).length < parts.length;
    const to = empty.length === 1 ? empty[0] : (on.filter(isAgain).sort((a, b) => left(a).length - left(b).length)[0] ?? (on.length === 1 ? on[0] : 'shared'));
    const ids = isAgain(to) ? left(to).map(({ id }) => id) : null;
    delete now[file];
    if (ids && !ids.length) continue;
    now[`${to}.js`] = joinCode(codeOf(`${to}.js`), ids ? pieces.cut(pieces.used(ids)).text : code).text;
    say(`${to}.js`, '', t('Includes code from {file}', { file }), 'hint');
  }
  return now;
}
