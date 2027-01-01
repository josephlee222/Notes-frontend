// The same module however an answer brings it: what people copy out of an AI app is never quite what was asked for.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { filesIn } from './filesIn.js';
import { LAST, written } from './format.js';

const WATER = readFileSync(join(import.meta.dirname, 'answers/water.txt'), 'utf8');
const { files: FILES } = filesIn(WATER);
const NAMES = ['module.json', 'main.json', 'main.js', 'settings.json', 'settings.js'];
const kind = (name) => (name.endsWith('.js') ? 'js' : 'json');
const each = (fn) => Object.entries(FILES).map(([name, text]) => fn(name, text)).join('\n\n');
const same = (answer) => {
  const { files, whole, cut } = filesIn(answer);
  expect(files).toEqual(FILES);
  expect([whole, cut]).toEqual([true, null]);
};

describe('files in an answer', () => {
  it('come as they were asked for', () => {
    expect(Object.keys(FILES)).toEqual(NAMES);
    expect(JSON.parse(FILES['module.json']).name).toBe('Water');
    expect(FILES['main.js']).toMatch(/^when\.pressed\('/);
    expect(filesIn(WATER)).toMatchObject({ whole: true, cut: null, gone: [], asked: false });
    same(written(FILES));
  });
  it('come with talk around them', () => {
    same(`Here is your module!\n\n${WATER}\n\nIt counts your glasses. Would you like me to add a reminder?`);
    // (Without the last line, but with the end of the fence.)
    same(`\`\`\`\n${written(FILES).replace('\n=== end ===', '')}\n\`\`\`\nLet me know if \`main.js\` needs more.`);
  });
  it('come with a fence each', () => {
    same(each((name, text) => `**${name}**\n\`\`\`${kind(name)}\n${text}\n\`\`\``));
    same(each((name, text) => `### \`${name}\`: what it says\n\n\`\`\`${kind(name)}\n${text}\n\`\`\``));
    same(each((name, text) => `File: src/${name}\n\`\`\`${kind(name)}\n${text}\n\`\`\``));
    same(each((name, text) => `\`\`\`${kind(name)} ${name}\n${text}\n\`\`\``));
    same(each((name, text) => `\`\`\`${kind(name)}\n// ${name}\n${text}\n\`\`\``));
    same(`${each((name, text) => `=== ${name} ===\n\`\`\`${kind(name)}\n${text}\n\`\`\``)}\n=== end ===`);
    same(each((name, text) => `=== ${name} ===\n\`\`\`${kind(name)}\n${text}\n\`\`\``));
  });
  it('come all in one fence, each after its name', () => {
    for (const head of ['// NAME', '**NAME**', '### NAME', '`NAME`:', '/* File: NAME */', 'NAME']) same(`Here it is:\n\`\`\`js\n${each((name, text) => `${head.replace('NAME', name)}\n${text}`)}\n\`\`\`\nHave fun!`);
    // (One of them is the file itself, and one in the middle says something about another.)
    const code = "// main.js\nlet a;\n\n// settings.js\nlet b;";
    expect(filesIn(`**main.js**\n\`\`\`js\nlet n;\n${code}\n\`\`\``).files).toEqual({ 'main.js': `let n;\n${code}` });
    expect(filesIn(`\`\`\`js\n${code.split('\n\n')[0]}\n\`\`\``).files).toEqual({ 'main.js': 'let a;' });
    expect(filesIn(`\`\`\`js\n${code}`)).toMatchObject({ files: { 'main.js': 'let a;', 'settings.js': 'let b;' }, whole: false, cut: 'settings.js' });
  });
  it('come as a page that was copied', () => {
    same(written(FILES).replaceAll('\n', '\r\n').replaceAll('  ', '\u00a0 '));
    same(each((name, text) => `**=== ${name} ===**\n\n${text}`) + '\n\n**=== end ===**');
    // (Ends of lines that were lost beside the names.)
    same(written(FILES).replace(/\n(=== [\w.]+ ===)\n/g, '$1'));
  });
  it('come as one JSON', () => {
    const all = Object.fromEntries(Object.entries(FILES).map(([name, text]) => [name, name.endsWith('.js') ? text : JSON.parse(text)]));
    const parsed = (answer) => Object.fromEntries(Object.entries(filesIn(answer).files).map(([name, text]) => [name, name.endsWith('.js') ? text : JSON.parse(text)]));
    expect(parsed(JSON.stringify(all))).toEqual(all);
    expect(parsed(`Here:\n\`\`\`json\n${JSON.stringify({ files: all }, null, 2)}\n\`\`\``)).toEqual(all);
    expect(parsed(JSON.stringify({ files: Object.entries(FILES).map(([path, content]) => ({ path, content })) }))).toEqual(all);
  });
  it('are laid over each other when there are several answers', () => {
    const { files, gone, whole } = filesIn(`${WATER}\n\nThen only what changes:\n\n=== delete settings.json ===\n=== settings.js ===\n\n=== main.js ===\nwhen.opens(() => {});\n=== end ===`);
    expect(files['main.js']).toBe('when.opens(() => {});');
    // (Nothing under a name doesn't empty the file that came before.)
    expect(files['settings.js']).toBe(FILES['settings.js']);
    expect([gone, whole]).toEqual([[], true]);
    expect(filesIn('=== delete old.json ===\n=== delete old.js ===\n=== end ===')).toMatchObject({ files: {}, gone: ['old.json', 'old.js'], whole: true });
  });
});

