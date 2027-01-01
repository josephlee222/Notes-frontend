import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, atMost, backIn, changesTo, commas, compareText, copyText, dateOf, dayOf, dayText, daysBetween, dialog, eachAtOnce, historyOf, keepFocus, kept, language, mergeFields, named, num, percent, reduced, relativeText, retrying, speak, t, tn, titleOf, today, trouble, undoKey } from 'notes-kit';
import { checkWords } from 'notes-kit/testing';
import { LANGUAGES } from '../../src/i18n/languages.js';
import { OWN } from './words.js';

beforeEach(() => {
  vi.stubGlobal('document', { documentElement: {} });
  vi.stubGlobal('navigator', { languages: ['en-GB', 'en'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('words', () => {
  it('of the kit itself have a translation each, and none is left over', () => {
    for (const own of Object.values(OWN)) expect(Object.keys(own)).toEqual(Object.keys(OWN.ja));
    expect(Object.keys(OWN)).toEqual(LANGUAGES.map((l) => l.id).filter((id) => id !== 'en'));
    // (Some are only there for modules. So no more than that none is missing.)
    expect(checkWords(import.meta.dirname, Object.fromEntries(Object.keys(OWN).map((id) => [id, {}])))).toEqual([]);
    for (const code of ['rate_limited', 'storage_full', 'quota_full', 'too_big', 'not_a_picture', 'consent_needed', 'locked', 'read_only', 'unknown_method']) expect(Object.keys(OWN.ja), code).toContain(trouble({ code }));
  });
  it('are the module’s own first, then the kit’s, then English', async () => {
    await speak('ja', { ja: { Save: '保管する', 'Add a card': 'カードを追加' } });
    expect([t('Save'), t('Add a card'), t('Cancel'), t('Something else'), document.documentElement.lang]).toEqual(['保管する', 'カードを追加', 'キャンセル', 'Something else', 'ja']);
  });
  it('are English, all of them, for a language that the module has no words in', async () => {
    await speak('ja', { 'zh-Hans': {} });
    expect([t('Cancel'), document.documentElement.lang]).toEqual(['Cancel', 'en']);
    await speak('constructor', {});
    expect(t('Cancel')).toBe('Cancel');
  });
  it('can be fetched, and a failure leaves English', async () => {
    await speak('ja', { ja: async () => ({ default: { Hello: 'こんにちは' } }) });
    expect(t('Hello')).toBe('こんにちは');
    await speak('ja', { ja: () => Promise.reject(new Error('offline')) });
    expect([t('Hello'), t('Cancel'), document.documentElement.lang]).toEqual(['Hello', 'Cancel', 'en']);
  });
  it('can come from a function that has them at once, and be called anything', async () => {
    await speak('ja', { ja: () => ({ Hello: 'こんにちは' }) });
    expect([t('Hello'), t('constructor')]).toEqual(['こんにちは', 'constructor']);
  });
  it('can be on their way while the page is drawn: it has the language already', async () => {
    await speak('en');
    const spoken = speak('ja', { ja: async () => ({ default: { Hello: 'こんにちは' } }) });
    expect([t('Hello'), language(), document.documentElement.lang, commas('a', 'b')]).toEqual(['Hello', 'ja', 'ja', 'a、b']);
    await spoken;
    expect(t('Hello')).toBe('こんにちは');
  });
  it('take values, and what is missing stays in sight', async () => {
    await speak('en');
    expect([t('{a} and {b}', { a: 'x {b}', b: 0 }), t('{a} and {b}', { a: '' })]).toEqual(['x {b} and 0', ' and {b}']);
    expect([0, 1, 2, 1234].map((n) => tn(n, '{n} card', '{n} cards'))).toEqual(['0 cards', '1 card', '2 cards', '1,234 cards']);
    await speak('ja', { ja: { '{n} cards': '{n}枚' } });
    expect(tn(1, '{n} card', '{n} cards')).toBe('1枚');
  });
  it('write numbers, lists and names as the language does', async () => {
    await speak('en');
    expect([num(1234.5), percent(0.934), commas('a', '', null, ['b', 'c'])]).toEqual(['1,234.5', '93%', 'a, b, c']);
    expect(['b10', 'B2', 'a'].sort(compareText)).toEqual(['a', 'B2', 'b10']);
    await speak('ja', { ja: {} });
    expect([commas('a', 'b'), named({ en: 'Cat', ja: '猫' }), named({ en: 'Cat' })]).toEqual(['a、b', '猫', 'Cat']);
  });
  it('say what an error means', async () => {
    await speak('en');
    expect(trouble({ code: 'rate_limited' })).toBe('That was a lot at once. Wait a minute.');
    expect(trouble({ code: 'rate_limited' }, '', { rate_limited: 'mine' })).toBe('mine');
    expect([trouble(new Error('x'), 'not saved'), trouble(null, 'not saved'), trouble({ code: 'constructor' }, 'no')]).toEqual(['not saved', 'not saved', 'no']);
    expect([{ title: ' A ' }, { title: '  ' }, { title: null, locked: true }].map(titleOf)).toEqual(['A', 'Untitled', 'Locked note']);
  });
  it('are found in a module however they are written, and nothing else is', () => {
    const folder = mkdtempSync(join(tmpdir(), 'kit-'));
    writeFileSync(
      join(folder, 'page.js'),
      `// t('not this')
      start({ run() { return { a: 1 }; }, title: 'My page' });
      t(done ? 'Not yet' : "It's done"); t(\`Plain\`); t(way === 'up' ? 'Higher' : WORDS['down']); t(nameOf('x')); t(\`\${n} of them\`);
      tn(all('b, c').length, '{n} card', '{n} cards'); t('Don\\u2019t (yet)', { a: t('Inner') }); format('no'); t(title);`,
    );
    const used = ['My page', 'Not yet', "It's done", 'Plain', 'Higher', '{n} cards', 'Don’t (yet)', 'Inner'];
    const has = (texts) => checkWords(folder, { ja: Object.fromEntries(texts.map((text) => [text, text])) });
    expect([has(used), has([...used, 'Old'])]).toEqual([[], ['ja has "Old", which nothing uses']]);
    expect(has([]).sort()).toEqual(used.map((text) => `ja has no "${text}"`).sort());
    rmSync(folder, { recursive: true });
  });
});

describe('dates', () => {
  it('are days, whatever the clocks do', () => {
    expect([addDays('2026-12-31', 1), addDays('2026-03-01', -1), addDays('2024-02-28', 1), daysBetween('2026-03-28', '2026-03-30'), daysBetween('2026-10-20', '2026-10-30')]).toEqual(['2027-01-01', '2026-02-28', '2024-02-29', 2, 10]);
    expect([dateOf('2026-02-30'), dateOf('soon'), dateOf(null), dayOf(dateOf('2026-02-28'))]).toEqual([null, null, null, '2026-02-28']);
    for (let i = 0, day = '2026-01-01'; i < 800; i++, day = addDays(day, 1)) expect(daysBetween('2026-01-01', day)).toBe(i);
  });
  it('end when one says', () => {
    const now = new Date(2026, 11, 31, 3, 59);
    expect([today({ now }), today({ now, endsAt: 4 }), today({ now: new Date(2026, 11, 31, 4), endsAt: 4 })]).toEqual(['2026-12-31', '2026-12-30', '2026-12-31']);
  });
  it('in few words', async () => {
    await speak('en');
    const now = new Date(2026, 11, 30, 10);
    expect(['2026-12-30', '2026-12-31', '2026-12-29', '2027-01-02', '2027-01-20', '2026-12-01', 'soon'].map((d) => dayText(d, now))).toEqual(['Today', 'Tomorrow', 'Yesterday', 'Sat', '20 Jan 2027', '1 Dec', 'soon']);
    const from = (hours) => relativeText(new Date(+now + hours * 3600_000), now);
    expect([0.5, -5, 20, -50, 24 * 90, 24 * 400, -24 * 700].map(from)).toEqual(['in 30 minutes', '5 hours ago', 'tomorrow', '2 days ago', 'in 3 months', 'in 13 months', '2 years ago']);
  });
});

describe('keys', () => {
  it('for undo and redo, on every keyboard', () => {
    const key = (k, more) => undoKey({ key: k, code: '', ctrlKey: true, ...more });
    expect([key('z'), key('Z', { shiftKey: true }), key('y'), key('я', { code: 'KeyZ' }), key('z', { altKey: true }), key('z', { ctrlKey: false }), key('z', { ctrlKey: false, metaKey: true }), key('a')]).toEqual(['undo', 'redo', 'redo', 'undo', null, null, 'undo', null]);
  });
});

describe('what changed in a text', () => {
  it('goes back in, around what others changed', () => {
    expect(backIn('a\nb\nc', 'a\nb\nc', 'a\nc')).toBe('a\nc');
    expect(backIn('new\na\nB\nc', 'a\nB\nc', 'a\nb\nc')).toBe('new\na\nb\nc');
    expect(backIn('a\nother\nc', 'a\nB\nc', 'a\nb\nc')).toBe(null);
    // Taken back already, in the editor: nothing to do any more.
    expect(backIn('a\nb\nc', 'a\nc', 'a\nb\nc')).toBe('a\nb\nc');
    expect(backIn('a\nb', 'a\nb\nc', 'a\nb')).toBe('a\nb');
  });
});

describe('the focus', () => {
  it('goes back to what was drawn anew, or only moved, and nowhere else', () => {
    const body = { name: 'body' };
    const item = (key) => ({ key, isConnected: true, dataset: { key }, closest: () => item(key), focus: () => (document.activeElement = made.get(key)) });
    const made = new Map(['a', 'b'].map((key) => [key, item(key)]));
    const root = { contains: (n) => [...made.values()].includes(n), querySelector: (s) => made.get(/"(.+)"/.exec(s)[1]) || null };
    vi.stubGlobal('CSS', { escape: (s) => s });
    Object.assign(document, { body, activeElement: made.get('a') });
    const without = (key) => () => {
      made.get(key).isConnected = false;
      made.delete(key);
      document.activeElement = body;
    };
    keepFocus(root, () => {
      without('a')();
      made.set('a', item('a'));
    });
    expect(document.activeElement).toBe(made.get('a')); // another one with the same key
    keepFocus(root, () => (document.activeElement = body));
    expect(document.activeElement).toBe(made.get('a')); // the same one, in another place
    keepFocus(root, () => made.get('b').focus());
    expect(document.activeElement).toBe(made.get('b')); // the drawing gave it to something
    keepFocus(root, without('b'), (key) => key === 'b' && made.get('a'));
    expect(document.activeElement).toBe(made.get('a'));
    document.activeElement = body;
    keepFocus(root, () => {}, () => made.get('a'));
    expect(document.activeElement).toBe(body); // it was not in there
    made.set('b', item('b'));
    document.activeElement = made.get('b');
    const beside = {};
    keepFocus(root, () => (without('b')(), (document.activeElement = beside)), () => made.get('a'));
    expect(document.activeElement).toBe(beside); // what had it is gone, and the drawing gave it to something outside
  });
});

describe('a dialog', () => {
  it('is sent with Ctrl+Enter, but not from its other buttons, nor while a word is being put together', async () => {
    const made = [];
    const node = (tag) => ({ tag, on: {}, style: {}, offsetHeight: 64, setAttribute() {}, append() {}, focus() {}, scrollIntoView() { end('scrolled'); }, remove() {}, showModal() {}, close() {}, matches: () => false, querySelector: () => null, querySelectorAll: () => [], addEventListener(name, fn) { this.on[name] = fn; } });
    Object.assign(document, { body: node('body'), documentElement: { dataset: {} }, querySelectorAll: () => [], createElement: (tag) => (made.push(node(tag)), made.at(-1)) });
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '0ms' }));
    const end = vi.fn();
    const gone = dialog({ title: 'Delete it?', actions: [{ label: 'Cancel', value: null }, { label: 'Delete', value: true, primary: true, danger: true }] }).then(end);
    const [cancel] = made.filter((n) => n.tag === 'button');
    const root = made.find((n) => n.tag === 'dialog');
    root.on.focusin({ target: {} }); // (a field: it is scrolled to above the buttons, and for the buttons the dialog stays where it is)
    const padding = [root.style.scrollPaddingBottom];
    root.on.focusin({ target: cancel });
    expect([...padding, root.style.scrollPaddingBottom]).toEqual(['64px', '']);
    const press = async (target, more) => {
      made.find((n) => n.tag === 'dialog').on.keydown({ key: 'Enter', ctrlKey: true, target, preventDefault() {}, stopPropagation() {}, ...more });
      await new Promise((r) => setTimeout(r));
    };
    await press(cancel);
    await press({}, { ctrlKey: false });
    await press({}, { isComposing: true });
    expect(end).not.toHaveBeenCalled();
    await press({});
    await gone;
    expect(end).toHaveBeenCalledWith(true);
  });
  it('makes a frame that is as tall as its page tall enough, for as long as it is open', async () => {
    const made = [];
    const node = (tag) => ({ tag, on: {}, style: {}, offsetHeight: tag === 'form' ? 158 : 0, setAttribute() {}, append() {}, focus() {}, remove() {}, showModal() {}, close() {}, scrollIntoView() {}, matches: () => false, querySelector: () => null, querySelectorAll: () => [], addEventListener(name, fn) { this.on[name] = fn; } });
    const style = {};
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    Object.assign(document, { body: node('body'), documentElement: { dataset: {}, style }, querySelectorAll: () => [], createElement: (tag) => (made.push(node(tag)), made.at(-1)) });
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '0ms' }));
    const heights = [];
    for (const overflowY of ['', 'hidden']) {
      Object.assign(style, { overflowY, minHeight: '' });
      made.length = 0;
      const gone = dialog({ title: 'Delete it?', actions: [{ label: 'Cancel', value: null }] });
      heights.push(style.minHeight);
      made.find((n) => n.tag === 'button').on.click();
      await gone;
      heights.push(style.minHeight);
    }
    expect(heights).toEqual(['', '', '190px', '']);
  });
});

