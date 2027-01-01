// Where what is in a project came from, as far as it wasn't made here: `from` of a project, a list of
//   { kind: 'gallery' or 'file', what: 'module' or 'part', name, by?, code?: true }     by: who made it; code: it had code of its own. The newest is at the end.
// Code from somebody else could pass on what it reads, so the maker asks here before it lets a project read somebody's real notes. Blocks can't do that: no field of them becomes
// code (blocks/fields.test.js), but for the two that are code.
import { isPlain } from '../made/blockText.js';

const MOST = 20;
const text = (v) => (typeof v === 'string' ? v.trim().slice(0, 100) : '');
const isSame = (a, b) => ['kind', 'what', 'name', 'by'].every((key) => a[key] === b[key]);
const isCode = (v) => !!v && typeof v === 'object' && (v.type === 'code' || v.type === 'code_value' || Object.values(v).some(isCode));

/** As it may be in a project, whatever came in: for tidy(). When there are too many the oldest go, and those with code last: they are what it is asked for. */
export function fromList(raw) {
  const list = (Array.isArray(raw) ? raw.slice(-10 * MOST) : []).filter((one) => isPlain(one) && ['gallery', 'file'].includes(one.kind) && ['module', 'part'].includes(one.what) && text(one.name));
  const left = list.map(({ kind, what, name, by, code }) => ({ kind, what, name: text(name), ...(text(by) && { by: text(by) }), ...(code === true && { code }) }));
  for (const goes of [({ code }) => !code, ({ kind }) => kind === 'file', () => true]) while (left.length > MOST && left.some(goes)) left.splice(left.findIndex(goes), 1);
  return left;
}

/** The project with one more of these, or several. The same one once more is there once, as the newest. */
export function withFrom(project, what) {
  const list = [what].flat().reduce((all, one) => [...all.filter((other) => !isSame(other, one)), { ...one, ...(all.some((other) => isSame(other, one) && other.code) && { code: true }) }], project.from || []);
  const from = fromList(list);
  return from.length ? { ...project, from } : project;
}

/** Whether any code in it was written by hand: a screen or a file in code, or a block of code. */
export const hasOwnCode = (project) => Object.values(project.logic).some(({ use, text: code, blocks }) => (use === 'code' ? !!code.trim() : isCode(blocks))) || Object.keys(project.files).some((name) => name.endsWith('.js'));

/** Whether it may read the real notes of the person who works on it: 'yes', 'ask' (it came in a file: whoever wrote that knows) or 'no' (out of the gallery). Without code of its own it always may. */
export function canReadNotes(project) {
  const kinds = (project.from || []).filter(({ code }) => code).map(({ kind }) => kind);
  if (!kinds.length || !hasOwnCode(project)) return 'yes';
  return kinds.includes('gallery') ? 'no' : 'ask';
}
/** What had code of somebody else's the last time, for the one who asks why: 'gallery' or 'file'. */
export const foreign = (project, kind) => project.from?.findLast((one) => one.kind === kind && one.code);
/** The project once somebody said that the code out of files is their own. */
export function madeByMe(project) {
  const { from = [], ...rest } = project;
  const left = from.filter(({ kind, code }) => kind !== 'file' || !code);
  return left.length ? { ...rest, from: left } : rest;
}
/** The module that it was at first, when it was taken out of the gallery: { name, by? }. */
export const startedFrom = (project) => project.from?.findLast(({ kind, what }) => kind === 'gallery' && what === 'module');