describe('an answer that isn\'t all there', () => {
  it('says in which file it stops', () => {
    const at = WATER.indexOf('=== settings.json ===');
    expect(filesIn(WATER.slice(0, at + 80))).toMatchObject({ whole: false, cut: 'settings.json' });
    expect(filesIn(WATER.slice(0, at + 8))).toMatchObject({ whole: false, cut: 'main.js', files: { 'main.js': FILES['main.js'] } });
    const fences = each((name, text) => `**${name}**\n\`\`\`${kind(name)}\n${text}\n\`\`\``);
    expect(filesIn(fences.slice(0, fences.lastIndexOf('when.')))).toMatchObject({ whole: false, cut: 'settings.js' });
    // (In one JSON it is the last file that is all there.)
    expect(filesIn(JSON.stringify(FILES).slice(0, 900))).toMatchObject({ whole: false, cut: 'module.json' });
  });
  it('is none when it is the request', () => {
    const request = `Make a small app.\n\n=== module.json ===\n{ "name": "Shopping" }\n=== end ===\n\n${LAST}`;
    expect(filesIn(request)).toEqual({ files: {}, gone: [], whole: false, cut: null, asked: true });
    expect(filesIn(request.replaceAll(' ', '\u00a0')).asked).toBe(true);
    // (All of a chat, from its beginning.)
    same(`${request}\n\n${WATER}`);
  });
  it('is none when there are no files', () => {
    for (const nothing of ['', null, undefined, 'Sorry, I can\'t help with that.', '{ "a": 1 }', '```\nnpm install\n```', '[', '===', '=== ===', '{'.repeat(5000), '`'.repeat(5000), '\n'.repeat(100000)]) expect(filesIn(nothing)).toEqual({ files: {}, gone: [], whole: false, cut: null, asked: false });
  });
  it('is read at once, however long', () => {
    const before = performance.now();
    filesIn(`=== main.js ===\n${'a '.repeat(200000)}\n${'```\n'.repeat(20000)}${'  *'.repeat(100000)}\n${' '.repeat(300000)}x`);
    filesIn(`${'x/'.repeat(100)}${'main.js '.repeat(40)}\n`.repeat(2000));
    filesIn('```js\nx\n```\n'.repeat(20000));
    expect(performance.now() - before).toBeLessThan(3000);
  });
});