describe('less motion', () => {
  it('is known by how long things take, however that is written', () => {
    const at = (time) => (vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => time })), reduced());
    expect(['0ms', ' 0ms', '0s', '300ms', '.3s', ''].map(at)).toEqual([true, true, true, false, false, false]);
  });
});

describe('copying', () => {
  it('works while the caret is in a field, where Safari first asks whether there is something', () => {
    const page = new EventTarget();
    vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
    vi.stubGlobal('removeEventListener', (name, fn, capture) => page.removeEventListener(name, fn, { capture })); // (Node doesn't know it in short)
    let held = '';
    const event = (name) => Object.assign(new Event(name, { cancelable: true }), { clipboardData: { setData: (type, text) => (held = text) } });
    document.execCommand = () => !page.dispatchEvent(event('beforecopy')) && !page.dispatchEvent(event('copy'));
    expect([copyText('1,200'), held]).toEqual([true, '1,200']);
    // (And what someone copies later is theirs again.)
    expect([document.execCommand(), held]).toEqual([false, '1,200']);
  });
});

describe('changes to a code block', () => {
  // The app's side: it takes a change only when the text is still the one it was made from, and tells the block about other
  // people's typing a little later.
  function app(code) {
    const a = { real: code, told: code, saved: [], lost: [] };
    a.write = vi.fn(async (next) => {
      const was = a.told;
      a.told = next;
      a.over = was;
      await null;
      a.over = null;
      const error = a.real !== was ? 'conflict' : a.refuse;
      if (!error) a.real = next;
      else if (a.told === next) a.told = was;
      if (error) throw Object.assign(new Error(error), { code: error });
    });
    a.block = changesTo({ read: () => a.told, write: a.write, saved: (c, was, now) => a.saved.push([was, now]), lost: (c, e) => a.lost.push([c.typed, e.code]), patience: 1000 });
    a.typed = (next) => (a.real = next);
    a.tell = () => {
      a.told = a.real;
      a.block.heard();
    };
    return a;
  }
  /** A line at the end of the list under `name`, or null when that is gone. */
  const add = (text, name = 'To do') => ({
    typed: text,
    edit(code) {
      const lines = code.split('\n');
      let at = lines.indexOf(name) + 1;
      if (!at) return null;
      while (lines[at]?.startsWith('- ')) at++;
      return lines.toSpliced(at, 0, `- ${text}`).join('\n');
    },
  });
  const settle = () => new Promise((r) => setTimeout(r));

  it('makes a change again on the newest text when someone else typed meanwhile', async () => {
    const a = app('To do\n- a\nDone');
    a.typed('Later\n- x\nTo do\n- a\n- theirs\nDone');
    a.block.make(add('mine'));
    expect(a.block.text()).toBe('To do\n- a\n- mine\nDone');
    await settle();
    expect(a.lost).toEqual([]);
    expect(a.block.text()).toBe('To do\n- a\n- mine\nDone'); // refused by now, and still on screen
    a.tell();
    expect(a.block.text()).toBe('Later\n- x\nTo do\n- a\n- theirs\n- mine\nDone');
    await settle();
    expect(a.real).toBe('Later\n- x\nTo do\n- a\n- theirs\n- mine\nDone');
    expect(a.block.waiting).toEqual([]);
    expect(a.saved).toHaveLength(1);
  });
  it('keeps the order of several changes, and what someone types all the while', async () => {
    const a = app('To do\nDone\n- ');
    for (let i = 0; i < 12; i++) {
      a.typed(`${a.real}${i}`);
      a.block.make(add(`c${i}`));
      expect(a.block.text()).toContain(`- c${i}\n`);
      if (i % 3 === 0) a.tell();
      await null;
      if (i % 4 === 1) a.tell();
      if (i % 5 === 0) await settle();
    }
    for (let i = 0; i < 30 && a.block.waiting.length; i++) {
      a.tell();
      await settle();
    }
    expect(a.real).toBe(`To do\n${Array.from({ length: 12 }, (_, i) => `- c${i}`).join('\n')}\nDone\n- 01234567891011`);
  });
  it('gives a change back that can’t be made any more, and goes on with the next one', async () => {
    const a = app('To do\nDoing\nDone\n- old');
    a.typed('To do\nDone\n- old');
    a.block.make(add('mine', 'Doing'));
    a.block.make(add('next'));
    a.tell();
    expect(a.block.text()).toBe('To do\n- next\nDone\n- old');
    await settle();
    expect(a.lost).toEqual([['mine', 'gone']]);
    expect(a.real).toBe('To do\n- next\nDone\n- old');
  });
  it('hears of the newer text before it hears of the refusal', async () => {
    const a = app('To do');
    a.typed('To do\n- theirs');
    a.block.make(add('mine'));
    a.tell();
    expect(a.block.text()).toBe('To do\n- theirs\n- mine');
    await settle();
    expect(a.real).toBe('To do\n- theirs\n- mine');
    expect(a.write).toHaveBeenCalledTimes(2);
  });
  it('says so when a change can’t be saved, and goes on with the next one', async () => {
    const a = app('To do');
    a.refuse = 'read_only';
    a.block.make(add('one'));
    await settle();
    expect(a.lost).toEqual([['one', 'read_only']]);
    expect(a.block.text()).toBe('To do');
    a.refuse = null;
    a.block.make(add('two'));
    await settle();
    expect(a.real).toBe('To do\n- two');
  });
  it('gives up when the newer text never comes', async () => {
    vi.useFakeTimers();
    const a = app('To do');
    a.typed('something else');
    a.block.make(add('one'));
    await vi.advanceTimersByTimeAsync(900);
    expect(a.lost).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    expect(a.lost).toEqual([['one', 'conflict']]);
  });
  it('sends nothing for a change with nothing to do any more', async () => {
    const a = app('To do\n- a');
    a.block.make({ edit: (code) => code });
    a.block.make(add('b'));
    await settle();
    expect(a.write).toHaveBeenCalledTimes(1);
    expect(a.saved).toEqual([['To do\n- a', 'To do\n- a\n- b']]);
  });
  it('goes on with the next one when the page can’t show that it was saved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let code = 'a';
    const block = changesTo({
      read: () => code,
      write: async (next) => (code = next),
      saved() {
        throw new Error('drawing');
      },
      lost() {},
    });
    for (const more of ['b', 'c']) {
      block.make({ edit: (now) => now + more });
      await settle();
    }
    expect(code).toBe('abc');
    vi.restoreAllMocks();
  });

  describe('taken back', () => {
    /** A block with a history, and a few words for it. */
    function pair(code) {
      const a = app(code);
      const changes = changesTo({ read: () => a.told, write: a.write, saved: (...all) => history.saved(...all), lost: () => history.lost() });
      const change = (edit, more) => changes.make({ edit, ...more });
      const history = historyOf({ changes: () => changes, change });
      let known = code;
      const tell = () => {
        if (a.real === known || a.real === a.over) return; // (the app only tells of something new, and of one's own change the SDK does nothing with)
        a.told = known = a.real;
        changes.heard();
      };
      return { a, change, history, tell };
    }
    const through = async () => {
      for (let i = 0; i < 9; i++) await settle();
    };
    it('several at once, each of them', async () => {
      const { a, change, history } = pair('a');
      for (const line of ['b', 'c', 'd']) change((code) => `${code}\n${line}`);
      await through();
      expect([history.can('undo'), history.can('redo')]).toEqual([true, false]);
      for (let i = 0; i < 3; i++) history.undo();
      await through();
      expect([a.real, history.can('undo'), history.can('redo')]).toEqual(['a', false, true]);
    });
    it('the one that was last then, not one that is made later', async () => {
      const one = pair('a\nb\nc');
      const without = (code) => code.replace('b\n', '');
      one.change(without);
      one.change(without); // (by then there is nothing to do)
      one.history.undo();
      await through();
      expect(one.a.real).toBe('a\nb\nc');
      one.change((code) => `${code}\nnew`);
      await through();
      expect(one.a.real).toBe('a\nb\nc\nnew');
      const two = pair('a');
      two.change((code) => `${code}\nb`);
      two.history.undo();
      two.change((code) => `x\n${code}`);
      await through();
      expect(two.a.real).toBe('x\na');
    });
    it('in turn, however quickly, while someone else types', async () => {
      for (let run = 1; run <= 200; run++) {
        let seed = run * 7919;
        const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
        const { a, change, history, tell } = pair('mine\ntheirs');
        let [now, back, theirs] = ['mine', false, 'theirs'];
        const done = { undo: [], redo: [] };
        const rest = async () => {
          for (let i = 0; i < 200; i++) await (i % 20 ? null : tell());
          back = false;
        };
        const go = (way, other) => {
          if (done[way].length) [now] = [done[way].pop(), done[other].push(now)];
          history[way]();
          back = true;
        };
        for (let i = 0; i < 15; i++) {
          const what = random();
          if (what < 0.2) a.typed(`${a.real}${i}`, (theirs += i));
          else if (what < 0.55) {
            if (back) await rest(); // (one sees first what was taken back)
            done.undo.push(now);
            done.redo.length = 0;
            now += `\nm${i}`;
            change((code) => code.replace('\ntheirs', `\nm${i}\ntheirs`));
          } else if (what < 0.85) go('undo', 'redo');
          else go('redo', 'undo');
          if (random() < 0.3) tell();
          for (let wait = random() * 12 - 4; wait > 0; wait--) await null;
        }
        await rest();
        expect(a.real, `run ${run}`).toBe(`${now}\n${theirs}`);
      }
    });
    it('not any more when something was lost, and the next one is asked for anew', async () => {
      let code = 'a';
      let answer;
      const write = (next) => new Promise((ok, no) => (answer = (refused) => (refused ? no({ code: 'read_only' }) : ok((code = next)))));
      const changes = changesTo({ read: () => code, write, saved: (...all) => history.saved(...all), lost: () => history.lost() });
      const add = (text) => changes.make({ edit: (now) => now + text });
      const history = historyOf({ changes: () => changes, change: (edit, more) => changes.make({ edit, ...more }) });
      add('1');
      add('2');
      history.undo();
      answer(true);
      await settle();
      add('3');
      history.undo();
      for (let i = 0; i < 5; i++) {
        answer();
        await settle();
      }
      expect(code).toBe('a2');
    });
  });
});

