// What can go on here: the list that opens while someone types. From the guide (what kit.js has), from the project (parts, screens, data) and from the code itself.
//
//   completionsAt({ code, pos, where, explicit, project, name, guide }) -> { from, options, pattern } or null
//     where     'text', 'comment' or '' (what the place is in)
//     explicit  it was asked for (Ctrl+Space), not only typed
//   An option: { label, detail?, kind, insert?: a snippet, text?: the plain text that goes in, import?: [name, './kit.js'], entry?: of the guide, boost? }
//     kind      'call', 'value', 'part', 'screen', 'data', 'field', 'word', 'text' or 'file'
import { t } from '../../../kit/texts.js';
import { canDo, canHappen, EVENTS, kindOf, KINDS, propsOf, tileOf } from '../model/catalogue.js';
import { allParts, partsOf } from '../model/project.js';
import { textsOf } from '../model/words.js';
import { importedNames } from './imports.js';
import { makeTypes, objectAt, withoutComments } from './known.js';
import { KEYWORDS, MEMBERS } from './language.js';
import { indexOf, ownFunctions } from './names.js';

const IDENT = /[\p{L}_$][\p{L}\p{N}_$]*$/u;
const PLAIN = /^[\p{L}\p{N}_$]*$/u;
const IN_TEXT = /^[^'"`\n]*$/;
const Q = `\\(\\s*(['"\`])([^'"\`\\n]*)$`;

const kindName = (kind) => t(KINDS.find((k) => k.kind === kind)?.name || '');
/** What a part is, in a few words: Button “Add”. */
export function partWords(part) {
  const words = part.label || part.props?.text || part.props?.label || '';
  const name = part.type ? t(tileOf(part).name) : t('Button in the app bar');
  return words ? t('{kind} “{words}”', { kind: name, words }) : name;
}
const unique = (options) => [...new Map(options.map((o) => [o.label, o])).values()];

/** What comes with the names of commands that take a function: the name, then what goes into the brackets. */
const TEMPLATES = {
  'when.pressed': "pressed('${}', () => {\n  ${}\n});",
  'when.edited': "edited('${}', (value) => {\n  ${}\n});",
  'when.done': "done('${}', () => {\n  ${}\n});",
  'when.moved': "moved('${}', (item, column, before) => {\n  ${}\n});",
  'when.changes': "changes('${}', (now, before) => {\n  ${}\n});",
  'when.opens': 'opens(() => {\n  ${}\n});',
  'when.newDay': 'newDay(() => {\n  ${}\n});',
  'when.every': 'every(${1:60}, () => {\n  ${2}\n});',
  'when.notesChange': 'notesChange((changes) => {\n  ${}\n});',
  'when.noteChange': 'noteChange((note) => {\n  ${}\n});',
  part: "part('${}')",
  go: "go('${}')",
  reset: "reset('${}')",
  toast: "toast('${}')",
  t: 't(\'${}\')', // (written so that the test of the translations doesn't take it for a text)
};
/** What goes in for a command of the guide. */
function callOf(entry, name) {
  if (TEMPLATES[entry.id]) return TEMPLATES[entry.id];
  const needs = entry.params?.length || /\(\s*[^)\s]/.test((entry.code || '').slice((entry.code || '').lastIndexOf(name) + name.length));
  if (!needs) return `${name}()`;
  const [first] = entry.params || [];
  // (An object is what most commands of the SDK take.)
  return first?.of && !/options|query/.test(first.of) ? `${name}({ \${} })` : `${name}(\${})`;
}
/** What most code is made of comes first. */
const OFTEN = new Set(['data', 'when', 'toast', 'part', 'go', 'notes', 'ask', 'confirm']);
const isValue = (entry) => entry.kind === 'value' || (entry.code && !entry.code.includes('('));
const fromEntry = (entry, label) => ({ label, kind: isValue(entry) ? 'value' : 'call', entry, ...(!isValue(entry) && { insert: callOf(entry, label) }) });
const member = ([label, called, about, inside]) => ({ label, detail: t(about), kind: called ? 'call' : 'value', ...(called && { insert: inside === null ? `${label}()` : `${label}(${inside ?? '${}'})` }) });

export function completionsAt({ code: written, pos, where = '', explicit = false, project, name, guide }) {
  if (where === 'comment') return null;
  const code = withoutComments(written);
  const index = indexOf(guide);
  const head = code.slice(Math.max(0, pos - 4000), pos);
  const line = head.slice(head.lastIndexOf('\n') + 1);
  const give = (typed, options, pattern = PLAIN) => (options.length ? { from: pos - typed.length, options, pattern } : null);

  // ---- In a text: names of parts, screens, data and files
  const inText = (before) => new RegExp(before + Q, 'u').exec(line);
  let m;
  const parts = () => [...Object.entries(project.screens)].flatMap(([screen, { parts: all, bar }]) => [...allParts(all), ...bar].map((part) => ({ part, screen })));
  const partOptions = (fits) => parts().filter(({ part }) => fits(part)).map(({ part, screen }) => ({ label: part.name, detail: partWords(part), kind: 'part', boost: screen === name ? 1 : 0 }));
  if ((m = inText('\\bpart'))) return give(m[2], partOptions(() => true), IN_TEXT);
  for (const event of Object.keys(EVENTS)) if ((m = inText(`\\bwhen\\s*\\.\\s*${event}`))) return give(m[2], partOptions((p) => canHappen(p.type, event)), IN_TEXT);
  if ((m = inText('\\b(?:go|when\\s*\\.\\s*opens)'))) return give(m[2], Object.entries(project.screens).map(([id, s]) => ({ label: id, detail: s.title || t('Screen'), kind: 'screen' })), IN_TEXT);
  const dataOptions = () => Object.entries(project.data).map(([id, d]) => ({ label: id, detail: kindName(d.kind), kind: 'data' }));
  if ((m = inText('\\b(?:reset|when\\s*\\.\\s*changes)')) || (m = /\bdata\s*\[\s*(['"`])([^'"`\n]*)$/.exec(line))) return give(m[2], dataOptions(), IN_TEXT);
  if ((m = /^\s*(?:import|export)\b[^'"]*(['"])([^'"\n]*)$/.exec(line))) return give(m[2], filesFor(project, name), IN_TEXT);
  if ((m = /\bpart\(\s*(['"])([^'"]*)\1\s*\)\s*\.\s*set\(\s*\{(?:[^{}]*,)?\s*([\w$]+)\s*:\s*(['"`])([^'"`\n]*)$/.exec(head))) {
    const part = partsOf(project).find((p) => p.name === m[2]);
    const prop = part && propsOf(part.type).find((p) => p.key === m[3]);
    return prop?.options ? give(m[5], prop.options.map((o) => ({ label: o.value, detail: t(o.name), kind: 'text' })), IN_TEXT) : null;
  }
  if ((m = /\b(?:where|sorted|sum|average|count|find)\(\s*(data\s*\.\s*[\p{L}\p{N}_$]+)\s*,\s*(['"`])([^'"`\n]*)$/u.exec(line))) {
    const fields = makeTypes({ project, index })(m[1], m[1].length)?.of?.fields;
    return fields ? give(m[3], fieldOptions(fields), IN_TEXT) : null;
  }
  if ((m = inText('\\b(?:t|toast|confirm|ask|tell|choose)'))) {
    // (While a text is being written only one that goes on in the same way.)
    const typed = m[2];
    if (!explicit && typed.length < 2) return null;
    const now = typed + /^[^'"`\n]*/.exec(code.slice(pos, pos + 500))[0]; // (what is being written is a text of the module already)
    const texts = textsOf(project).map(({ text }) => text).filter((text) => text !== typed && text !== now && !/['"`\n\\]/.test(text) && text.toLowerCase().startsWith(typed.toLowerCase()));
    return give(typed, texts.slice(0, 50).map((text) => ({ label: text, kind: 'text', detail: t('A text of this module') })), IN_TEXT);
  }
  if (where === 'text') return null;

  // ---- What an import brings in
  if ((m = /^\s*(?:import|export)\s*\{([^}]*)$/.exec(line))) {
    const typed = IDENT.exec(m[1])?.[0] || '';
    const rest = code.slice(pos, pos + 2000);
    const source = /^[^}\n]*\}\s*from\s*['"]([^'"]*)/.exec(rest)?.[1] ?? './kit.js';
    const has = new Set([...`${m[1]},${/^[^}]*/.exec(rest)[0]}`.matchAll(/[\p{L}\p{N}_$]+/gu)].map(([one]) => one));
    has.delete(typed);
    const names = source === './kit.js' ? [...(index?.tops || [])].map(([label, entry]) => ({ label, entry, kind: entry && isValue(entry) ? 'value' : 'call' })) : [...ownFunctions(project, name)].filter(([, from]) => from === source).map(([label]) => ({ label, kind: 'call' }));
    return give(typed, names.filter(({ label }) => !has.has(label)));
  }

  // ---- After a dot
  const typed = IDENT.exec(line)?.[0] || '';
  const before = head.slice(0, head.length - typed.length).trimEnd();
  if (/\d\.$/.test(before) && !/[\p{L}_$][\p{L}\p{N}_$]*\.$/u.test(before)) return null;
  if (before.endsWith('.') && !before.endsWith('..')) {
    const end = pos - head.length + before.length - (before.endsWith('?.') ? 2 : 1);
    const type = makeTypes({ project, index })(code, end);
    // (`notes.create` taken over brings in `notes` too, when somebody wrote that out by hand.)
    const root = /(?:^|[^.\p{L}\p{N}_$])([\p{L}_$][\p{L}\p{N}_$]*)\s*\??\.$/u.exec(before)?.[1];
    const isMissing = (type?.is === 'kit' || type?.is === 'data') && root && (root === 'data' || index?.tops?.has(root)) && !importedNames(code).has(root) && !localNames(code, end).includes(root);
    return give(typed, membersOf(type, { project, index, dataOptions }).map((one) => (isMissing ? { ...one, import: [root, './kit.js'] } : one)));
  }
  if (/[\p{N}]$/u.test(before) && !typed) return null;

  // ---- A key of an object that is passed
  const around = objectAt(code, pos - typed.length);
  const keys = around && keysFor(around, { project, index, code });
  if (keys?.length) return give(typed, keys.filter((k) => !around.keys.includes(k.label)).map((k) => ({ ...k, text: `${k.label}: ` })));

  // ---- A name
  if (!typed && !explicit) return null;
  if (/\b(?:const|let|var|function|class|async\s+function)$/.test(before)) return null;
  const has = importedNames(code);
  const kit = [...(index?.tops || [])].map(([label, entry]) => ({ ...(entry ? fromEntry(entry, label) : { label, kind: 'value' }), ...(OFTEN.has(label) && { boost: 2 }), ...(!has.has(label) && { import: [label, './kit.js'] }) }));
  const own = [...ownFunctions(project, name)].map(([label, from]) => ({ label, kind: 'call', detail: from.slice(2), insert: `${label}(\${})`, boost: 1, ...(!has.has(label) && { import: [label, from] }) }));
  const locals = localNames(code, pos - typed.length).map((label) => ({ label, kind: 'value', detail: t('In this file'), boost: 3 }));
  const data = dataOptions().map((o) => ({ ...o, detail: t('In the data: {kind}', { kind: o.detail }), text: `data.${o.label}`, ...(!has.has('data') && { import: ['data', './kit.js'] }) }));
  const words = KEYWORDS.map(([label, about, insert]) => ({ label, kind: 'word', detail: t(about), ...(insert && { insert }), boost: 1 }));
  return give(typed, unique([...kit.filter(({ label }) => !has.has(label) || has.get(label) === './kit.js'), ...own, ...words, ...data, ...locals].reverse()).reverse());
}

const fieldOptions = (fields) => Object.values(fields).map((f) => ({ label: f.name, detail: f.kind ? kindName(f.kind) : undefined, about: f, kind: 'field' }));
function membersOf(type, { project, index, dataOptions }) {
  if (!type) return [];
  if (type.is === 'data') return dataOptions();
  if (type.is === 'thing') return fieldOptions(type.fields);
  if (type.is === 'kit') return (index.members.get(type.name) || []).map(({ name, entry }) => fromEntry(entry, name));
  if (type.is === 'part') {
    const part = partsOf(project).find((p) => p.name === type.name);
    return (index?.members.get('part()') || []).filter(({ name }) => !part || (name === 'value' ? kindOf(part.type)?.valued : canDo(part.type, name))).map(({ name, entry }) => fromEntry(entry, name));
  }
  if (type.is === 'language') return MEMBERS[type.name].map(member);
  return (MEMBERS[type.is] || []).map(member);
}

/** The names that an object may have here: what a command takes, the fields of a list of the data, the properties of a part. */
function keysFor({ chain, callee, end, place }, { project, index, code }) {
  const [root, second] = chain;
  const last = chain.at(-1);
  if (root.name === 'part' && last.name === 'set') {
    const name = /^\s*(['"`])(.*)\1\s*$/.exec(root.args || '')?.[2];
    const part = partsOf(project).find((p) => p.name === name);
    return part && propsOf(part.type).filter((p) => p.key !== 'grow').map((p) => ({ label: p.key, detail: t(p.name), kind: 'field' }));
  }
  if (root.name === 'data' && second && /^(?:push|unshift)$/.test(last.name)) {
    const fields = project.data[second.name]?.fields;
    return fields && Object.entries(fields).map(([label, f]) => ({ label, detail: kindName(f.kind), kind: 'field' }));
  }
  const entry = index?.entries.get(callee);
  if (!entry?.params) return null;
  // (The params of an object say what it is called: of.)
  const given = [...new Set(entry.params.map((p) => p.of || p.name))];
  const inside = entry.params.filter((p) => p.of && p.of === given[place]);
  return code[end] === '(' ? inside.map((p) => ({ label: p.name, about: p, kind: 'field' })) : null;
}

/** The files that this one can import, the kit first. */
function filesFor(project, name) {
  const files = ['kit.js', ...(name === 'shared' || !project.logic.shared ? [] : ['shared.js']), ...Object.keys(project.files).filter((f) => f.endsWith('.js') && f !== name)];
  return files.map((f) => ({ label: `./${f}`, kind: 'file', detail: f === 'kit.js' ? t('Everything that modules can do') : undefined }));
}

/** Names that the file makes before this place, or functions anywhere in it. */
function localNames(code, pos) {
  const names = new Set();
  const add = (text) => [...text.matchAll(/(?:^|[,{[(\s])(?:\.\.\.)?([\p{L}_$][\p{L}\p{N}_$]*)(?=\s*(?:[,}\])=]|$))/gu)].forEach(([, one]) => names.add(one));
  for (const [, one] of code.matchAll(/\b(?:function\*?|class)\s+([\p{L}_$][\p{L}\p{N}_$]*)/gu)) names.add(one);
  const before = code.slice(0, pos);
  for (const [, one] of before.matchAll(/\b(?:const|let|var)\s+(\{[^}]*\}|\[[^\]]*\]|[\p{L}_$][\p{L}\p{N}_$]*)/gu)) add(one);
  // (What a function takes, only in the piece of code that this place is in.)
  const piece = before.slice(Math.max(before.lastIndexOf('\n}'), 0));
  // (Only from where a word begins: a picture that was pasted in is a word of a hundred thousand letters.)
  for (const [, list, one] of piece.matchAll(/\(([^()]*)\)\s*(?:=>|\{)|(?<![\p{L}\p{N}_$])([\p{L}_$][\p{L}\p{N}_$]*)\s*=>/gu)) add(list ?? one);
  for (const word of ['if', 'for', 'while', 'switch', 'catch']) names.delete(word);
  return [...names];
}
