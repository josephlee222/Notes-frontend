import { describe, expect, it } from 'vitest';
import { addressFor, typedAddress } from './address';

describe('the address of a notebook', () => {
  it.each([
    ['Work', 'work'],
    ['Work/My Projects!', 'work-my-projects'],
    ['Études', 'etudes'],
    ['Straße Łódź', 'strasse-lodz'],
    ['ＡＢＣ　１', 'abc-1'],
    ['İzmir', 'izmir'],
    ['仕事', 'notebook'],
    ['食谱 2026', '2026'],
    ['x'.repeat(79) + ' yz', 'x'.repeat(79)],
  ])('of the label %s is %s, as on the server', (label, address) => expect(addressFor(label)).toBe(address));

  it('is the next free one', () => {
    expect(addressFor('会議', ['notebook', 'notebook-2'])).toBe('notebook-3');
    expect(addressFor('x'.repeat(90), ['x'.repeat(80)])).toBe(`${'x'.repeat(70)}-2`);
  });

  it.each([
    ['My notes ', 'my-notes-'],
    ['ｗｏｒｋ', 'work'],
    ['Café & bar', 'cafe-bar'],
    ['-仕事', ''],
    ['a--b', 'a--b'],
  ])('typed as "%s" becomes "%s"', (text, address) => expect(typedAddress(text)).toBe(address));
});