/** A server's storage for one key, that several devices use, and that can be slow and fail. lost: its next answer doesn't arrive; blind: whether something went
 *  over what another device had put there, unseen (the last words of a page that had something on its way). */
function serverOf(value = null) {
  const s = { value, at: value == null ? null : 'T0', n: 0, fail: null, lost: false, slow: () => Promise.resolve(), sets: 0 };
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const conflict = () => Object.assign(new Error('conflict'), { code: 'conflict', data: { value: clone(s.value), updated_at: s.at } });
  s.device = (me = {}) => ({
    async entry() {
      await s.slow();
      if (s.fail) throw Object.assign(new Error(s.fail), { code: s.fail });
      const now = { value: clone(s.value), updated_at: s.at };
      await s.slow();
      return now;
    },
    async set(key, next, { updatedAt } = {}) {
      const sent = clone(next);
      await s.slow();
      if (s.fail) throw Object.assign(new Error(s.fail), { code: s.fail });
      if (updatedAt !== undefined && updatedAt !== s.at) throw conflict();
      s.blind ||= updatedAt === undefined && s.by !== me;
      s.by = me;
      s.sets++;
      s.value = sent;
      s.at = `T${++s.n}`;
      const at = s.at;
      await s.slow();
      if (s.lost) {
        s.lost = false;
        throw Object.assign(new Error('network'), { code: 'network' });
      }
      return { updated_at: at };
    },
  });
  return s;
}
const keep = (s, fallback = {}, options) => kept('k', fallback, { store: s.device(), page: null, delay: 20, ...options });
/** A page that goes and comes back. */
function pageOf() {
  const page = Object.assign(new EventTarget(), { document: Object.assign(new EventTarget(), { visibilityState: 'visible' }) });
  const show = (state) => {
    page.document.visibilityState = state;
    page.document.dispatchEvent(new Event('visibilitychange'));
  };
  return Object.assign(page, { show, leave: () => page.dispatchEvent(new Event('pagehide')) });
}

