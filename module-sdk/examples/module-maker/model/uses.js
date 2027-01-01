// Which permissions a project needs, found by what is in it: people are asked for no more than that.
import { codeOf } from './logic.js';
import { kindOf, PLACES } from './catalogue.js';
import { QUOTED } from './inLogic.js';
import { partsOf } from './project.js';
import { namesIn, holes } from '../made/expr.js';

/** What in code needs which permission. (The guide shows the same.) */
export const NEEDS = [
  [/\bnotes\s*\.\s*(?:list|get)\b/, 'notes.read'],
  [/\bnotes\s*\.\s*(?:create|update|updateMany|change)\b/, 'notes.write'],
  [/\bblock\s*\.\s*update\b/, 'notes.write'],
  [/\blabels\s*\.\s*rename\b/, 'notes.write'],
  [/\blabels\s*\.\s*list\b/, 'labels.read'],
  [/\bstorage\s*\.\s*(?:get|entry|set|delete|list)\b|\bkept\s*\(|\bwhen\s*\.\s*newDay\b/, 'storage'],
  [/\buploads\s*\.\s*(?:add|again)\b/, 'uploads'],
  [/\bnotes\s*\.\s*onChange\b|\bwhen\s*\.\s*notesChange\b/, 'events'],
  [/\bwhen\s*\.\s*noteChange\b|\bnote\s*\(\s*\)/, 'notes.read'],
  [/\bpackages\s*\.\s*(?:offer|asked)\b/, 'packages'],
  [/\bgallery\s*\.\s*(?:list|get|take|share|remove|report)\b/, 'gallery'],
];
export const ORDER = ['notes.read', 'notes.write', 'labels.read', 'storage', 'uploads', 'events', 'packages', 'gallery'];

/** Code without its comments and the words in it, so that only what is done counts: notes?.list() too, and what is done inside `${…}`. */
export const bareCode = (code) => String(code || '').replace(QUOTED, (all) => (all[0] === '/' ? ' ' : all[0] === '`' ? all : "''")).replace(/\?\.(?!\d)/g, '.');
/** Whether its words say something about the note beside: toast('{note.title} was counted'). */
const saysNote = (code) => (String(code || '').match(QUOTED) || []).some((text) => text[0] !== '/' && holes(text).some((sum) => namesIn(sum).includes('note')));

/** All code of a project: [{ name, code }], the files too. */
export const allCode = (project) => [
  ...[...PLACES.flatMap(({ id }) => project.places[id]?.screens || []), 'shared'].map((name) => ({ name, code: codeOf(project, name).code })).filter(({ code }) => code.trim()),
  ...Object.entries(project.files).filter(([name]) => name.endsWith('.js')).map(([name, code]) => ({ name, code })),
];

/** The sums that stand in a part's properties, those in its words too. */
export const sumsOf = (part) => Object.entries(part.props || {}).flatMap(([, value]) => (typeof value === 'string' ? [value, ...holes(value)] : Array.isArray(value) ? value.flatMap((v) => holes(v)) : []));

/** { 'notes.read': [why, …] }: what is needed, and what for: the name of a part, a file, or '' for the data. */
export function needsOf(project) {
  const needs = {};
  const add = (permission, why) => (needs[permission] ||= []).includes(why) || needs[permission].push(why);
  for (const [name, { keep = 'person' }] of Object.entries(project.data)) {
    if (keep === 'person') add('storage', name);
    if (keep === 'block' && project.places.block) add('notes.write', name);
  }
  for (const part of partsOf(project)) {
    for (const permission of kindOf(part.type)?.needs || []) add(permission, part.name);
    if (sumsOf(part).some((sum) => namesIn(sum).includes('note')) && !project.data.note) add('notes.read', part.name);
  }
  for (const { name, code } of allCode(project)) {
    const plain = bareCode(code);
    for (const [pattern, permission] of NEEDS) if (pattern.test(plain)) add(permission, name);
    if (!project.data.note && saysNote(code)) add('notes.read', name);
  }
  for (const permission of project.asks) if (!needs[permission]) needs[permission] = [];
  return Object.fromEntries(ORDER.filter((p) => needs[p]).map((p) => [p, needs[p]]));
}
export const permissionsOf = (project) => Object.keys(needsOf(project));
