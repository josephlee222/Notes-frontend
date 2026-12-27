import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { PENS, SHEETS } from './colours.js';
import { named, percent, setLanguage, t, trouble } from './i18n.js';
import { FRAMES, STYLES } from './kinds.js';
import { PACKS } from './packs/index.js';
import { PAPERS } from './papers.js';
import { TEXTS } from './texts.js';

// Every t('...') in the module's files, and the names in its lists.
const code = readdirSync(import.meta.dirname).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js') && f !== 'texts.js').map((f) => readFileSync(`${import.meta.dirname}/${f}`, 'utf8').replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, ''));
const used = new Set([
  ...code.flatMap((text) => [...text.matchAll(/\bt\(('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g)].map((m) => m[1].slice(1, -1))),
  ...[PAPERS, PENS, SHEETS, FRAMES, STYLES].flat().map((it) => it.name),
]);
const names = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('the texts', () => {
  it('are found in the code', () => {
    expect(used.size).toBeGreaterThan(100);
    expect(used).toContain('Delete “{name}”?');
    expect(used).toContain('Wooden table');
  });
  for (const id of Object.keys(TEXTS)) {
    it(`have a translation each in ${id}, with the same {names} and none left over`, () => {
      expect([...used].filter((k) => !TEXTS[id][k])).toEqual([]);
      expect(Object.keys(TEXTS[id]).filter((k) => !used.has(k))).toEqual([]);
      for (const [k, v] of Object.entries(TEXTS[id])) expect(names(v), k).toEqual(names(k));
    });
    it(`name every set and every sticker in ${id}`, () => {
      expect(PACKS.flatMap((p) => [p, ...p.stickers]).filter((it) => !it.name[id] || !it.name.en).map((it) => it.id)).toEqual([]);
    });
  }
  it('speak the app’s language, or English', () => {
    vi.stubGlobal('document', { documentElement: {} });
    setLanguage('ja');
    expect([t('Undo'), t('Frame: {name}', { name: t('Round') }), named({ en: 'Cat', ja: '猫' }), percent(0.5)]).toEqual(['元に戻す', 'フレーム: 丸', '猫', '50%']);
    expect(document.documentElement.lang).toBe('ja');
    setLanguage('de');
    expect([t('Undo'), named({ en: 'Cat', ja: '猫' }), t('{name} was deleted', {})]).toEqual(['Undo', 'Cat', '{name} was deleted']);
    expect(trouble({ code: 'quota_full' }, 'no')).toContain('no room');
    expect(trouble(new Error('x'), 'no')).toBe('no');
  });
});
