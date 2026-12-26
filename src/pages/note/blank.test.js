import { describe, expect, it } from 'vitest';
import { isBlank, remember } from './blank';

const n = (content, title = '') => ({ title, content });

describe('isBlank', () => {
  it('is a note with nothing in it, or only the start of a list', () => {
    for (const c of ['', ' \n ', '- [ ] ', '- [ ]', '- ', '* \n- [x] \n  - [ ] ', '-', '- \n'.repeat(5000), '&#x20;', '- &#x20;\n&#x20;']) expect(isBlank(n(c)), JSON.stringify(c.slice(0, 20))).toBe(true);
    for (const c of ['a', '- [ ] milk', '- \n- x', '5.', '---', '# ', '- [ ] '.repeat(3), '[]', '20', '&']) expect(isBlank(n(c)), c).toBe(false);
    expect(isBlank(n('', 'Title'))).toBe(false);
  });
});

describe('remember', () => {
  // The texts a note goes through -> what goes to Trash when it is left empty after them.
  const kept = (...texts) => {
    const l = n('');
    for (const content of texts) {
      l.content = content;
      remember(l);
    }
    return l.kept?.content;
  };
  const long = 'A recipe with many words in it';
  it('has the text from before it was deleted', () => {
    expect(kept(long, '')).toBe(long);
    expect(kept(long, `${long}!`, 'A recipe with many', 'A recipe', '')).toBe(`${long}!`); // bit by bit
    expect(kept(long, ...long.split(' ').map((_, i, w) => `${w.slice(0, w.length - i).join(' ')}&#x20;`), '')).toBe(long); // stopping at every space
    expect(kept(long, 'x', 'xy', '')).toBe(long); // a word typed after everything was deleted
    expect(kept(long, '', 'Another recipe, typed instead', '')).toBe('Another recipe, typed instead');
  });
  it('has nothing for a note that never held anything', () => {
    expect(kept('', '- [ ] ', '')).toBeUndefined();
  });
});
