import { describe, expect, it } from 'vitest';
import { checkWords } from 'notes-kit/testing';
import { PENS, SHEETS } from './colours.js';
import { FRAMES, STYLES } from './kinds.js';
import { PACKS } from './packs/index.js';
import { PAPERS } from './papers.js';
import { TEXTS } from './texts.js';
import { trouble } from './trouble.js';

// The names in the module's lists: they are translated where they are shown.
const NAMES = [PAPERS, PENS, SHEETS, FRAMES, STYLES].flat().map((it) => it.name);

describe('the texts', () => {
  it('have a translation each in every language, and none is left over', () => {
    expect(Object.keys(TEXTS)).toEqual(['ja', 'zh-Hans', 'zh-Hant']);
    expect(NAMES).toContain('Wooden table');
    expect(checkWords(import.meta.dirname, TEXTS, ['Sticker board', ...NAMES])).toEqual([]);
  });
  it('name every set and every sticker', () => {
    for (const id of ['en', ...Object.keys(TEXTS)]) expect(PACKS.flatMap((p) => [p, ...p.stickers]).filter((it) => !it.name[id]).map((it) => it.id)).toEqual([]);
  });
  it('say what an error means, in words of their own where they know better', () => {
    expect(trouble({ code: 'quota_full' }, 'no')).toBe("The photo wasn't added: your storage is full.");
    expect(trouble({ code: 'rate_limited' }, 'no')).toBe('That was a lot at once. Wait a minute.');
    expect(trouble(new Error('x'), 'no')).toBe('no');
  });
});
