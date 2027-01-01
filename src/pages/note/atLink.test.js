import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { linkAt } from '../../editor/extensions/links';
import { openNote } from '../../editor/editor.fake';
import { copiedAddress, followLinks, noteIdIn, shownAddress } from './atLink';

const HERE = 'https://notes.example.com';
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', Object.assign(new EventTarget(), { location: { origin: HERE } }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the address in the bubble', () => {
  const shown = (href) => Object.values(shownAddress(href)).join(' | ');
  test.each([
    ['https://www.example.com/', 'example.com | '],
    ['https://example.com/a/b?c=1#d', 'example.com | /a/b?c=1#d'],
    ['http://localhost:8092/x', 'localhost:8092 | /x'],
    ['https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC', 'ja.wikipedia.org | /wiki/東京'],
    ['https://日本語.jp/案内', '日本語.jp | /案内'],
    ['mailto:ana@example.com?subject=Hi', 'ana@example.com | '],
    ['tel:+81-75-344', '+81-75-344 | '],
    ['/note/abc', 'notes.example.com | /note/abc'],
    ['https://www.jp', 'www.jp | '],
  ])('%s', (href, says) => expect(shown(href)).toBe(says));
  test('names the real site, whatever is made to look like one', () => {
    expect(shown('https://google.com@evil.example/x')).toBe('evil.example | /x');
    expect(shown('https://google.com:x@evil.example/')).toBe('evil.example | ');
    expect(shown('https://evil.example\\@google.com/')).toMatch(/^evil\.example/);
  });
  test('shows nothing decoded that hides or turns text', () => {
    expect(shown('https://example.com/%E2%80%AEgpj.exe')).toBe('example.com | /%E2%80%AEgpj.exe');
    expect(shown('https://example.com/a%2Fb%20c%')).toBe('example.com | /a%2Fb%20c%');
  });
  test('what is not opened is shown as it is', () => {
    expect(shown('javascript:alert(1)')).toBe(' | javascript:alert(1)');
    expect(shown('example.com/x')).toBe(' | example.com/x');
    expect(shown('https://')).toBe(' | https://');
  });
  test('Copy', () => {
    expect(['mailto:ana@example.com', 'tel:+81-75', 'https://日本語.jp/a', '/note/abc', 'javascript:x'].map(copiedAddress)).toEqual([
      'ana@example.com', '+81-75', 'https://日本語.jp/a', `${HERE}/note/abc`, 'javascript:x',
    ]);
  });
  test('links to notes in the app', () => {
    expect(['/note/a-1', `${HERE}/note/a-1/?x=1`, 'https://example.com/note/a-1', '/tasks', 'note/a-1'].map(noteIdIn)).toEqual(['a-1', 'a-1', undefined, undefined, undefined]);
  });
});

