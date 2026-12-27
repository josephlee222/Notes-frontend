// The Markdown field: buttons for whole lines, Enter and Tab in lists, and what Undo takes back.
import { describe, expect, it, test, vi } from 'vitest';
import { indentLines, newLine, toggleLines, wrap } from './sourceText';
import { TextHistory } from './sourceHistory';
import { sourceEditing } from './sourceEdit';

// Texts with the selection in them: "|" the caret, "[" … "]" would clash with ticks, so ‹ … ›.
const parse = (s) => {
  const start = s.search(/[|‹]/);
  const text = s.replace(/[|‹›]/g, '');
  return [text, start, s.includes('›') ? s.indexOf('›') - 1 : start];
};
const show = (text, [a, b]) => (a === b ? `${text.slice(0, a)}|${text.slice(a)}` : `${text.slice(0, a)}‹${text.slice(a, b)}›${text.slice(b)}`);
const run = (f, s, ...args) => {
  const [text, a, b] = parse(s);
  const e = f(text, a, b, ...args);
  return e && show(text.slice(0, e.from) + e.text + text.slice(e.to), e.sel);
};
const enter = (s) => run((text, at) => newLine(text, at), s);

describe('marks on whole lines', () => {
  test.each([
    ['one line, on and off', 'a\ntwo| x', '## ', 'a\n## two| x', 'a\ntwo| x'],
    ['another heading replaces the first', '# one|', '## ', '## one|', 'one|'],
    ['every selected line, not the empty ones', '‹a\n\n  b›\nc', '- ', '‹- a\n\n  - b›\nc', '‹a\n\nb›\nc'],
    ['numbers count, levels on their own', '‹a\n  b\n  c\nd›', '1. ', '‹1. a\n  1. b\n  2. c\n2. d›', '‹a\nb\nc\nd›'],
    ['a checklist from a list', '‹- a\n1. b›', '- [ ] ', '‹- [ ] a\n- [ ] b›', '‹a\nb›'],
    ['a list from a checklist', '‹- [x] a\n- [ ] b›', '- ', '‹- a\n- b›', '‹a\nb›'],
    ['a quote holds its empty lines', '‹a\n\nb›', '> ', '‹> a\n> \n> b›', '‹a\n\nb›'],
    ['a list in a quote', '> a|', '- ', '> - a|', '> a|'],
    ['a line of its own', 'a\n|', '- ', 'a\n- |', 'a\n|'],
  ])('%s', (_, text, mark, on, off) => {
    expect(run(toggleLines, text, mark)).toBe(on);
    expect(run(toggleLines, on, mark)).toBe(off);
  });
  it('some with and some without: all get it', () => {
    expect(run(toggleLines, '‹- a\nb›', '- ')).toBe('‹- a\n- b›');
  });
  it('goes on counting under a numbered line, and leaves the line a selection only ends before', () => {
    expect(run(toggleLines, '1. a\nb|', '1. ')).toBe('1. a\n2. b|');
    expect(run(toggleLines, '‹a\n›b', '- ')).toBe('- ‹a\n›b');
  });
  it('a size picked for a heading stays, and ordinary text only touches headings', () => {
    expect(run(toggleLines, '## one|', '## ', true)).toBe('## one|');
    expect(run(toggleLines, '‹# a\nb›', '### ', true)).toBe('‹### a\n### b›');
    expect(run(toggleLines, '‹# a\n- b\n\n### c›', '', true)).toBe('‹a\n- b\n\nc›');
    expect(run(toggleLines, '- b|', '', true)).toBe('- b|');
  });
});

describe('marks around text', () => {
  it('go on and off', () => {
    expect(run(wrap, 'a ‹word› b', '**', '**', 'bold')).toBe('a **‹word›** b');
    expect(run(wrap, 'a **‹word›** b', '**', '**')).toBe('a ‹word› b');
    expect(run(wrap, 'a ‹**word**› b', '**', '**')).toBe('a ‹word› b');
    expect(run(wrap, 'a|', '**', '**', 'bold')).toBe('a**‹bold›**');
    expect(run(wrap, '‹site›', '[', '](https://)')).toBe('[‹site›](https://)');
  });
  it('spaces stay outside, and italics leave bold alone', () => {
    expect(run(wrap, '‹word ›b', '**', '**')).toBe('**‹word›** b');
    expect(run(wrap, '**‹word›**', '*', '*')).toBe('***‹word›***');
  });
});

