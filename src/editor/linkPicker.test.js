import { describe, expect, it } from 'vitest';
import { closes, linkAt, picksOnEnter, withLink } from './linkPicker';

describe('the note link picker', () => {
  it('opens for [[ and for the brackets that Japanese and Chinese keyboards write', () => {
    expect(linkAt('see [[Tri')).toEqual({ query: 'Tri', wide: false });
    expect(linkAt('［［')).toEqual({ query: '', wide: true });
    expect(linkAt('参考【【旅行 计')).toEqual({ query: '旅行 计', wide: true });
    expect(linkAt('[[【重要】会')).toEqual({ query: '【重要】会', wide: false }); // (a title can have the other brackets)
    expect(linkAt('［［【重要】会')).toEqual({ query: '【重要】会', wide: true });
    expect(linkAt('［［注］］ [[a]] 【【b')).toEqual({ query: 'b', wide: true });
  });

  it('stays closed for other brackets, and behind a link that is finished', () => {
    for (const s of ['', '[', '［', '【', '［【', '「「', '『『', '（（', '[[a]]', '［［a］', '［［a］］', '【【a】', '【【a】】', '【【a\nb', '[[a|', '［［a|', `［［${'x'.repeat(41)}`]) expect(linkAt(s)).toBe(null);
  });

  it('lets Enter and Tab pick behind wide brackets only once something was typed there', () => {
    expect(['[[', '［［', '【【 ', '［［a', '【【字'].map((s) => picksOnEnter(linkAt(s)))).toEqual([true, false, false, true, true]);
  });

  it('writes the link in their place, without the brackets the keyboard added behind it', () => {
    const pick = (before, after = '') => withLink(before + after, before.length, linkAt(before), 'Trip');
    expect(pick('see [[tr', ' soon')).toEqual(['see [[Trip]] soon', 12]);
    expect(pick('see [[', ']] soon')).toEqual(['see [[Trip]] soon', 12]);
    expect(pick('参考【【旅', '】】。')).toEqual(['参考[[Trip]]。', 10]);
    expect(pick('［［', '］］')).toEqual(['[[Trip]]', 8]);
    expect(pick('［［a', '］b')).toEqual(['[[Trip]]］b', 8]);
    expect([closes(''), closes(']'), closes('】】x')]).toEqual([false, false, true]);
  });
});
