import { describe, expect, it } from 'vitest';
import { readZip } from '../../../zip.mjs';
import { check } from '../../../rules.mjs';
import { openFile } from '../home/openFile.js';
import { addData, addPlace, newPart, newProject, putPart, setFields, setFile, setLogic, setPicture } from '../model/project.js';
import { buildPackage, zipName } from './build.js';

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
});
