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
    expect(await openFile(await makeZip(pack(water())))).toEqual({ project: water(), missing: [] });
  });
  it('finds it in a folder, too', async () => {
    const files = new Map([...pack(water())].map(([path, body]) => [`water-1.0.0/${path}`, body]));
    expect((await openFile(await makeZip(files))).project).toEqual(water());
  });
  it('opens the project alone, and says which pictures are missing', async () => {
    const { project, missing } = await openFile(bytes(sourceFile(water())));
    expect(project).toEqual({ ...water(), pictures: {} });
    expect(missing).toEqual(['cat.webp', 'logo.png']);
    expect((await openFile(bytes(JSON.stringify(water())))).project).toEqual(water());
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
