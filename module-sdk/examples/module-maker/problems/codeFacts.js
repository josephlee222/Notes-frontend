// What the code of a project (written, or made from blocks) says about its parts and screens, as far as one can tell by reading it: who is pressed, where it goes.
import { withoutComments } from '../data/uses.js';
import { allCode } from '../model/uses.js';

const STRING = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`([^`$\\]*)`/g;
const collect = (code, pattern) => [...code.matchAll(pattern)].map((m) => m[2]);

const importsIn = (code) => [...code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*(['"])\.\/(.*?)\1/g)].map((m) => m[2]);
/** What of it runs: what the screens do, and the files that are brought in there. */
function running(all) {
  const runs = all.filter(({ name }) => !name.endsWith('.js'));
  // (What a file brings in is looked at, too.)
  for (const { code } of runs) runs.push(...all.filter((one) => importsIn(code).includes(one.name) && !runs.includes(one)));
  return runs;
}

/**
 * { pressed(name), edited(name), said(name), goes(screen), files }: whether something happens when this part is pressed or filled in, whether the code knows this part or screen by its name at all,
 * and which files are imported.
 */
export function factsOf(project) {
  const all = allCode(project).map((one) => ({ ...one, code: withoutComments(one.code) }));
  const code = running(all).map((one) => one.code).join('\n');
  const names = new Set([...code.matchAll(STRING)].map((m) => m[1] ?? m[2] ?? m[3]));
  const pressed = new Set([...collect(code, /\bwhen\s*\.\s*pressed\s*\(\s*(['"`])(.*?)\1/g), ...collect(code, /\bpart\s*\(\s*(['"`])(.*?)\1\s*\)\s*\.\s*node\b/g)]);
  const edited = new Set(collect(code, /\bwhen\s*\.\s*edited\s*\(\s*(['"`])(.*?)\1/g));
  const goes = new Set(collect(code, /\bgo\s*\(\s*(['"`])(.*?)\1/g));
  // (when.pressed(name, …) in a loop: then every name that stands anywhere may be meant.)
  const some = (what) => new RegExp(`\\b${what}\\s*\\(\\s*[^'"\`\\s]`).test(code);
  const open = { pressed: some('when\\s*\\.\\s*pressed'), edited: some('when\\s*\\.\\s*edited'), goes: some('(?<![.\\w])go') };
  return {
    pressed: (name) => pressed.has(name) || (open.pressed && names.has(name)),
    edited: (name) => edited.has(name) || (open.edited && names.has(name)),
    said: (name) => names.has(name),
    goes: (name) => goes.has(name) || (open.goes && names.has(name)),
    files: new Set(importsIn(code)),
    hosts: new Set([...all.map((one) => one.code).join('\n').matchAll(/\bhttps:\/\/[a-z0-9.-]+(?::\d+)?/gi)].map((m) => m[0].toLowerCase())),
  };
}
