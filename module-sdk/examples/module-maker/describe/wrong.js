// What isn't right in an answer, to go back to the same chat: each thing with the file and the line that it is about. The frame is in English, as the request is; what is wrong is said in
// the language of the person, who reads it, too.
import { codeOf } from '../model/logic.js';
import { END, HEAD, mark, WORDS } from './format.js';

const MOST = 30; // things: whoever put these right has put the rest right as well

/** The line of the answer that a line of the project is, which has imports before it: { line, text }. */
function lineIn(file, code, line) {
  const text = code.split('\n')[line - 1]?.trim();
  if (!text) return null;
  const fits = (file || '').split('\n').flatMap((one, i) => (one.trim() === text ? [i + 1] : []));
  return { line: fits.toSorted((a, b) => Math.abs(a - line) - Math.abs(b - line))[0], text };
}
/** Where a problem is, in the files of the answer. at: as problems have it, where to go in the maker. */
function placeIn(at, { project, files, called }) {
  const file = (name, end) => `${called.screens[name] ?? name}.${end}`;
  if (at?.tab === 'layout') return [file(at.screen, 'json'), at.part && `"${called.parts[at.part] ?? at.part}"`];
  if (at?.tab === 'words') return [WORDS];
  if (at?.tab !== 'logic') return [HEAD, at?.reveal?.data && `"${at.reveal.data}"`];
  const name = at.logic ?? at.screen;
  const own = name.includes('.') ? name : file(name, 'js');
  const found = at.reveal?.line && lineIn(files[own], project.files[name] ?? codeOf(project, name).code, at.reveal.line);
  return [own, found?.line && `line ${found.line}`, found && `\`${found.text.length > 120 ? `${found.text.slice(0, 120)}…` : found.text}\``];
}

/**
 * What isn't right, as lines: '- main.js, line 4, `data.goal += 1`: There is no data called “goal”'.
 *   project, notes, called   as projectFrom gives them (the project with its code, before it became blocks)
 *   files                    those of the answer, or filesOf(project)
 *   problems                 problemsOf(project) and codeProblems(project)
 */
export function toldOf({ project, files, notes = [], problems = [], called = { screens: {}, parts: {} } }) {
  const left = notes.filter(({ level }) => level !== 'hint').map(({ file, where, text }) => [[file, where && `"${where}"`], text]);
  const found = problems.filter(({ level }) => level !== 'hint').map(({ at, text }) => [placeIn(at, { project, files, called }), text]);
  return [...new Set([...left, ...found].map(([place, text]) => `- ${place.filter(Boolean).join(', ')}: ${text}`))].slice(0, MOST);
}
/** The text for the clipboard, or '' when there is nothing to put right. */
export function wrongFor(all) {
  const told = toldOf(all);
  if (!told.length) return '';
  return ['These things are wrong in your last answer:', ...told, `Put them right. Answer only with the files that change, each of them whole, in one code block as before, with ${END} at the end. To delete a file: ${mark('delete NAME.js')}`].join('\n');
}

/** What to ask for when an answer was cut off in this file. */
export const restFor = (file) => `Your answer was cut off in ${file}. Send ${file} again from its beginning, and all files after it, in one code block as before, with ${END} at the end.`;
