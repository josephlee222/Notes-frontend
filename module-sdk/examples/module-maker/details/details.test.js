import { describe, expect, it } from 'vitest';
import { manifestProblems } from '../../../rules.mjs';
import { addData, newPart, newProject, putPart, setFile, setLogic, setPicture } from '../model/project.js';
import { fileName, fileTrouble, importedBy, inUnits, picturesUse, renameCode, replacePicture, siteFrom } from './files.js';
import { compareVersions, nextVersion, stepsFrom } from './version.js';

describe('versions', () => {
  it('go on in three sizes', () => {
    expect(stepsFrom('1.2.3').map((s) => s.version)).toEqual(['1.2.4', '1.3.0', '2.0.0']);
    expect(stepsFrom('1.2.3-beta').map((s) => s.version)[0]).toBe('1.2.4');
  });
  it('come one after the other', () => {
    expect(['1.10.0', '1.2.0', '1.2.0-a', 'x', '0.9.9'].sort(compareVersions)).toEqual(['x', '0.9.9', '1.2.0-a', '1.2.0', '1.10.0']);
  });
  it('are raised only when they were packed', () => {
    expect([nextVersion('1.0.0'), nextVersion('1.0.0', '1.0.0'), nextVersion('1.1.0', '1.0.0')]).toEqual(['1.0.0', '1.0.1', '1.1.0']);
  });
});

describe('code files', () => {
  it('get names that work', () => {
    expect([fileName('Week days'), fileName('week.JS'), fileName(' looks.css '), fileName('../x'), fileName('')]).toEqual(['Week-days.js', 'week.js', 'looks.css', 'x.js', '']);
    const p = setFile(newProject(), 'week.js', '');
    expect([fileTrouble(p, 'main.js'), fileTrouble(p, 'kit.js'), fileTrouble(p, 'Week.js'), fileTrouble(p, 'days.js'), fileTrouble(p, 'week.js', 'week.js'), fileTrouble(p, 'a b.js')].map(Boolean)).toEqual([true, true, true, false, false, true]);
  });
  it('are renamed where they are imported, too', () => {
    let p = setFile(setFile(newProject(), 'week.js', ''), 'more.js', "export * from './week.js';");
    p = setLogic(p, 'main', { use: 'code', text: "import { a } from \"./week.js\";\nconst b = './weekday.js';" });
    expect(importedBy(p, 'week.js')).toEqual(['main', 'more.js']);
    const now = renameCode(p, 'week.js', 'days.js');
    expect(now.files).toEqual({ 'days.js': '', 'more.js': "export * from './days.js';" });
    expect(now.logic.main.text).toBe("import { a } from \"./days.js\";\nconst b = './weekday.js';");
  });
});

describe('pictures', () => {
  it('take the place of each other wherever they show', () => {
    let p = newProject();
    p = setPicture(setPicture(p, 'cat.png', 'data:image/png;base64,AA'), 'dog.webp', 'data:image/webp;base64,BB');
    p = putPart(p, newPart(p, 'picture', { from: 'pictures/cat.png' }), { screen: 'main' });
    p = addData(p, 'animals', { kind: 'list', start: ['pictures/cat.png'] }).project;
    p = setLogic(p, 'main', { use: 'code', text: "part('picture').set({ from: 'pictures/cat.png' });" });
    expect(picturesUse(p, 'cat.png').map((u) => u.kind)).toEqual(['part', 'code']);
    const now = replacePicture(p, 'cat.png', 'dog.webp');
    expect(now.pictures).toEqual({ 'dog.webp': 'data:image/webp;base64,BB' });
    expect(now.screens.main.parts[0].props.from).toBe('pictures/dog.webp');
    expect(now.data.animals.start).toEqual(['pictures/dog.webp']);
    expect(now.logic.main.text).toContain('pictures/dog.webp');
  });
});

describe('websites', () => {
  it('are understood as people write them, and as the rules want them', () => {
    const wanted = { 'api.example.com/v1?x': 'https://api.example.com', 'http://a.example:8080/': 'https://a.example:8080', 'HTTPS://Example.com': 'https://example.com', localhost: '', 'two words.com': '', 'ftp://a.example': '', '*.example.com': '', '': '' };
    for (const [text, site] of Object.entries(wanted)) expect(siteFrom(text), text).toBe(site);
    const said = (network) => manifestProblems({ network }, []).filter((p) => p.includes('network'));
    expect(said(Object.values(wanted).filter(Boolean))).toEqual([]);
  });
});

it('sizes are in units that people know', () => {
  expect([inUnits(300), inUnits(4300), inUnits(41_000), inUnits(3_400_000)]).toEqual([{ n: 0.3, unit: 'KB' }, { n: 4.2, unit: 'KB' }, { n: 40, unit: 'KB' }, { n: 3.2, unit: 'MB' }]);
});