describe('Enter', () => {
  test.each([
    ['- a|', '- a\n- |'],
    ['* a| b', '* a\n* |b'],
    ['- [x] a|', '- [x] a\n- [ ] |'],
    ['  1) a|\n  2) b\n  3) c', '  1) a\n  2) |\n  3) b\n  4) c'],
    ['1. a|\n1. b', '1. a\n2. |\n1. b'],
    ['> a|', '> a\n> |'],
    ['> - a|', '> - a\n> - |'],
    ['- a\n- |', '- a\n|'],
    ['- [ ] a\n- [ ] |\n', '- [ ] a\n|\n'],
    ['- a\n  - |', '- a\n- |'],
    ['> a\n> |', '> a\n|'],
    ['> - |', '> |'],
  ])('%s', (text, after) => expect(enter(text)).toBe(after));
  test.each(['a|', '|- a', '-| a', '```\n- a|\n```', '---|', '-|'])('%s: an ordinary line end', (text) => expect(enter(text)).toBe(null));
});

describe('Tab', () => {
  const tab = (s) => run(indentLines, s);
  const back = (s) => run(indentLines, s, true);
  test.each([
    ['- a\n- b|', '- a\n  - b|'],
    ['1. a\n2. b|\n3. c', '1. a\n   1. b|\n2. c'],
    ['1. a\n   1. b\n   2. c|\n2. d', '1. a\n   1. b\n      1. c|\n2. d'],
    ['- a\n    - x\n- b|', '- a\n    - x\n    - b|'], // as far as the notes' other sub-items
    ['- a\n- b|\n  - under\n\n    more\n- c', '- a\n  - b|\n    - under\n\n      more\n- c'],
    ['- [ ] a\n- [x] b|', '- [ ] a\n  - [x] b|'],
    ['- a\n‹- b\n- c›\nd', '- a\n  ‹- b\n  - c›\nd'],
    ['> - a\n> - b|', '> - a\n>   - b|'],
  ])('%s in, and out again', (text, after) => {
    expect(tab(text)).toBe(after);
    expect(back(after)).toBe(text);
  });
  it('out among numbers: the ones after it count on, the ones that were after it start again', () => {
    expect(back('1. a\n   1. b|\n   2. c\n2. d')).toBe('1. a\n2. b|\n   1. c\n3. d');
  });
  it('nothing to move under, or already out: stays', () => {
    for (const s of ['- a|', '- a\n  - b|']) expect(tab(s)).toBe(s);
    expect(back('- a|')).toBe('- a|');
  });
  it('outside of lists it isn’t ours', () => {
    for (const s of ['a|', '# a|', '```\n- a|\n```', '> a|']) expect(tab(s)).toBe(null);
  });
});

describe('undo', () => {
  const type = (h, text, at = 0) => [...text].forEach((_, i) => h.typed(h.text.slice(0, h.text.length) + text[i], { before: [h.text.length, h.text.length] }, at + i * 100));
  const step = (h, redo) => {
    const e = h.step(redo);
    return e && [h.text, ...e.sel];
  };
  it('what is typed in one go is a step; a rest or a new line starts another', () => {
    const h = new TextHistory('');
    type(h, 'one');
    type(h, ' two', 5000);
    type(h, '\nthree', 5400);
    expect(step(h)).toEqual(['one two', 7, 7]);
    expect(step(h)).toEqual(['one', 3, 3]);
    expect(step(h, true)).toEqual(['one two', 7, 7]);
    expect(step(h)).toEqual(['one', 3, 3]);
    expect(step(h)).toEqual(['', 0, 0]);
    expect(step(h)).toBe(null);
    expect(h.state).toEqual({ undo: false, redo: true });
    type(h, 'x', 9000);
    expect(h.state).toEqual({ undo: true, redo: false });
  });
  it('a word of an input method is a step, however long it takes', () => {
    const h = new TextHistory('a');
    ['aに', 'aにほ', 'a日本'].forEach((t, i) => h.typed(t, { before: [1, 1], word: 1 }, i * 5000));
    h.typed('a日本語', { before: [3, 3], word: 2 }, 20000);
    expect(step(h)).toEqual(['a日本', 3, 3]);
    expect(step(h)).toEqual(['a', 1, 1]);
  });
  it('text from elsewhere is never taken back, and what it changed no longer is ours to take back', () => {
    const h = new TextHistory('start\n\nend');
    h.typed('start one\n\nend', { before: [5, 5] }, 0);
    h.typed('start one\n\nend two', { before: [14, 14] }, 9000);
    h.outside('THEIRS start one\n\nend two');
    expect(step(h)).toEqual(['THEIRS start one\n\nend', 21, 21]);
    h.outside('THEIRS start one!\n\nend');
    expect(step(h)).toEqual(['THEIRS start!\n\nend', 12, 12]);
    expect(step(h, true)).toEqual(['THEIRS start one!\n\nend', 16, 16]);
    h.outside('THEIRS start ONE!\n\nend');
    expect(h.state).toEqual({ undo: false, redo: true });
    expect(step(h, true)).toEqual(['THEIRS start ONE!\n\nend two', 26, 26]);
  });
  it('random typing, others’ edits and undo: undoing everything leaves only the others’ text', () => {
    let seed = 7;
    const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
    for (let round = 0; round < 200; round++) {
      const h = new TextHistory('aaaa😀bbbb');
      for (let i = 0; i < 12; i++) {
        const at = rnd(h.text.length + 1);
        const cut = h.text.slice(0, at) + (rnd(2) ? 'xyz'[rnd(3)] : '') + h.text.slice(at + rnd(3));
        if (rnd(4)) h.typed(cut, {}, i * 1000);
        else h.outside(h.text.slice(0, at) + 'T' + h.text.slice(at));
        if (!rnd(3)) h.step();
        if (!rnd(4)) h.step(true);
      }
      while (h.state.undo) h.step();
      const kept = h.text;
      while (h.state.redo) h.step(true);
      while (h.state.undo) h.step();
      expect(h.text).toBe(kept);
    }
  });
});

