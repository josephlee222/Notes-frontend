import { describe, expect, it } from 'vitest';
import { makeZip } from '../../../zip.mjs';
import { packageFiles, sourceFile } from '../model/generate.js';
import { addData, addPlace, FORMAT, newPart, newProject, putPart, setLogic, setPicture } from '../model/project.js';
import { openFile } from './openFile.js';

const bytes = (text) => new TextEncoder().encode(text);
const CAT = `data:image/webp;base64,${btoa('RIFF\0\u00ff\u0080 a cat')}`;
const LOGO = `data:image/png;base64,${btoa('\u0089PNG a logo')}`;
function water() {
  let p = newProject({ name: '水 Water', summary: 'Count glasses', color: '#1b7f4b', icon: { name: 'LocalDrink', d: 'M3 2l2 18z' }, network: ['https://example.com'] });
  ({ project: p } = addData(p, 'glasses', { kind: 'number', daily: true }));
  p = addPlace(p, 'block');
  p = putPart(p, newPart(p, 'picture', { from: 'pictures/cat.webp' }), { screen: 'main' });
  p = setLogic(p, 'main', { use: 'code', text: "when.opens('main', () => {});\n" });
  p = setPicture(setPicture(p, 'cat.webp', CAT), 'logo.png', LOGO);
  return { ...p, words: { ja: { 'Count glasses': 'グラスを数える' } }, files: { 'week.js': 'export const week = 7;\n' } };
}
const pack = (p, more) => packageFiles(p, { kit: 'export {};', styles: '', ...more });
const why = (bytes) => openFile(bytes).then(() => 'fine', (e) => [e.why, e.called].filter(Boolean).join(' '));

describe('opening a file', () => {
  it('gives the project that was packed, with its pictures', async () => {
    expect(await openFile(await makeZip(pack(water())))).toEqual({ project: water(), missing: [], packed: true });
  });
  it('finds it in a folder, too', async () => {
    const files = new Map([...pack(water())].map(([path, body]) => [`water-1.0.0/${path}`, body]));
    expect((await openFile(await makeZip(files))).project).toEqual(water());
  });
  it('opens the project alone, and says which pictures are missing', async () => {
    const { project, missing, packed } = await openFile(bytes(sourceFile(water())));
    expect(packed).toBe(false);
    expect(project).toEqual({ ...water(), pictures: {} });
    expect(missing).toEqual(['cat.webp', 'logo.png']);
    expect((await openFile(bytes(JSON.stringify(water())))).project).toEqual(water());
  });
  it('takes nothing harmful out of one that somebody worked on', async () => {
    const files = pack(water());
    const maker = JSON.parse(new TextDecoder().decode(files.get('maker.json')));
    const evil = { ...maker, pictures: ['cat.webp', '../../cat.webp', '__proto__', 'constructor', 7, 'x.exe', 'none.png'], files: { ...maker.files, '../up.js': 'x', 'kit.js': 'x', 'a/b.js': 'x' }, icon: 'x', places: { page: { screens: ['main', 'main', '../x', 'constructor'] } } };
    files.set('maker.json', bytes(JSON.stringify(evil).replace('"color"', '"__proto__":{"color":"x"},"color"')));
    files.set('pictures/../../cat.webp', bytes('x')).set('../../etc/passwd', bytes('x')).set('pictures/x.exe', bytes('MZ')).set('__proto__', bytes('x'));
    const { project, missing } = await openFile(await makeZip(files));
    expect(Object.keys(project.pictures)).toEqual(['cat.webp']);
    expect(missing).toEqual(['__proto__', 'constructor', 'x.exe', 'none.png']);
    expect(Object.keys(project.files)).toEqual(['week.js']);
    expect([project.icon, project.places.page.screens, project.color, Object.getPrototypeOf(project)]).toEqual([null, ['main'], water().color, Object.prototype]);
  });
  it('that is damaged says so, and never hangs or gives half of it', async () => {
    const zip = await makeZip(pack(water()));
    for (let seed = 1; seed < 150; seed++) {
      const bad = zip.slice(0, seed % 3 ? zip.length : (seed * 7919) % zip.length);
      for (let i = 0; i < 1 + (seed % 4); i++) if (bad.length) bad[(seed * 104729 + i * 7907) % bad.length] ^= 1 << (seed % 8);
      const found = await openFile(bad).catch((e) => e);
      if (found instanceof Error) expect(['unreadable', 'empty', 'foreign'], `seed ${seed}: ${found.message}`).toContain(found.why);
      else expect(found.project).toMatchObject({ name: water().name, screens: water().screens });
    }
    // (Written down as it is: no function could go through it to do so.)
    const deep = `${'{"type":"not","inputs":{"A":{"block":'.repeat(20000)}{"type":"log"}${'}}}'.repeat(20000)}`;
    const project = JSON.stringify({ ...water(), logic: { main: { use: 'blocks', text: '', blocks: { blocks: { blocks: [7] } } } } });
    expect(await why(bytes(project.replace('[7]', `[${deep}]`)))).toBe('unreadable');
  });
  it('says what is wrong with others', async () => {
    expect(await why(await makeZip(pack(water(), { source: false })))).toBe('foreign 水 Water');
    expect(await why(await makeZip(new Map([['a.txt', bytes('a')]])))).toBe('empty');
    expect(await why(bytes('{"a":1}'))).toBe('empty');
    expect(await why(bytes('[]'))).toBe('empty');
    expect(await why(bytes('null'))).toBe('empty');
    expect(await why(bytes('{"id":"kanban","name":"Kanban","hostApi":2}'))).toBe('foreign Kanban');
    expect(await why(bytes('not JSON'))).toBe('unreadable');
    expect(await why(new Uint8Array())).toBe('unreadable');
    expect(await why(bytes('PK and then nothing'))).toBe('unreadable');
    expect(await why(bytes(JSON.stringify({ ...water(), format: FORMAT + 1 })))).toBe('newer');
  });
});
