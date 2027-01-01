// The code files and pictures of a project, and their names. Plain, with tests.
import { num, t } from 'notes-kit';
import { withoutComments } from '../data/uses.js';
import { renameFile, setFile, setPicture } from '../model/project.js';
import { isTakenFile } from '../problems/wholeChecks.js';

const FILE = /^[\p{L}\p{N}_$][\p{L}\p{N}_$-]{0,39}\.(?:js|css)$/u;
/** The name of a code file as it was meant: 'Week days' -> Week-days.js */
export function fileName(text) {
  const words = String(text ?? '').trim();
  const [, base, ending = '.js'] = /^(.*?)(\.(?:js|css))?$/i.exec(words);
  const name = base.trim().replace(/[^\p{L}\p{N}_$-]+/gu, '-').replace(/^-+|-+$/g, '');
  return name ? name + ending.toLowerCase() : '';
}
/** What is wrong with a name for a code file, or ''. */
export function fileTrouble(project, name, was) {
  if (!FILE.test(name)) return t('A file is called something like week.js or looks.css');
  if (isTakenFile(project, name)) return t('The module makes a file with this name itself. Choose another one.');
  return name !== was && Object.keys(project.files).some((other) => other !== was && other.toLowerCase() === name.toLowerCase()) ? t('There is one with this name already') : '';
}

const quoted = (path) => new RegExp(`(['"])\\./${path.replace(/[.$]/g, '\\$&')}\\1`, 'g');
/** A file gets another name, in the code that imports it, too. */
export function renameCode(project, from, to) {
  if (from === to || project.files[from] == null) return project;
  const change = (code) => code.replace(quoted(from), `$1./${to}$1`);
  const now = renameFile(project, from, to);
  return {
    ...now,
    files: Object.fromEntries(Object.entries(now.files).map(([name, body]) => [name, name.endsWith('.js') ? change(body) : body])),
    logic: Object.fromEntries(Object.entries(now.logic).map(([name, l]) => [name, l.text ? { ...l, text: change(l.text) } : l])),
  };
}
/** The screens and files whose code imports it. */
export const importedBy = (project, file) =>
  [...Object.entries(project.logic).filter(([, l]) => l.use === 'code').map(([name, l]) => [name, l.text]), ...Object.entries(project.files).filter(([name]) => name.endsWith('.js') && name !== file)].filter(([, code]) => withoutComments(code).search(quoted(file)) >= 0).map(([name]) => name);

// ---- Pictures

const path = (name) => `pictures/${name}`;
/** The parts that show it, and the code that names it: names of parts, screens and files. */
export function picturesUse(project, name) {
  const wanted = path(name);
  const found = [];
  const look = (parts) =>
    parts.forEach((p) => {
      if (Object.values(p.props).includes(wanted)) found.push({ kind: 'part', part: p, name: p.name });
      look(p.parts || []);
    });
  Object.values(project.screens).forEach((s) => look(s.parts));
  for (const [where, l] of Object.entries(project.logic)) if (l.use === 'code' ? l.text.includes(wanted) : JSON.stringify(l.blocks || '').includes(wanted)) found.push({ kind: l.use, name: where });
  for (const [file, body] of Object.entries(project.files)) if (body.includes(wanted)) found.push({ kind: 'code', name: file });
  return found;
}
const textsIn = (value) => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(textsIn) : []);
const IN_TEXT = /pictures\/((?:\$?\{[^{}]*\}|[\p{L}\p{N}_$.-])*)/gu;
/**
 * How pictures are called in a project: [{ fits(name), open }]. open: one of several is meant, as it has a sum in it ('pictures/dice-{dice}.svg') or is put together of several texts.
 * It may say one that isn't there, rather than miss one.
 */
export const picturesIn = (project) =>
  [project.screens, project.logic, project.files, project.data].flatMap(textsIn).flatMap((text) => [...text.matchAll(IN_TEXT)]).map(([, name]) => {
    const isWhole = /\.(?:webp|png|jpe?g|gif|svg)$/i.test(name);
    const pattern = new RegExp(`^${name.split(/\$?\{[^{}]*\}/).map((piece) => piece.replace(/[.$]/g, '\\$&')).join('.*')}${isWhole ? '$' : ''}`, 'u');
    return { fits: (one) => pattern.test(one), open: !isWhole || name.includes('{') };
  });
/** Everywhere that it stands, another path; in data, too. */
export function repath(value, from, to) {
  if (typeof value === 'string') return value.includes(from) ? value.replaceAll(from, to) : value;
  if (!value || typeof value !== 'object') return value;
  let changed = false;
  const entries = Object.entries(value).map(([key, v]) => {
    const now = repath(v, from, to);
    changed ||= now !== v;
    return [key, now];
  });
  return !changed ? value : Array.isArray(value) ? entries.map(([, v]) => v) : Object.fromEntries(entries);
}
/** One picture takes the place of another, wherever that shows: now is in the project already (pickPicture puts it there). keep: it stays there under its own name, too. */
export function replacePicture(project, old, now) {
  if (old === now || !project.pictures[now]) return project;
  const pictures = Object.fromEntries(Object.entries(project.pictures).filter(([name]) => name !== now).map(([name, url]) => (name === old ? [now, project.pictures[now]] : [name, url])));
  const [from, to] = [path(old), path(now)];
  return { ...project, pictures, screens: repath(project.screens, from, to), logic: repath(project.logic, from, to), files: repath(project.files, from, to), data: repath(project.data, from, to) };
}
export const withoutPicture = (project, name) => setPicture(project, name, null);
export const withoutCode = (project, name) => setFile(project, name, null);

// ---- Websites

/** The origin that someone means who writes 'api.example.com/v1': https://api.example.com. Nothing when it isn't one. */
export function siteFrom(text) {
  const words = String(text ?? '').trim();
  if (!words || /\s/.test(words) || (/^[a-z][a-z0-9+.-]*:\/\//i.test(words) && !/^https?:\/\//i.test(words))) return '';
  try {
    const { hostname, port } = new URL(/^https?:\/\//i.test(words) ? words.replace(/^http:/i, 'https:') : `https://${words}`);
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(hostname) ? `https://${hostname}${port ? `:${port}` : ''}` : '';
  } catch {
    return '';
  }
}

const KB = 1024;
/** How large something is in KB or MB, for num() of the kit. */
export const inUnits = (bytes) => (bytes < KB * KB ? { n: bytes < 10 * KB ? Math.max(Math.round((bytes / KB) * 10) / 10, 0.1) : Math.round(bytes / KB), unit: 'KB' } : { n: Math.round((bytes / KB / KB) * 10) / 10, unit: 'MB' });
/** '41 KB', as people write it. */
export function sizeText(bytes) {
  const { n, unit } = inUnits(bytes);
  return unit === 'KB' ? t('{n} KB', { n: num(n) }) : t('{n} MB', { n: num(n) });
}
