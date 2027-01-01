import { describe, expect, it } from 'vitest';
import { setFile, setLogic } from '../model/project.js';
import { cleanName, codeIn, filesOf, isMade, renameOwnFile, usersOf, wrongName } from './files.js';
import { sample } from './sample.js';

describe('the files of a module', () => {
  let p = setFile(sample(), 'week.js', 'export const week = 7;\n');
  p = setFile(p, 'look.css', '');
  p = setLogic(p, 'main', { use: 'code', text: "import { week } from './week.js';\nweek;\n" });
  it('are by what they are', () => {
    const { screens, own, made } = filesOf(p);
    expect(screens.map((f) => f.file)).toEqual(['main.js', 'book.js']);
    expect(own.map((f) => f.name)).toEqual(['look.css', 'week.js']);
    expect(made.map((f) => f.name)).toEqual(['module.json', 'page.html', 'page.js', 'project.js', 'words.js']);
    expect(isMade(p, 'page.js')).toBe(true);
    expect(isMade(p, 'week.js')).toBe(false);
    expect(codeIn(p, 'page.js')).toContain("import './main.js'");
    expect(codeIn(p, 'shared')).toContain('export const clear');
  });
  it('have names that fit', () => {
    expect(cleanName(' Week list')).toBe('Week-list.js');
    expect(cleanName('./a.css')).toBe('a.css');
    expect(wrongName(p, 'days.js')).toBe('');
    expect(wrongName(p, 'Week.js')).toContain('already');
    expect(wrongName(p, 'week.js', 'week.js')).toBe('');
    expect(wrongName(p, 'main.js')).toContain('already');
    expect(wrongName(p, 'kit.js')).toContain('already');
    expect(wrongName(p, 'kit.css')).toContain('already');
    expect(wrongName(p, 'a.html')).toContain('ends in');
    expect(wrongName(p, 'a/b.js')).toContain('letters');
  });
  it('are followed by those that import them', () => {
    expect(usersOf(p, 'week.js')).toEqual(['main.js']);
    const next = renameOwnFile(p, 'week.js', 'days.js');
    expect(next.logic.main.text).toContain("from './days.js'");
    expect(Object.keys(next.files)).toEqual(['days.js', 'look.css']);
  });
});
