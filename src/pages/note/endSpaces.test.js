import { describe, expect, it } from 'vitest';
import { endSpacesLeftOut, withEndSpaces } from './endSpaces';

// `^` is the caret; the space before it is on screen, not in the Markdown.
const leave = (md, before) => {
  const at = md.indexOf('^');
  const [text, to] = withEndSpaces(md.replace('^', ''), at, before) || [md.replace('^', ''), at];
  return `${text.slice(0, to)}^${text.slice(to)}`;
};

describe('spaces at the end of a line, over a change of editor', () => {
  it.each([
    ['one word^\n\nend', 'one word ', 'one word ^\n\nend'],
    ['one word^\n\nend', 'one word  ', 'one word  ^\n\nend'],
    ['one word ^\n\nend', 'one word ', 'one word ^\n\nend'],
    ['one word^\n\nend', 'one word', 'one word^\n\nend'],
    ['a **big^**\n\nend', 'a big ', 'a **big** ^\n\nend'],
    ['a ***big^***', 'a big ', 'a ***big*** ^'],
    ['a [link^](https://x.org/a_(b))\nend', 'a link ', 'a [link](https://x.org/a_(b)) ^\nend'],
    ['a **[link^](https://x.org)**', 'a link ', 'a **[link](https://x.org)** ^'],
    ['| a^ | b |', 'a ', '| a ^ | b |'],
    ['- one\n-^\n\nend', '', '- one\n- ^\n\nend'],
    ['> 1. [ ]^', '', '> 1. [ ] ^'],
    ['##^', '', '## ^'],
    ['```\n-^\n```', '-', '```\n-^\n```'],
    ['one\ntwo^', 'one\ntwo ', 'one\ntwo ^'],
    ['above^', ' ', 'above^'], // only spaces on a new line: that line isn't in the Markdown
  ])('%j with %j goes on as %j', (md, before, want) => {
    expect(leave(md, before)).toBe(want);
  });

  it('they are put in again in the rich editor, where it left them out', () => {
    const left = (md, before) => endSpacesLeftOut(md.replace('^', ''), md.indexOf('^'), before);
    expect(left('one word ^\nend', 'one word')).toBe(' ');
    expect(left('one\nword  ^', 'one\nword')).toBe('  ');
    expect(left('a **big** ^', 'a big')).toBe(' ');
    expect(left('one ^word', 'one ')).toBe(''); // it is there
    expect(left('one word^', 'one word')).toBe('');
    expect(left('- [ ] ^', '')).toBe('');
    expect(left('one\n ^', 'one\n')).toBe('');
  });
});