describe('what is kept', () => {
  it('shows at once, and is saved a moment after the last change', async () => {
    vi.useFakeTimers();
    const s = serverOf();
    const it = keep(s, { sound: true });
    const states = [];
    it.onChange(() => states.push(it.state));
    await it.load();
    expect([it.value, it.ready, it.saving]).toEqual([{ sound: true }, true, false]);
    it.set({ sound: false });
    it.set((now) => ({ ...now, size: 3 }));
    expect([it.value, it.saving, s.sets]).toEqual([{ sound: false, size: 3 }, true, 0]);
    await vi.advanceTimersByTimeAsync(50);
    expect([s.value, s.sets, it.saving]).toEqual([{ sound: false, size: 3 }, 1, false]);
    expect(new Set(states).size).toBe(states.length); // (a new object each time, as React wants it)
  });
  it('goes without half an emoji: the server keeps nothing that has one in it', async () => {
    vi.useFakeTimers();
    const s = serverOf();
    const it = keep(s);
    await it.load();
    it.set({ title: '😀 a'.slice(1), list: [{ note: 'whole 😀, and \\ud83d written out' }], n: 1 });
    await vi.advanceTimersByTimeAsync(50);
    expect([s.value, it.saving]).toEqual([{ title: '\ufffd a', list: [{ note: 'whole 😀, and \\ud83d written out' }], n: 1 }, false]);
  });
  it('takes in what another device changed, field by field', async () => {
    vi.useFakeTimers();
    const s = serverOf({ a: 1, b: 1, c: 1 });
    const [one, two] = [keep(s), keep(s)];
    await Promise.all([one.load(), two.load()]);
    one.set((v) => ({ ...v, a: 2 }));
    two.set(({ c: _gone, ...v }) => ({ ...v, b: 2 }));
    await vi.advanceTimersByTimeAsync(100);
    expect(s.value).toEqual({ a: 2, b: 2 });
  });
  it('keeps what was changed before it was read', async () => {
    vi.useFakeTimers();
    const s = serverOf({ a: 1 });
    const it = keep(s);
    it.set((v) => ({ ...v, b: 2 }));
    await it.load();
    await vi.advanceTimersByTimeAsync(100);
    expect(s.value).toEqual({ a: 1, b: 2 });
  });
  it('tries again when saving failed, but not what can’t get better', async () => {
    vi.useFakeTimers();
    const s = serverOf();
    const it = keep(s);
    await it.load();
    s.fail = 'timeout';
    it.set({ a: 1 });
    await vi.advanceTimersByTimeAsync(1000);
    expect([it.error.code, it.saving, s.sets]).toEqual(['timeout', true, 0]);
    s.fail = null;
    await vi.advanceTimersByTimeAsync(3000);
    expect([it.error, it.saving, s.value]).toEqual([null, false, { a: 1 }]);
    s.fail = 'storage_full';
    it.set({ a: 2 });
    await vi.advanceTimersByTimeAsync(1000);
    s.fail = null;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s.value).toEqual({ a: 1 });
    it.set({ a: 3 });
    await vi.advanceTimersByTimeAsync(1000);
    expect([s.value, it.error]).toEqual([{ a: 3 }, null]);
  });
  it('sends what was changed while it was being saved', async () => {
    vi.useFakeTimers();
    const s = serverOf();
    const it = keep(s);
    await it.load();
    s.slow = () => new Promise((r) => setTimeout(r, 300));
    it.set({ a: 1 });
    await vi.advanceTimersByTimeAsync(100);
    it.set({ a: 2 });
    await vi.advanceTimersByTimeAsync(3000);
    expect([s.value, s.sets, it.saving]).toEqual([{ a: 2 }, 2, false]);
  });
  it('isn’t undone by an answer from before it was saved', async () => {
    const s = serverOf({ a: 1 });
    const it = keep(s, {}, { delay: 0 });
    await it.load();
    let go;
    let times = 0;
    s.slow = () => (++times === 2 ? new Promise((r) => (go = r)) : Promise.resolve()); // the reading has looked, and its answer is on its way
    const reading = it.load();
    await vi.waitFor(() => expect(go).toBeTypeOf('function'));
    it.set({ a: 2 });
    await it.flush();
    go();
    await reading;
    expect([it.value, s.value]).toEqual([{ a: 2 }, { a: 2 }]);
  });
  it('may be changed in place', async () => {
    vi.useFakeTimers();
    const s = serverOf();
    const fallback = { list: [] };
    const it = keep(s, fallback);
    const push = (x) => it.set((v) => (v.list.push(x), v));
    push('before it was read');
    await it.load();
    await vi.advanceTimersByTimeAsync(100);
    expect(s.value).toEqual({ list: ['before it was read'] });
    s.value = { ...s.value, theirs: 1 };
    s.at = 'T9';
    push('b');
    await vi.advanceTimersByTimeAsync(100);
    expect(s.value).toEqual({ list: ['before it was read', 'b'], theirs: 1 });
    [s.value, s.at] = [null, null]; // (all of it was deleted in the settings)
    await it.load();
    expect(it.value).toEqual({ list: [] });
  });
  it('is what was said last, also when the answer to what was sent before got lost', async () => {
    vi.useFakeTimers();
    const s = serverOf({ on: false });
    const it = keep(s);
    await it.load();
    s.lost = true;
    it.set({ on: true });
    await vi.advanceTimersByTimeAsync(100);
    expect([s.value, it.error.code]).toEqual([{ on: true }, 'network']);
    it.set({ on: false });
    await vi.advanceTimersByTimeAsync(60_000);
    expect([it.value, s.value, it.error]).toEqual([{ on: false }, { on: false }, null]);
  });
  it('is saved also when the page can’t draw it', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const s = serverOf();
    const it = keep(s);
    await it.load();
    it.onChange(() => {
      throw new Error('drawing');
    });
    it.set({ a: 1 });
    await vi.advanceTimersByTimeAsync(100);
    expect([s.value, it.saving]).toEqual([{ a: 1 }, false]);
    vi.restoreAllMocks();
  });
  it('is sent when the page is hidden or goes, and again when that failed and the page is back', async () => {
    vi.useFakeTimers();
    const s = serverOf();
    const page = pageOf();
    const it = keep(s, {}, { page, delay: 600 });
    await it.load();
    it.set({ a: 1 });
    page.show('hidden');
    await vi.advanceTimersByTimeAsync(0);
    expect(s.value).toEqual({ a: 1 });
    page.show('visible');
    it.set({ a: 2 });
    s.fail = 'network';
    page.leave();
    await vi.advanceTimersByTimeAsync(0);
    s.fail = null;
    page.show('visible');
    await vi.advanceTimersByTimeAsync(60_000);
    expect([s.value, it.saving]).toEqual([{ a: 2 }, false]);
  });
  it('says nothing when it can’t be read again on coming back', async () => {
    vi.useFakeTimers();
    const s = serverOf({ a: 1 });
    const page = pageOf();
    const it = keep(s, {}, { page });
    await it.load();
    await vi.advanceTimersByTimeAsync(20_000);
    s.fail = 'network';
    page.show('visible');
    await vi.advanceTimersByTimeAsync(0);
    expect([it.error, it.value]).toEqual([null, { a: 1 }]);
    s.fail = null;
    [s.value, s.at] = [{ a: 2 }, 'T9'];
    page.show('visible');
    await vi.advanceTimersByTimeAsync(0);
    expect(it.value).toEqual({ a: 2 });
  });
  it('is what was said last, also when several answers got lost and another device went on with the one that arrived', async () => {
    vi.useFakeTimers();
    const s = serverOf({ on: false });
    const it = keep(s);
    await it.load();
    s.lost = true;
    it.set({ on: true });
    await vi.advanceTimersByTimeAsync(30);
    s.fail = 'network';
    it.set({ on: true, size: 1 });
    await vi.advanceTimersByTimeAsync(30);
    s.fail = null;
    [s.value, s.at] = [{ ...s.value, theirs: 1 }, 'T9'];
    it.set({ on: false, size: 1 });
    await vi.advanceTimersByTimeAsync(60_000);
    expect([it.value, s.value]).toEqual([{ on: false, size: 1, theirs: 1 }, { on: false, size: 1, theirs: 1 }]);
  });
  it('is on its way until the server has it, and that it isn’t saved is no news each time that it is tried', async () => {
    vi.useFakeTimers();
    const s = serverOf();
    const it = keep(s);
    await it.load();
    const saving = [];
    it.onChange(() => saving.push(it.saving));
    s.slow = () => new Promise((r) => setTimeout(r, 300));
    s.fail = 'network';
    it.set({ a: 1 });
    await vi.advanceTimersByTimeAsync(30_000);
    s.fail = null;
    await vi.advanceTimersByTimeAsync(60_000);
    expect([saving.pop(), new Set(saving)]).toEqual([false, new Set([true])]);
  });
  it('is saved also when it couldn’t be read at first', async () => {
    vi.useFakeTimers();
    const s = serverOf({ a: 1 });
    const it = keep(s);
    s.fail = 'network';
    await it.load().catch(() => {});
    it.set((v) => ({ ...v, b: 2 }));
    await vi.advanceTimersByTimeAsync(10_000);
    expect([it.error.code, it.saving]).toEqual(['network', true]);
    s.fail = null;
    await vi.advanceTimersByTimeAsync(60_000);
    expect([s.value, it.error, it.saving]).toEqual([{ a: 1, b: 2 }, null, false]);
  });
  // Each device has two fields of its own, and all of them share one. What is changed goes back to what it was, too, which is where a device may take its own
  // change for someone else's. RUNS=5000 npx vitest run module-sdk/kit/kit.test.js
  it('loses nothing that was said last and brings nothing back, and comes to rest, whatever happens in between', async () => {
    vi.useFakeTimers();
    for (let run = 1; run <= (Number(process.env.RUNS) || 100); run++) {
      let seed = run * 7919;
      const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
      const some = (list) => list[Math.floor(random() * list.length)];
      const s = serverOf(random() < 0.5 ? null : { all: 0 });
      s.slow = () => new Promise((r) => setTimeout(r, random() * 400));
      const pages = Array.from({ length: some([1, 2, 3]) }, pageOf);
      const all = pages.map((page) => keep(s, { all: 0 }, { page }));
      for (let part = 1; part <= 2; part++) {
        const rest = async () => {
          const loads = all.map((it) => it.load());
          await vi.advanceTimersByTimeAsync(60_000);
          await Promise.all(loads);
        };
        await rest();
        const last = all.map(() => ({}));
        s.blind = false;
        for (let i = 0; i < 20; i++) {
          const d = Math.floor(random() * all.length);
          const what = random();
          s.fail = random() < 0.3 ? 'timeout' : null;
          s.lost = random() < 0.3;
          if (what < 0.1) all[d].load().catch(() => {});
          else if (what < 0.2) pages[d].show('hidden');
          else if (what < 0.3) pages[d].show('visible');
          else if (what < 0.4) pages[d].leave();
          else {
            const key = some([`a${d}`, `b${d}`, 'all']);
            last[d][key] = some([0, 1, 2, undefined]);
            const put = (v) => (last[d][key] === undefined ? delete v[key] : (v[key] = last[d][key]), v);
            all[d].set((v) => put(random() < 0.5 ? v : { ...v }));
          }
          await vi.advanceTimersByTimeAsync(random() * (what < 0.4 ? 2000 : 500));
        }
        [s.fail, s.lost] = [null, false];
        await rest();
        await rest();
        const { sets } = s;
        await vi.advanceTimersByTimeAsync(60_000);
        expect(s.sets, `run ${run}.${part}`).toBe(sets);
        for (const it of all) expect([it.value, it.saving, it.error], `run ${run}.${part}`).toEqual([s.value ?? { all: 0 }, false, null]);
        if (s.blind) continue;
        for (const key of new Set(last.flatMap(Object.keys))) expect(last.filter((l) => key in l).map((l) => l[key]), `run ${run}.${part}: ${key}`).toContain(s.value?.[key]);
      }
    }
  });
  it('merges field by field, and takes mine of anything else', () => {
    expect(mergeFields({ a: 2, b: 1 }, { a: 1, b: 3, c: 1 }, { a: 1, b: 1 })).toEqual({ a: 2, b: 3, c: 1 });
    expect(mergeFields({ a: 1 }, { a: 1, b: 1 }, { a: 1, b: 1 })).toEqual({ a: 1 });
    expect(mergeFields([1], [2], [3])).toEqual([1]);
    expect(mergeFields({ a: 1 }, { b: 1 }, null)).toEqual({ a: 1, b: 1 });
  });
});

