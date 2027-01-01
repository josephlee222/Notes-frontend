import { describe, expect, it } from 'vitest';
import { newProject, putPart, newPart, setLogic } from '../model/project.js';
import { hasWords, holesOff, progressOf, sameHoles, saysWords, textsOf } from '../model/words.js';
import { stretched, stretchWords } from './stretch.js';
import { fill, fillable } from './useWords.js';

describe('what stands in {…}', () => {
  it('is the same in a translation, in any order', () => {
    expect(holesOff('{count} of {goal}', '{goal}杯中{ count }杯')).toEqual({ missing: [], more: [] });
    expect(holesOff('{count} of {goal}', '{gaol}杯')).toEqual({ missing: ['count', 'goal'], more: ['gaol'] });
    expect(sameHoles('{n} and {n}', '{n}')).toBe(true);
  });
  it('is up to the language when it says words', () => {
    expect(['plural(n, "glass", "glasses")', "done ? 'Done' : 'Open'", 'name or "friend"'].map(saysWords)).toEqual([true, true, true]);
    expect(['sum(books, "pages")', 'size = "Small" ? 1 : 2', 'goal - glasses', 'if(done, "1", goal) + "2"'].map(saysWords)).toEqual([false, false, false, false]);
    expect(sameHoles('{goal - n} {plural(goal - n, "glass", "glasses")} to go', 'あと{goal-n}杯')).toBe(true);
    expect([hasWords('{n} {plural(n, "cup", "cups")}'), hasWords('{n} / {goal}')]).toEqual([true, false]);
  });
});

describe('the texts', () => {
  it('tell how it is said for one', () => {
    const p = setLogic(newProject({ name: 'Cups' }), 'main', { use: 'code', text: "toast(tn(n, '{n} cup', '{n} cups'));" });
    expect(textsOf(p)).toEqual([{ text: 'Cups', where: [{ kind: 'name' }] }, { text: '{n} cups', one: '{n} cup', where: [{ kind: 'code', name: 'main' }] }]);
  });
});

describe('the long words', () => {
  it('can still be read, and are longer', () => {
    expect(stretched('Add a glass')).toBe('[Ãdd ã glãss ···]');
    expect(stretched('{count} of {goal} glasses')).toMatch(/^\[\{count\} öf \{goal\} glãssés ·+\]$/);
    expect(stretched('')).toBe('');
    expect(stretched('{a}')).toBe('{a}');
    const long = 'Count the glasses that you drink and see how the week was so far';
    expect(stretched(long).length / long.length).toBeGreaterThan(1.35);
  });
  it('are there for everything that shows', () => {
    const p = putPart(newProject(), newPart(newProject(), 'button', { text: 'Go on' }), { screen: 'main' });
    expect(stretchWords(p)).toMatchObject({ 'Go on': '[Gö öñ ··]', Cancel: expect.stringContaining('[Çãñçél'), Yes: expect.any(String) });
  });
});

describe('the common words', () => {
  it('are filled in where they are missing, and nowhere else', () => {
    const p = { ...newProject({ name: 'Today' }), languages: ['ja', 'zh-Hans'], words: { ja: { Today: 'きょう' } } };
    const texts = [{ text: 'Today', where: [] }, { text: 'This week', where: [] }, { text: 'Cancel', where: [] }, { text: 'Glockenspiel', where: [] }];
    const suggestions = { ja: new Map([['Today', '今日'], ['This week', '今週']]), 'zh-Hans': new Map([['This week', '本周'], ['Cancel', '取消']]) };
    const all = fillable(suggestions, Object.fromEntries(p.languages.map((l) => [l, progressOf(p, l, texts)])));
    // (The app says "Today" and "Cancel" itself.)
    expect(all).toEqual([{ language: 'ja', text: 'This week', word: '今週' }, { language: 'zh-Hans', text: 'This week', word: '本周' }]);
    expect(fill(p, all).words).toEqual({ ja: { Today: 'きょう', 'This week': '今週' }, 'zh-Hans': { 'This week': '本周' } });
  });
});
