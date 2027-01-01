import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildAlone } from '../../../build.mjs';
import { readZip } from '../../../zip.mjs';
import { check } from '../../../rules.mjs';
import { openFile } from '../home/openFile.js';
import { addData, addPlace, newPart, newProject, putPart, setFields, setFile, setLogic, setPicture } from '../model/project.js';
import { withMadeUp } from '../model/testing.js';
import { buildPackage, zipName } from './build.js';
import { kitFiles, needsAll } from './kitFiles.js';

const kit = { kit: 'export const start = () => {};\n', styles: 'body { margin: 0 }\n' };
const DOT = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
/** One with all that can be in a package: every place, data, words, code, a file, a picture and an icon. */
function full() {
  let p = newProject({ name: 'Water tracker', id: 'water', version: '1.3.0', summary: 'Counts glasses', icon: { name: 'Water', d: 'M12 2 L20 20 H4 Z' }, languages: ['ja'] });
  for (const place of ['page', 'block', 'panel', 'action']) if (!p.places[place]) p = addPlace(p, place);
  p = addData(p, 'glasses', { kind: 'number', start: 5 }).project;
  const screen = p.places.page.screens[0];
  p = putPart(p, newPart(p, 'text', { text: '{glasses} glasses' }), { screen });
  p = putPart(p, newPart(p, 'notes', {}), { screen });
  p = setLogic(p, screen, { use: 'code', text: "import { add } from './sums.js';\nconsole.log(add(1, 2));\n" });
  p = setFile(p, 'sums.js', 'export const add = (a, b) => a + b;\n');
  p = setPicture(p, 'dot.webp', DOT);
  return setFields(p, { network: ['https://api.example.com'], words: { ja: { 'Water tracker': '水の記録', 'Counts glasses': '何杯飲んだか数えます' } } });
}

describe('the package of a project', () => {
  it('is what the app takes', async () => {
    const { zip, name, errors, warnings } = await buildPackage(full(), kit);
    expect([name, errors, warnings]).toEqual(['water-1.3.0.zip', [], []]);
    const files = await readZip(zip);
    expect(check(files)).toMatchObject({ errors: [], warnings: [] });
    expect([...files.keys()]).toEqual(expect.arrayContaining(['module.json', 'page.html', 'block.html', 'panel.html', 'action.html', 'kit.js', 'kit.css', 'sums.js', 'icon.svg', 'pictures/dot.webp', 'maker.json']));
    const manifest = JSON.parse(new TextDecoder().decode(files.get('module.json')));
    expect(manifest).toMatchObject({ id: 'water', version: '1.3.0', name_localized: { ja: '水の記録' }, network: ['https://api.example.com'] });
  });

  it('can be opened in the maker again, and only when the project is in it', async () => {
    const project = full();
    const { zip } = await buildPackage(project, kit);
    const { project: again, missing } = await openFile(zip);
    expect([again, missing]).toEqual([project, []]);
    const without = await buildPackage(project, { ...kit, source: false });
    expect((await readZip(without.zip)).has('maker.json')).toBe(false);
    expect(without.zip.length).toBeLessThan(zip.length);
    await expect(openFile(without.zip)).rejects.toThrow();
  });

  it('is not made when the app would refuse it', async () => {
    const { zip, errors } = await buildPackage(setFields(full(), { version: 'soon' }), kit);
    expect(zip).toBe(null);
    expect(errors.join()).toMatch(/version/);
  });

  it('has a name to be saved under', () => expect(zipName({ id: 'water', version: '1.3.0' })).toBe('water-1.3.0.zip'));

  it('asks for what its parts need', async () => {
    const p = putPart(newProject(), newPart(newProject(), 'photo'), { screen: 'main' });
    const manifest = JSON.parse(new TextDecoder().decode((await readZip((await buildPackage(p, kit)).zip)).get('module.json')));
    expect(manifest.permissions).toContain('uploads');
  });
});

describe('what a module runs on', () => {
  withMadeUp();
  const withPart = (type, inside) => {
    const p = putPart(newProject(), newPart(newProject(), 'card'), { screen: 'main' });
    return putPart(p, newPart(p, type), { screen: 'main', inside });
  };
  afterEach(() => vi.unstubAllGlobals());

  it('is the smaller build, unless there is a part that only the bigger one has', () => {
    expect([newProject(), full(), withPart('button', 'card'), withPart('clock'), withPart('clock', 'card')].map(needsAll)).toEqual([false, false, false, true, true]);
  });
  it('is fetched once, each of the two when it is needed, and again when it could not be had', async () => {
    let fails = true;
    const fetch = vi.fn(async (url) => ({ ok: !fails, status: 503, text: async () => `text of ${url.pathname}` }));
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('document', { baseURI: 'https://example.com/maker/index.html' });
    await expect(kitFiles(newProject())).rejects.toThrow(/made\.(?:js|css): 503/);
    fails = false;
    const small = { kit: 'text of /maker/standalone/made.js', styles: 'text of /maker/standalone/made.css' };
    expect(await Promise.all([kitFiles(newProject()), kitFiles(full())])).toEqual([small, small]);
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(await kitFiles(withPart('clock'))).toEqual({ kit: 'text of /maker/standalone/made-all.js', styles: 'text of /maker/standalone/made-all.css' });
    await kitFiles(withPart('clock', 'card'));
    expect(fetch).toHaveBeenCalledTimes(6);
  });
  it('gives the same names in both, and stays small, as every module has it in its package', async () => {
    const root = join(import.meta.dirname, '..');
    const files = await buildAlone(root, JSON.parse(readFileSync(join(root, 'module.json'), 'utf8')));
    // (Whoever runs on one of them can run on the other.)
    const given = (name) => /export\s*\{([^{}]*)\};?\s*$/.exec(new TextDecoder().decode(files.get(`standalone/${name}`)))[1].split(',').map((one) => one.split(' as ').at(-1).trim()).sort();
    expect(given('made.js')).toEqual(expect.arrayContaining(['start', 'when', '$onData']));
    expect(given('made-all.js')).toEqual(given('made.js'));
    const size = (name) => gzipSync(files.get(`standalone/${name}`)).length / 1024;
    // (2 KB of it are sortable(): what the kit has is there for the code of every module.)
    expect(size('made.js')).toBeLessThan(39);
    expect(size('made.css')).toBeLessThan(7);
    expect(size('made-all.js')).toBeLessThan(46);
    expect(size('made-all.css')).toBeLessThan(9);
  }, 30_000);
});
