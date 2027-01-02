// @vitest-environment jsdom
// Is the guide right? It is compared with what there really is: every export, every function, every permission and error code, and its examples are read and, where that can
// be done without the app, worked out.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'acorn';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as sdk from '../../../notes-sdk.js';
import * as plainKit from '../../../kit/index.js';
import * as kit from '../made/kit.js';
import { FUNCTIONS } from '../made/functions.js';
import { compile } from '../made/expr.js';
import { BLOCKS } from '../blocks/catalogue.js';
import { scopeOf } from '../code/scope.js';
import { isGlobal } from '../code/names.js';
import { manifestProblems } from '../../../rules.mjs';
import { permissionLong, permissionShort } from '../../../../src/modules/custom/words.js';
import { CATALOGUE, PLACES } from '../model/catalogue.js';
import { isName } from '../model/names.js';
import { NEEDS, ORDER } from '../model/uses.js';
import { chapterOf, CHAPTERS, ENTRIES, entryOf } from './data/index.js';
import { usesOf, wholeOf } from './example.js';
import { piecesOf } from './highlight.js';
import { allGuideTexts, readable, textsIn } from './words.js';

const ROOT = join(import.meta.dirname, '../../../..');
const inCode = ENTRIES.filter((entry) => ['method', 'value', 'command'].includes(entry.kind));
const isCode = (piece) => piece.code && !piece.kind;
/** Every piece of JavaScript in the guide: { id, code }. */
const CODE = ENTRIES.flatMap((entry) => [...(entry.example ? [{ id: entry.id, code: entry.example, given: entry.given || [] }] : []), ...(entry.body || []).filter(isCode).map(({ code, given = [] }) => ({ id: `${entry.id} (body)`, code, given }))]);
const read = (code) => parse(code, { ecmaVersion: 'latest', sourceType: 'module', allowAwaitOutsideFunction: true });

beforeAll(() => vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-GB', 'en']));

describe('everything there is', () => {
  it('has an entry for every export of the SDK, of the plain kit and of what made modules import', () => {
    const names = new Set([sdk, plainKit, kit].flatMap((from) => Object.keys(from)));
    expect([...names].filter((name) => !inCode.some(({ id }) => id === name))).toEqual([]);
    expect(names.size).toBeGreaterThan(120);
  });
  it('has an entry for everything on their objects', () => {
    const missing = [];
    for (const name of ['notes', 'labels', 'storage', 'uploads', 'packages', 'permissions', 'block', 'bar', 'ui', 'when']) for (const member of Object.keys(kit[name])) if (!entryOf(`${name}.${member}`)) missing.push(`${name}.${member}`);
    for (const member of Object.getOwnPropertyNames(kit.part('x'))) if (!entryOf(`part.${member}`)) missing.push(`part.${member}`);
    expect(missing).toEqual([]);
  });
  it('tells of nothing that there isn\'t', () => {
    const wrong = [];
    for (const { id, code } of inCode) {
      const [top, member] = id.split('.');
      if (!(top in kit)) wrong.push(id);
      else if (member && !(member in (top === 'part' ? kit.part('x') : kit[top]))) wrong.push(id);
      // How it is written begins with its name, and says whether it is called and waited for.
      const own = member ? kit[top]?.[member] : kit[top];
      if (!new RegExp(`^(?:await )?${top}\\b`).test(code)) wrong.push(`${id}: ${code}`);
      if (top !== 'part' && typeof own === 'function' && !/^class/.test(own) !== code.includes('(')) wrong.push(`${id}: ${code}`);
    }
    expect(wrong).toEqual([]);
  });
  it('has the parts, the places and the functions of sums', () => {
    expect(CATALOGUE.filter(({ type }) => !entryOf(`parts.${type}`)?.example && type).map(({ type }) => type)).toEqual([]);
    expect(PLACES.filter(({ id, type }) => entryOf(`places.${id}`)?.code !== (id === 'page' ? 'page' : type)).map(({ id }) => id)).toEqual([]);
    const sums = ENTRIES.filter(({ chapter, kind, onlyCode, id }) => chapter === 'sums' && kind !== 'topic' && !onlyCode && id !== 'FUNCTIONS').map(({ id }) => id);
    expect(sums.sort()).toEqual(Object.keys(FUNCTIONS).sort());
  });
  it('says which permission each needs, as the maker finds them', () => {
    const wrong = [];
    for (const entry of inCode) {
      const call = entry.id.replace(/^(note|kept)$/, '$1()');
      const needs = NEEDS.filter(([pattern]) => pattern.test(call)).map(([, permission]) => permission);
      if (needs.join() !== [entry.permission || []].flat().join()) wrong.push(`${entry.id}: ${entry.permission} and not ${needs}`);
    }
    expect(wrong).toEqual([]);
    expect([...ORDER, 'webhooks', 'network'].filter((name) => !entryOf(`permission:${name}`))).toEqual([]);
  });
  it('quotes the window of the app in its own words, in every language', async () => {
    const quoted = ENTRIES.filter(({ says }) => says);
    const asked = (id) => ({ network: 'network:{host}', webhooks: 'webhooks:ids:{host}' })[id.slice('permission:'.length)] || id.slice('permission:'.length);
    expect(quoted.map(({ says }) => says)).toEqual(quoted.map(({ id }) => [permissionShort(asked(id)), permissionLong(asked(id))]));
    for (const id of ['ja', 'zh-Hans', 'zh-Hant']) {
      const own = (await import(`./texts-${id}.js`)).default;
      const app = JSON.parse(readFileSync(join(ROOT, `src/i18n/locales/${id}.json`), 'utf8'));
      expect(quoted.flatMap(({ says }) => says.map((text) => own[text]))).toEqual(quoted.flatMap(({ says }) => says.map((text) => app[text])));
    }
  });
  it('has every error code of the SDK, of the app and of the server', () => {
    const codes = new Set();
    const take = (file, pattern) => existsSync(file) && [...readFileSync(file, 'utf8').matchAll(pattern)].forEach(([, code]) => codes.add(code));
    take(join(ROOT, 'module-sdk/notes-sdk.js'), /NotesError\([^)]*?, '([a-z_]+)'\)/g);
    take(join(ROOT, 'src/modules/custom/bridge.js'), /code: '([a-z_]+)'/g);
    take(join(ROOT, 'src/modules/custom/useModuleFrame.js'), /code: '([a-z_]+)'/g);
    for (const name of ['rpc', 'storage']) take(join(ROOT, `../Notes-backend/app/modules/custom/${name}.py`), /\bcode="([a-z_]+)"/g);
    expect(codes.size).toBeGreaterThan(8);
    expect([...codes].filter((code) => !entryOf(`error:${code}`))).toEqual([]);
    expect(ENTRIES.flatMap(({ id, errors = [] }) => errors.filter(({ code }) => !entryOf(`error:${code}`)).map(({ code }) => `${id}: ${code}`))).toEqual([]);
  });
});

