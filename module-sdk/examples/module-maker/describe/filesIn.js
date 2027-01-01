// The files in an answer, however it came: under lines with their names as it was asked for, each in a ``` fence of its own with its name near it, or all in one JSON. With talk around
// them, or cut off in the middle.
import { readLoosely } from '../words/loosely.js';
import { HEAD, LAST, SHARED, WORDS } from './format.js';

const FILE = String.raw`(?:[\w.-]*\/)*([\p{L}\p{N}_$][\p{L}\p{N}_$-]*\.(?:json|js|css))`;
/** === main.js ===, also in bold, in backticks, as a heading or a comment, or with "delete" before the name. */
const MARK = new RegExp(String.raw`^[\s>*#/\x60]*={2,}\s*(?:file\s*:\s*)?(delete\s+)?\x60?(?:${FILE}|end)\x60?\s*=*[\s*\x60]*$`, 'iu');
/** The same where the line before or after it lost its end. */
const INSIDE = new RegExp(String.raw`^(.*[}\]);\x60]|)\s*(={3,}\s*(?:${FILE}|end)\s*={3,})\s*((?:[[{/\x60]|when\b|(?:async )?function\b|const\b|let\b|import\b|export\b).*|)$`, 'iu');
/** The name of a file at the end of a line: **main.js**, `main.js`:, File: main.js. Or at the beginning of a heading. */
const ENDS = new RegExp(String.raw`(?:^|[\s\x60*"(:])${FILE}[\s\x60*":)]*$`, 'iu');
const HEADING = new RegExp(String.raw`^\s*(?:#+|\*\*|\d+[.)])[\s\x60*]*${FILE}(?![\w.])`, 'iu');
const COMMENT = new RegExp(String.raw`^\s*(?:\/\/|\/\*|#)\s*(?:file\s*:\s*)?${FILE}\s*(?:\*\/)?\s*$`, 'iu');
/** A line with the name and nothing else: // main.js, **main.js**, ### main.js */
const ALONE = new RegExp(String.raw`^\s*(?:\/\/|\/\*|#+)?[\s\x60*]*(?:file\s*:\s*)?${FILE}[\s\x60*:]*(?:\*\/)?\s*$`, 'iu');
const FENCE = /^\s*(?:\x60{3,}|~{3,})/;
const BARE = /^\s*(?:\x60{3,}|~{3,})\s*$/;
const LONG = 400; // letters: a line with more of them is no name of a file
const fits = (pattern, line) => (line && line.length < LONG ? pattern.exec(line) : null);

const clean = (answer) => String(answer ?? '').replace(/^\uFEFF/, '').replace(/[\u200B\u2060]/g, '').replace(/[\u00A0\u202F]/g, ' ').replace(/\r\n?/g, '\n');
const OWN = [HEAD, WORDS, SHARED];
const called = (name) => OWN.find((own) => own === name.toLowerCase()) || name.replace(/\.\w+$/, (end) => end.toLowerCase());
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** The line with the fence that ends a file, from this one on, or -1. (No code has such a line in it: in a text in `…` it would be the end of that.) */
function endOf(lines, from = 0) {
  for (let i = from; i < lines.length; i++) if (BARE.test(lines[i])) return i;
  return -1;
}
const textFrom = (lines) => (fits(COMMENT, lines[0]) ? lines.slice(1) : lines).join('\n').trimEnd();

/** With lines that have the names. */
function bySections(lines) {
  const sections = []; // { name, gone, body }; the last line has no name
  for (const line of lines) {
    const found = fits(MARK, line);
    if (found) sections.push({ name: found[2] && called(found[2]), gone: !!found[1], body: [] });
    else sections.at(-1)?.body.push(line);
  }
  const files = {};
  const gone = [];
  let last = null;
  let whole = false;
  for (const { name, gone: goes, body } of sections) {
    if (!name || goes) {
      whole = !name;
      if (goes) gone.push(name);
      continue;
    }
    const first = body.findIndex((line) => line.trim());
    const own = body.slice(first >= 0 && FENCE.test(body[first]) ? first + 1 : Math.max(first, 0));
    const end = endOf(own);
    // (What was said after the fence is no part of it, and the beginning of the next name isn't either.)
    const text = textFrom(end < 0 ? own.filter((line, i) => i < own.length - 1 || !/^=+[^=;]*$/.test(line)) : own.slice(0, end));
    if (text || !Object.hasOwn(files, name)) files[name] = text;
    last = name;
    whole = end >= 0;
  }
  return { files, gone: gone.filter((name) => !Object.hasOwn(files, name)), whole, last };
}