describe('keeping up', () => {
  it('tries again with longer and longer waits, and once more when asked meanwhile', async () => {
    vi.useFakeTimers();
    const at = [];
    let fail = 'timeout';
    const load = retrying(
      async () => {
        at.push(Date.now());
        await new Promise((r) => setTimeout(r, 100));
        if (fail) throw Object.assign(new Error(fail), { code: fail });
      },
      { first: 1000, most: 3000 },
    );
    const start = Date.now();
    load();
    load();
    await vi.advanceTimersByTimeAsync(9000);
    expect(at.map((x) => x - start)).toEqual([0, 1100, 3200, 6300]);
    expect(load.error.code).toBe('timeout');
    fail = null;
    await vi.advanceTimersByTimeAsync(10_000);
    expect([at.length, load.error]).toEqual([5, null]);
    load();
    load();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(at.length).toBe(7);
    fail = 'timeout';
    const again = Date.now();
    load();
    await vi.advanceTimersByTimeAsync(2000);
    expect(at.slice(7).map((x) => x - again)).toEqual([0, 1100]); // (after a success it waits as short as at first)
    fail = 'locked';
    await vi.advanceTimersByTimeAsync(600_000);
    expect(at.length).toBe(10);
  });
  it('stops, also while it runs; and reads again what was opened while it was read as locked', async () => {
    vi.useFakeTimers();
    let code = 'timeout';
    const job = vi.fn(async () => {
      const now = code;
      await new Promise((r) => setTimeout(r, 100));
      if (now) throw Object.assign(new Error(now), { code: now });
    });
    const load = retrying(job);
    load();
    load.stop();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(job).toHaveBeenCalledTimes(1);
    code = 'locked';
    load();
    code = null;
    load();
    await vi.advanceTimersByTimeAsync(600_000);
    expect([job.mock.calls.length, load.error]).toEqual([3, null]);
  });
  it('asks at most so often, and doesn’t forget the last', async () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    let paused = false;
    const ask = atMost(fn, 3000, { paused: () => paused });
    for (let i = 0; i < 50; i++) {
      ask();
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(fn).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(3000);
    expect(fn).toHaveBeenCalledTimes(3);
    paused = true;
    ask();
    await vi.advanceTimersByTimeAsync(9000);
    expect(fn).toHaveBeenCalledTimes(3);
    paused = false;
    vi.setSystemTime(Date.now() - 3600_000); // (somebody put the clock back)
    ask();
    await vi.advanceTimersByTimeAsync(3000);
    expect(fn).toHaveBeenCalledTimes(4);
  });
  it('does many things a few at a time, and all of them when one fails', async () => {
    let now = 0;
    let most = 0;
    const done = [];
    const work = async (n) => {
      most = Math.max(most, ++now);
      await new Promise((r) => setTimeout(r));
      now--;
      if (n === 3) throw new Error('three');
      done.push(n);
    };
    await expect(eachAtOnce([1, 2, 3, 4, 5, 6, 7], work, 3)).rejects.toThrow('three');
    expect([most, done.sort()]).toEqual([3, [1, 2, 4, 5, 6, 7]]);
    await eachAtOnce([], work);
  });
});

describe('kit.css', () => {
  it('shows where the focus is on a pressed button too, in a contrast theme', () => {
    const css = readFileSync(new URL('./kit.css', import.meta.url), 'utf8');
    const contrast = css.slice(css.indexOf('@media (forced-colors: active)'));
    const pressed = contrast.split('\n').filter((line) => /^\s*\.button:is\(/.test(line));
    expect(pressed.length).toBeGreaterThan(0);
    for (const line of pressed) expect(line).toContain(':not(:focus-visible)');
  });
});