describe('how it hangs together', () => {
  it('has each id once, and chapters and entries apart', () => {
    const ids = [...CHAPTERS, ...ENTRIES].map(({ id }) => id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    expect(CHAPTERS.filter(({ id }) => !ENTRIES.some(({ chapter }) => chapter === id))).toEqual([]);
  });
  it('leads only to what is there', () => {
    const there = (id) => entryOf(id) || chapterOf(id);
    const wrong = [];
    for (const entry of ENTRIES) {
      for (const id of entry.see || []) if (!there(id) || id === entry.id) wrong.push(`${entry.id} -> ${id}`);
      for (const text of readable(entry)) for (const [, id] of text.matchAll(/\]\(([^)\s]+)\)/g)) if (!there(id)) wrong.push(`${entry.id}: (${id})`);
    }
    expect(wrong).toEqual([]);
  });
  it('is there for every block', () => {
    expect(BLOCKS.filter(({ guide }) => guide && !entryOf(guide) && !chapterOf(guide)).map(({ type, guide }) => `${type}: ${guide}`)).toEqual([]);
  });
  it('has what each kind of entry needs', () => {
    const wrong = [];
    for (const { id, kind, title, text, code, body, example, params = [], gives, permission, server, errors = [], auto } of ENTRIES) {
      if (kind === 'topic' && !(title && body?.length)) wrong.push(`${id}: no title or nothing to read`);
      if (kind !== 'topic' && !code) wrong.push(`${id}: no code`);
      if (typeof text !== 'string' || !(auto ? text : /[.?!:)]$/.test(text))) wrong.push(`${id}: ${text}`);
      if (['method', 'value', 'command'].includes(kind) && !example) wrong.push(`${id}: no example`);
      if (params.some((one) => !one.name || !one.type || !one.text)) wrong.push(`${id}: a param without words`);
      // All that is between the brackets is explained.
      const inside = /\((.*)\)/.exec(code)?.[1].replace(/[{}]/g, '').split(',').map((one) => one.trim()).filter(Boolean) || [];
      const names = params.flatMap((one) => [one.name, one.of]);
      if (!/^(?:part\.|places)/.test(id) && inside.some((name) => !names.includes(name))) wrong.push(`${id}: ${inside} and ${names}`);
      if (gives && !gives.type) wrong.push(`${id}: gives what?`);
      if (/^await/.test(code) && /^(?:notes|labels|storage|uploads)\./.test(id) && !(permission && (server || errors.length))) wrong.push(`${id}: asks the server`);
    }
    expect(wrong).toEqual([]);
  });
  it('is written in short, plain words', () => {
    const wrong = allGuideTexts().filter((text) => /—|\bplease\b|\bsimply\b|\bjust\b|’/i.test(text) || (text.match(/`/g)?.length || 0) % 2 || text !== text.trim());
    expect(wrong).toEqual([]);
    expect(ENTRIES.flatMap(({ body = [] }) => body).filter((piece) => typeof piece !== 'string' && !textsIn(piece).length && !piece.code)).toEqual([]);
  });
  it('hides its examples from the check of the words, which looks for t(\'…\')', () => {
    const files = readdirSync(join(import.meta.dirname, 'data')).map((name) => join(import.meta.dirname, 'data', name));
    expect(files.filter((file) => /\btn?\(\s*['"]/.test(readFileSync(file, 'utf8')))).toEqual([]);
  });
});

describe('the examples', () => {
  it('can be read, and use only what there is', () => {
    const wrong = [];
    for (const { id, code, given } of CODE) {
      let scope;
      try {
        scope = scopeOf(read(code));
      } catch (e) {
        wrong.push(`${id}: ${e.message}`);
        continue;
      }
      for (const { name } of scope.uses) if (!(name in kit) && !isGlobal(name) && !given.includes(name)) wrong.push(`${id}: ${name}`);
      // (Names that the browser has as well, such as name and screen, are easily meant to be one's own.)
      for (const { name } of scope.uses) if (['name', 'event', 'status', 'length', 'top', 'parent', 'self'].includes(name) && !(name in kit)) wrong.push(`${id}: ${name} is the browser's`);
    }
    expect(wrong).toEqual([]);
  });
  it('call parts, screens and data what the maker lets them be called', () => {
    const NAMED = [/when\.(?:pressed|edited|changes|opens)\('([^']+)'/g, /\b(?:part|go|reset)\('([^']+)'/g, /\bdata\.([\w$]+)/g];
    expect(CODE.flatMap(({ id, code }) => NAMED.flatMap((named) => [...code.matchAll(named)].filter(([, name]) => !isName(name)).map(([, name]) => `${id}: ${name}`)))).toEqual([]);
  });
  it('use methods that there are', () => {
    const wrong = [];
    for (const { id, code } of CODE) {
      for (const [, top, member] of code.matchAll(/(?<![\w$.'])(notes|labels|storage|uploads|packages|permissions|block|bar|ui|when|part\([^)]*\))\.(\w+)/g)) {
        if (!entryOf(`${top.replace(/\(.*/, '')}.${member}`) && !scopeOf(read(code)).made.has(top)) wrong.push(`${id}: ${top}.${member}`);
      }
    }
    expect(wrong).toEqual([]);
  });
  it('get the import line they need', () => {
    const wrong = [];
    for (const { id, code } of CODE) {
      const { uses } = scopeOf(read(code));
      const want = [...new Set(uses.map(({ name }) => name).filter((name) => name in kit))].sort();
      const got = usesOf(code).sort();
      if (want.join() !== got.join()) wrong.push(`${id}: ${want} and not ${got}`);
      read(wholeOf(code));
    }
    expect(wrong).toEqual([]);
  });
  it('give what they say', () => {
    const wrong = [];
    for (const { id, tries, onlySums } of ENTRIES) {
      for (const [code, out] of tries || []) {
        if (out == null) continue;
        const names = onlySums ? [] : usesOf(code);
        const got = onlySums ? compile(code).run(() => undefined) : new Function(...names, `return (${code})`)(...names.map((name) => kit[name]));
        if (JSON.stringify(got) !== JSON.stringify(out)) wrong.push(`${id}: ${code} gives ${JSON.stringify(got)} and not ${JSON.stringify(out)}`);
        // In a sum, too, when it can be written there.
        const sum = entryOf(id).chapter === 'sums' && !entryOf(id).onlyCode && !compile(code).error;
        if (sum && !/data\./.test(code) && JSON.stringify(compile(code).run(() => undefined)) !== JSON.stringify(out)) wrong.push(`${id}: ${code} is something else in a sum`);
      }
    }
    expect(wrong).toEqual([]);
  });
  it('have sums that can be read', () => {
    const sums = entryOf('sums-in-texts').body.filter((piece) => piece.table).flatMap((piece) => piece.table.rows.map(([one]) => one.slice(1, -1)));
    expect(sums.filter((sum) => compile(sum.replace(/^\{|\}$/g, '')).error)).toEqual([]);
    expect(sums.length).toBeGreaterThan(8);
  });
  it('have JSON that is right, and a module.json that can be installed', () => {
    const json = ENTRIES.flatMap(({ id, body = [] }) => body.filter((piece) => piece.kind === 'json').map(({ code }) => ({ id, code })));
    expect(json.length).toBeGreaterThan(12);
    for (const { id, code } of json) expect(() => JSON.parse(/^\s*[{[]/.test(code) ? code : `{${code}}`), id).not.toThrow();
    const whole = JSON.parse(entryOf('manifest').body.find((piece) => piece.code).code);
    expect(manifestProblems(whole, ['page.html', 'icon.svg'])).toEqual([]);
    const fields = ENTRIES.filter(({ chapter, kind }) => chapter === 'module-json' && kind === 'field').map(({ code }) => code);
    for (const name of Object.keys(whole)) expect(fields.some((field) => name === field || name.endsWith(field)), name).toBe(true);
  });
  it('are shown whole in colours', () => {
    for (const { code } of CODE) expect(piecesOf(code).map(({ text }) => text).join('')).toBe(code);
  });
});