/** The files that are in one fence, each after a line with its name: [[name, text]], or nothing when it is only one. */
function severalIn(lines) {
  const at = lines.flatMap((line, i) => (fits(ALONE, line) ? [i] : []));
  if (at.length < 2 || lines.slice(0, at[0]).some((line) => line.trim())) return [];
  return at.map((from, i) => [called(fits(ALONE, lines[from])[1]), lines.slice(from + 1, at[i + 1]).join('\n').trim()]);
}
/** Without them: a fence for each file. */
function byFences(lines) {
  const files = {};
  const others = [];
  let last = null;
  let whole = true;
  for (let i = 0, above = ''; i < lines.length; i++) {
    if (!FENCE.test(lines[i])) {
      if (lines[i].trim()) above = lines[i];
      continue;
    }
    const [, name] = fits(ENDS, lines[i]) || fits(COMMENT, lines[i + 1]) || fits(ENDS, above) || fits(HEADING, above) || [];
    const end = endOf(lines, i + 1);
    const inner = lines.slice(i + 1, end < 0 ? undefined : end);
    const text = textFrom(inner);
    const several = severalIn(inner);
    whole = end >= 0;
    if (several.length) {
      Object.assign(files, Object.fromEntries(several));
      last = several.at(-1)[0];
    } else if (name) files[(last = called(name))] = text;
    else others.push(text);
    above = '';
    i = whole ? end : lines.length;
  }
  return { files, gone: [], whole, last, others };
}

/** All of them in one object: { "module.json": { … }, "main.js": "…" }, also under "files", or as a list of { name, content }. */
function byObject(text) {
  const at = text.search(/[{[]/);
  if (at < 0) return null;
  const { value, whole } = readLoosely(text, at);
  const all = value.files ?? value;
  const entries = Array.isArray(all) ? all.filter(isObject).map((one) => [one.name ?? one.path ?? one.file, one.content ?? one.text ?? one.code]) : Object.entries(isObject(all) ? all : {});
  const named = entries.flatMap(([key, v]) => {
    const [, name] = fits(ENDS, String(key)) || [];
    return name && v != null ? [[called(name), typeof v === 'string' ? v : JSON.stringify(v, null, 2)]] : [];
  });
  return named.length ? { files: Object.fromEntries(named), gone: [], whole, last: named.at(-1)[0] } : null;
}

/**
 * { files: { name: text }, gone, whole, cut, asked }. gone: the files that are to be deleted; whole: whether it came to its end, cut: the file in which it stops otherwise;
 * asked: it is the request that was pasted, and nothing else.
 */
export function filesIn(answer) {
  const all = clean(answer);
  // (Who copies all of a chat has the request in front of the answer.)
  const own = all.lastIndexOf(LAST);
  const text = own < 0 ? all : all.slice(own + LAST.length);
  const lines = text.split('\n').flatMap((line) => {
    const [, before, name, , after] = (!fits(MARK, line) && fits(INSIDE, line)) || [];
    return name ? [before, name, after].filter(Boolean) : [line];
  });
  let found = lines.some((line) => fits(MARK, line)) ? bySections(lines) : byFences(lines);
  if (!Object.keys(found.files).length && !found.gone.length) found = (found.others || []).concat(text).reduce((has, one) => has || byObject(one), null) || found;
  const { files, gone, whole, last } = found;
  const nothing = !Object.keys(files).length && !gone.length;
  return { files, gone, whole: whole && !nothing, cut: whole || nothing ? null : last, asked: own >= 0 && nothing };
}
