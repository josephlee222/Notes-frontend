// For the tests of this folder: answers in few words, and the real ones.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeIcons } from '../ui/icons/find.js';
import { filesIn, projectFrom } from './read.js';

export const ICONS = makeIcons();
/** An answer of a real model, or of the designer (water): what came for the wish of that name. */
export const answer = (name) => readFileSync(join(import.meta.dirname, `answers/${name}.txt`), 'utf8');
export const ANSWERS = { 'cards.haiku': {}, 'cards.sonnet': {}, 'packing.haiku': {}, 'pays.sonnet': { languages: ['en', 'ja'] }, 'poll.sonnet': { languages: ['zh-Hans'], places: ['block'] }, 'stats.haiku': { places: ['panel'] }, 'water.haiku': {}, 'water.sonnet': {}, water: {} };
export const read = (text, more) => {
  const { files, gone } = filesIn(text);
  return projectFrom(files, { icons: ICONS, gone, languages: ['en'], ...more });
};
export const readAnswer = (name) => read(answer(name), ANSWERS[name]);

const MODULE = { name: 'Books', summary: 'What I read', icon: 'MenuBook', color: '#1b7f4b', language: 'en', places: { page: ['main'] }, data: { books: { kind: 'records', fields: { title: 'text', done: 'yesno' } }, draft: { kind: 'text', keep: 'open' }, goal: { kind: 'number', start: 8 } } };
/** The files of a small module: parts of its only screen, its code, and what is different in module.json. */
export const files = (parts, code = '', more = {}) => ({ 'module.json': JSON.stringify({ ...MODULE, ...more, data: { ...MODULE.data, ...more.data } }), 'main.json': JSON.stringify({ title: 'Books', parts }), ...(code && { 'main.js': code }) });
/** What comes of them. */
export const made = (parts, code, more, options) => projectFrom(files(parts, code, more), { icons: ICONS, languages: ['en'], ...options });