describe('in the page', () => {
  // A stand-in for the field: execCommand changes it and React hears of it.
  function page(content, { exec = true } = {}) {
    const el = {
      value: content,
      selectionStart: content.length,
      selectionEnd: content.length,
      focus: () => (doc.activeElement = el),
      setSelectionRange: (a, b) => Object.assign(el, { selectionStart: a, selectionEnd: b }),
      setRangeText(text, a, b) { el.value = el.value.slice(0, a) + text + el.value.slice(b); el.setSelectionRange(a + text.length, a + text.length); },
      dispatchEvent: () => heard(),
    };
    const latest = { current: { content } };
    const change = vi.fn((patch) => Object.assign(latest.current, patch));
    const heard = () => (source.typed({ target: el }), change({ content: el.value }));
    const doc = { activeElement: el, execCommand: (_, __, text = '') => exec && (el.setRangeText(text, el.selectionStart, el.selectionEnd), heard(), true) };
    vi.stubGlobal('document', doc);
    const fieldRef = { current: el };
    const liveRef = { current: null };
    const source = sourceEditing({ fieldRef, latest, liveRef, selRef: { current: null }, change });
    const key = (k, more) => {
      const e = { key: k, target: el, preventDefault: vi.fn(), ...more };
      source.onKeyDown(e);
      return e.preventDefault.mock.calls.length > 0;
    };
    return { el, latest, change, fieldRef, liveRef, source, key, doc, now: () => show(el.value, [el.selectionStart, el.selectionEnd]) };
  }
  test.each([true, false])('a button, then Undo and Redo by key (execCommand works: %s)', (exec) => {
    const p = page('one two', { exec });
    p.el.setSelectionRange(4, 7);
    p.source.insert('**', '**', 'bold');
    expect(p.now()).toBe('one **‹two›**');
    expect(p.source.history).toEqual({ undo: true, redo: false });
    expect(p.key('z', { ctrlKey: true })).toBe(true);
    expect(p.now()).toBe('one ‹two›');
    p.key('z', { metaKey: true, shiftKey: true });
    expect(p.now()).toBe('one **‹two›**');
    expect(p.latest.current.content).toBe('one **two**');
  });
  it('keys of an input method aren’t ours', () => {
    const p = page('- a');
    expect(p.key('Enter', { isComposing: true })).toBe(false);
    expect(p.key('z', { ctrlKey: true, keyCode: 229 })).toBe(false);
    expect(p.key('Enter')).toBe(true);
    expect(p.now()).toBe('- a\n- |');
    expect(p.key('Tab')).toBe(true);
    p.el.setSelectionRange(0, 0);
    p.source.setText('plain');
    expect(p.key('Tab')).toBe(false);
  });
  it("what the page changed for the person (Undo in a message, a restored version) is a step too", () => {
    const p = page('one\nfile\ntwo');
    const put = (next) => {
      const was = p.latest.current.content;
      p.latest.current.content = p.el.value = next;
      p.source.changed(was, next);
    };
    p.source.setText('one\ntwo');
    put('one\nfile\ntwo');
    for (const [step, now] of [['undo', 'one\ntwo'], ['undo', 'one\nfile\ntwo'], ['redo', 'one\ntwo'], ['redo', 'one\nfile\ntwo']]) {
      p.source[step]();
      expect(p.el.value).toBe(now);
    }
  });
  it('while others type too, the live session takes back', () => {
    const p = page('a');
    p.source.insert('b');
    p.liveRef.current = { undo: vi.fn(() => true), history: () => ({ undo: false, redo: true }) };
    p.source.undo();
    expect(p.liveRef.current.undo).toHaveBeenCalledWith(false);
    expect(p.el.value).toBe('ab');
    expect(p.source.history).toEqual({ undo: false, redo: true });
  });
  it('an upload that ends while another window has the focus, or without the field', () => {
    const p = page('a');
    p.el.focus = () => {}; // a dialog keeps it
    p.doc.activeElement = {};
    p.source.insert('\n![x](/x.png)\n');
    expect(p.latest.current.content).toBe('a\n![x](/x.png)\n');
    p.fieldRef.current = null;
    p.source.insert('b');
    expect(p.latest.current.content).toBe('a\n![x](/x.png)\nb');
  });
});