describe('the bubble', () => {
  // "a one b two c": links from 3 to 6 and from 9 to 12.
  function setup(opts = {}) {
    const { editor, view } = openNote('a [one](https://one.example) b [two](https://two.example) c');
    let caret = [1, 1];
    let focused = true;
    const listeners = new Set();
    const shows = [];
    const opened = [];
    const dom = new EventTarget();
    const state = () => ({ selection: { empty: caret[0] === caret[1], from: caret[0], to: caret[1], $from: view.state.doc.resolve(caret[0]) } });
    const fake = {
      view: { dom, hasFocus: () => focused, isDestroyed: false, get state() { return state(); } },
      on: (_type, fn) => listeners.add(fn),
      off: (_type, fn) => listeners.delete(fn),
    };
    const { stop } = followLinks(fake, { link: () => linkAt(state()), show: (link) => shows.push(link && `${link.href.slice(8, 11)} ${link.id}`), open: (href) => opened.push(href), now: false, keeps: () => false, ...opts });
    const send = (tr, meta) => listeners.forEach((fn) => fn({ transaction: { ...tr, getMeta: (k) => k === meta } }));
    const fire = (type, props) => {
      const e = Object.assign(new Event(type, { cancelable: true }), props);
      dom.dispatchEvent(e);
      return e;
    };
    const api = {
      editor,
      view: fake.view,
      opened,
      stop,
      fire,
      shows: () => shows.splice(0),
      move: (from, to = from) => ((caret = [from, to]), send({ selectionSet: true })),
      tap(at, pointerType = 'touch') {
        fire('pointerdown', { pointerType });
        window.dispatchEvent(new Event('pointerup'));
        api.move(at);
        fire('click');
        vi.advanceTimersByTime(100);
      },
      key(key, to, more) {
        const e = fire('keydown', { key, ...more });
        if (to) api.move(to);
        return e;
      },
      type: (from = caret[0]) => ((caret = [from, from]), send({ docChanged: true, selectionSet: true })),
      others: (from) => ((caret = [from, from]), send({ docChanged: true, selectionSet: true }, 'fromMarkdown')),
      leave: () => ((focused = false), fire('blur'), vi.advanceTimersByTime(1)),
    };
    return api;
  }

  test('comes with a tap in a link, also at its edges, and goes with one elsewhere', () => {
    const b = setup();
    b.tap(4);
    expect(b.shows()).toEqual(['one 1']);
    b.tap(1);
    expect(b.shows()).toEqual([null]);
    b.tap(3);
    b.tap(12);
    expect(b.shows()).toEqual(['one 2', 'two 3']);
  });
  test('asks for the link that was tapped, and after an arrow key for the one at the caret', () => {
    const asked = [];
    const b = setup({ link: (begin) => void asked.push(begin) });
    b.view.posAtDOM = () => 9;
    Object.assign(b.view.dom, { closest: () => ({ nodeType: 1 }), contains: () => true });
    b.tap(9);
    b.key('ArrowLeft', 8);
    vi.advanceTimersByTime(1000);
    expect(asked).toEqual([9, 9, undefined]);
  });
  test('a tap where the caret is already brings it back', () => {
    const b = setup();
    b.tap(4);
    expect(b.key('Escape').defaultPrevented).toBe(true);
    b.fire('click');
    vi.advanceTimersByTime(100);
    expect(b.shows()).toEqual(['one 1', null, 'one 2']);
  });
  test('goes with typing, and stays away until the caret is moved', () => {
    const b = setup();
    b.tap(4);
    b.type();
    b.move(5); // (Android moves the caret by itself while it writes)
    vi.advanceTimersByTime(2000);
    expect(b.shows()).toEqual(['one 1', null]);
    b.key('ArrowLeft', 4);
    expect(b.shows()).toEqual([]);
    vi.advanceTimersByTime(500);
    expect(b.shows()).toEqual(['one 2']);
  });
  test('the arrow keys that only go by bring none', () => {
    const b = setup();
    for (let at = 1; at < 14; at++) {
      b.key('ArrowRight', at);
      vi.advanceTimersByTime(80);
    }
    vi.advanceTimersByTime(500);
    expect(b.shows()).toEqual([]);
  });
  test('inside the link it stays as it is', () => {
    const b = setup();
    b.tap(4);
    b.key('ArrowRight', 5);
    vi.advanceTimersByTime(500);
    expect(b.shows()).toEqual(['one 1']);
  });
  test('a selection brings none; with a mouse, a double click leaves it there', () => {
    const b = setup();
    b.move(3, 6);
    b.fire('click');
    vi.advanceTimersByTime(100);
    expect(b.shows()).toEqual([]);
    b.tap(4, 'mouse');
    b.move(3, 6);
    expect(b.shows()).toEqual(['one 1']);
    b.tap(4);
    b.move(3, 6);
    expect(b.shows()).toEqual([null]);
  });
  test('what others type leaves it there, as long as there is a link', () => {
    const b = setup();
    b.tap(4);
    b.others(4);
    expect(b.shows()).toEqual(['one 1']);
    b.others(1);
    expect(b.shows()).toEqual([null]);
  });
  test('goes when the text loses the focus, but not with the focus in it', () => {
    const b = setup();
    b.tap(4);
    b.leave();
    expect(b.shows()).toEqual(['one 1', null]);
    const kept = setup({ keeps: () => true });
    kept.tap(4);
    kept.leave();
    expect(kept.shows()).toEqual(['one 1']);
  });
  test('Alt+Enter opens the link at the caret, also without the bubble', () => {
    const b = setup();
    b.move(4);
    expect(b.key('Enter', 0, { altKey: true }).defaultPrevented).toBe(true);
    b.move(1);
    expect(b.key('Enter', 0, { altKey: true }).defaultPrevented).toBe(false);
    b.move(4);
    expect(b.key('Enter').defaultPrevented).toBe(false);
    expect(b.opened).toEqual(['https://one.example']);
  });
  test('Escape is left alone when there is none, and a click with Ctrl opens it elsewhere', () => {
    const b = setup();
    expect(b.key('Escape').defaultPrevented).toBe(false);
    b.move(4);
    b.fire('click', { ctrlKey: true });
    vi.advanceTimersByTime(100);
    expect(b.shows()).toEqual([]);
  });
});
