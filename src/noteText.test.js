// Everything that shows a note's text takes its font and its line spacing from the same place, and its colours from the accent.
import { describe, expect, it } from 'vitest';
import { listSx, TEXT_LINE } from './components/checklist/listSx';
import { editorSx } from './editor/editorStyles';
import { lookOf } from './look';
import { boxPlace } from './markdown/listLook';
import { leading, NOTE_FONT } from './noteText';

/** What a length with --note-leading comes to, in em. */
const em = (css, spacing) => new Function(`return ${css.replaceAll(/var\(--note-leading, 1\)/g, spacing).replaceAll('calc', '').replaceAll('em', '')}`)();

describe('line spacing', () => {
  it('is a factor, which is nothing while it is the usual one', () => {
    expect(em(leading(1.65), 1)).toBe(1.65);
    expect(em(leading('1.5em'), 1.15)).toBeCloseTo(1.725);
  });
  it('keeps a tick box in the middle of the first line', () => {
    for (const spacing of [0.88, 1, 1.15]) expect(em(boxPlace.top, spacing) + 0.75).toBeCloseTo((1.65 * spacing) / 2);
  });
});

describe('the editors', () => {
  const sxOf = (look) => [editorSx, listSx].map((sx) => sx(lookOf(look)));
  it('draw text in the font of notes', () => {
    const [rich, list] = sxOf({ mode: 'light' });
    expect([rich['& .wysiwyg'].fontFamily, list['& .cl-list'].fontFamily]).toEqual([NOTE_FONT, NOTE_FONT]);
    expect(list['& .cl-text'].lineHeight).toBe(TEXT_LINE);
  });
  it.each(['light', 'dark'])('have no amber of their own (%s)', (mode) => {
    expect(JSON.stringify(sxOf({ mode, accent: 'blue' }))).not.toMatch(/255, ?179, ?0|ffb300/i);
  });
});
