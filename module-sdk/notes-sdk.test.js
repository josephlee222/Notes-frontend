import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The app's side of the messages, as far as a code block's text goes.
let sdk;
let hears;
const does = {}; // what the page listens to besides that
const sent = [];
const host = { postMessage: (msg) => sent.push(msg) };
const tell = (data) => hears({ source: host, data: { jsonrpc: '2.0', ...data } });
const shows = (code) => tell({ method: 'host.context', params: { code, editable: true } });
const answer = (i, error) => tell({ id: sent[i].id, ...(error ? { error: { message: 'No', data: { code: error } } } : { result: null }) });

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal('window', { parent: host, addEventListener: (type, fn) => (type === 'message' ? (hears = fn) : (does[type] = fn)), removeEventListener: (type, fn) => does[type] === fn && delete does[type] });
  sent.length = 0;
  vi.resetModules();
  sdk = await import('./notes-sdk.js');
  shows('A');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const said = () => sdk.context().code;

describe('a code block’s text', () => {
  it('is the newest one while older ones come back', () => {
    for (const code of ['B', 'C']) sdk.block.update(code);
    expect(sent.map((m) => m.params)).toEqual([{ code: 'B', was: 'A' }, { code: 'C', was: 'B' }]);
    shows('B');
    expect(said()).toBe('C');
    shows('C');
    expect(said()).toBe('C');
  });
  it('is not taken for someone else’s when a third change brings the first one back', () => {
    const heard = [];
    for (const code of ['B', 'A', 'B']) sdk.block.update(code);
    sdk.onContext(({ code }) => heard.push(code));
    for (const code of ['B', 'A', 'B']) shows(code);
    expect(heard).toEqual(['B', 'B', 'B', 'B']);
    shows('A');
    expect(said()).toBe('A');
  });
  it('is someone else’s when it isn’t one of ours, or ours was long ago', () => {
    sdk.block.update('B');
    shows('X');
    expect(said()).toBe('X');
    for (const code of ['Y', 'Z']) sdk.block.update(code);
    vi.advanceTimersByTime(11_000);
    shows('Y');
    expect(said()).toBe('Y');
  });
  it('goes back when the app doesn’t take it, and only that one is forgotten', async () => {
    for (const code of ['B', 'A']) sdk.block.update(code);
    const last = sdk.block.update('B').catch((e) => e.code);
    answer(2, 'conflict');
    expect(await last).toBe('conflict');
    expect(said()).toBe('A');
    shows('B');
    expect(said()).toBe('A');
  });
  it('stays when someone else has made the same change just before', async () => {
    const mine = sdk.block.update('B').catch((e) => e.code);
    shows('B');
    answer(0, 'conflict');
    expect(await mine).toBe('conflict');
    expect(said()).toBe('B');
  });
});

describe('the focus in the dialog of a menu action', () => {
  const page = { body: {}, documentElement: { dataset: {} } };
  const open = async (type) => {
    page.activeElement = page.body;
    page.querySelectorAll = (what) => (what === '[data-focus]' ? ['first', 'last'].map((name) => ({ focus: () => (page.activeElement = name) })) : []);
    vi.stubGlobal('document', page);
    for (const type of ['focus', 'keydown', 'pointerdown']) delete does[type];
    const said = sdk.connect();
    tell({ id: sent.at(-1).id, result: { hostApi: 2, slot: { type } } });
    await said;
  };
  it('goes to what asks for it, as soon as the page may move it', async () => {
    await open('note_action');
    does.focus({ type: 'focus' });
    expect(page.activeElement).toBe('last'); // (of a page with a dialog of its own over it, that one's)
    page.activeElement = page.body; // (Safari: nothing yet)
    for (const key of ['Tab', 'Escape']) does.keydown({ type: 'keydown', key });
    expect(page.activeElement).toBe(page.body);
    does.keydown({ type: 'keydown', key: 'a' });
    expect(page.activeElement).toBe('last');
  });
  it('stays where the person put it, and is left alone elsewhere', async () => {
    await open('note_action');
    page.activeElement = 'button';
    does.focus({ type: 'focus' });
    does.keydown({ type: 'keydown', key: 'a' });
    expect(page.activeElement).toBe('button');
    page.activeElement = page.body;
    does.pointerdown({ type: 'pointerdown' }); // (on words of the page, to copy them)
    for (const type of ['focus', 'keydown']) does[type]?.({ type, key: 'Control' });
    expect(page.activeElement).toBe(page.body);
    await open('panel');
    expect(does.focus).toBe(undefined);
  });
});

describe('the look of the app', () => {
  const told = { mode: 'dark', colors: { primary: '#aabbcc', onSnack: '#111111' }, font: 'Inter, sans-serif', radius: 16, motion: { ease: 'ease-in', short: 100, medium: 250 } };
  let root;
  let styles;
  beforeEach(() => {
    const vars = {};
    root = { vars, style: { setProperty: (name, value) => (vars[name] = value) }, dataset: {}, getBoundingClientRect: () => ({ height: 187 }) };
    styles = [];
    vi.stubGlobal('document', { documentElement: root, createElement: () => ({}), head: { appendChild: (style) => (styles.push(style), style) } });
  });
  const reply = async (what) => {
    tell({ id: sent.at(-1).id, ...what });
    for (let i = 0; i < 4; i++) await null;
  };

  it('becomes CSS variables, whatever colours the app has', () => {
    const heard = vi.fn();
    sdk.onTheme(heard);
    tell({ method: 'host.theme', params: told });
    expect(root.vars).toEqual({ '--notes-primary': '#aabbcc', '--notes-on-snack': '#111111', '--notes-font': 'Inter, sans-serif', '--notes-radius': '16px', '--notes-ease': 'ease-in', '--notes-short': '100ms', '--notes-medium': '250ms' });
    expect([root.style.colorScheme, root.dataset.theme]).toEqual(['dark', 'dark']);
    expect([heard.mock.calls[0][0], sdk.theme()]).toEqual([told, told]);
    sdk.applyTheme({ ...told, motion: { ...told.motion, reduced: true } });
    expect([root.vars['--notes-short'], root.vars['--notes-medium']]).toEqual(['0ms', '0ms']);
  });
  it('says where the background is black', () => {
    for (const [mode, black, there] of [['dark', true, true], ['light', true, false], ['dark', false, false]]) {
      sdk.applyTheme({ ...told, mode, look: { accent: 'amber', tinted: false, black } });
      expect('black' in root.dataset).toBe(there);
    }
  });
  it('has the text size that was chosen, in percent of the browser’s own', () => {
    for (const [textSize, size] of [[undefined, ''], [1, ''], [1.1, '110%'], [0.9, '90%'], [1, '']]) {
      sdk.applyTheme({ ...told, textSize });
      expect(root.style.fontSize).toBe(size);
    }
  });
  it('asks for a font that devices don’t have, once, and for another one when that is chosen', async () => {
    sdk.applyTheme(told);
    expect(sent).toEqual([]);
    sdk.applyTheme({ ...told, fontId: 'inter' });
    sdk.applyTheme({ ...told, fontId: 'inter', mode: 'light' });
    expect(sent.map((m) => m.method)).toEqual(['host.font']);
    await reply({ result: { css: '@font-face { font-family: Inter }' } });
    expect(styles.map((s) => s.textContent)).toEqual(['@font-face { font-family: Inter }']);
    sdk.applyTheme({ ...told, fontId: 'nunito' });
    sdk.applyTheme({ ...told, fontId: 'literata' });
    expect(sent).toHaveLength(3);
    tell({ id: sent[1].id, result: { css: 'late' } });
    await reply({ result: { css: '@font-face { font-family: Literata }' } });
    expect(styles.map((s) => s.textContent)).toEqual(['@font-face { font-family: Literata }']);
    sdk.applyTheme(told);
    await reply({});
    expect([sent.length, styles[0].textContent]).toEqual([3, '']);
  });
  it('goes on without the font where the app can’t give it, and asks again with the next theme', async () => {
    sdk.applyTheme({ ...told, fontId: 'inter' });
    await reply({ error: { code: -32601, message: 'Unknown method' } });
    expect(styles).toEqual([]);
    sdk.applyTheme({ ...told, fontId: 'inter' });
    expect(sent).toHaveLength(2);
  });
  it('is there before a code block says how tall it is, its font too, unless that takes long', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const asked = () => sent.map((m) => m.method);
    for (const [fontId, wait, before] of [[undefined, 0, ['host.hello', 'ui.resize']], ['inter', 250, ['host.hello', 'host.font']], ['nunito', 300, ['host.hello', 'host.font', 'ui.resize']]]) {
      sent.length = 0;
      sdk.connect();
      await reply({ result: { slot: { type: 'codeblock' }, theme: { ...told, fontId } } });
      await vi.advanceTimersByTimeAsync(wait);
      expect(asked()).toEqual(before);
      if (fontId === 'inter') {
        await reply({ result: { css: '@font-face { font-family: Inter }' } });
        await vi.advanceTimersByTimeAsync(0);
        expect(asked()).toEqual([...before, 'ui.resize']);
      }
      sdk.fitHeight()();
    }
  });
});

describe('what the person allows', () => {
  const connect = async (hello) => {
    vi.stubGlobal('document', { documentElement: { dataset: {} } });
    const said = sdk.connect();
    tell({ id: sent.at(-1).id, result: { hostApi: 2, slot: { type: 'page' }, granted: ['storage'], ...hello } });
    await said;
  };
  it('is known, and more can be asked for', async () => {
    await connect({ optional: ['notes.read', 'labels.read'] });
    const { permissions } = sdk;
    expect(['storage', 'notes.read', 'uploads'].map((name) => [permissions.has(name), permissions.canAsk(name)])).toEqual([[true, false], [false, true], [false, false]]);
    const before = sent.length;
    expect(await permissions.ask('storage')).toBe(true); // (nobody has to be asked)
    expect(sent).toHaveLength(before);

    const heard = vi.fn();
    const stop = permissions.onChange(heard);
    const asked = permissions.ask('notes.read', 'labels.read');
    expect(sent.at(-1)).toMatchObject({ method: 'permissions.ask', params: { names: ['notes.read', 'labels.read'] } });
    tell({ method: 'host.granted', params: { granted: ['labels.read', 'notes.read', 'storage'] } });
    tell({ id: sent.at(-1).id, result: { granted: true } });
    expect(await asked).toBe(true);
    expect(heard).toHaveBeenCalledWith(['labels.read', 'notes.read', 'storage']);
    expect([permissions.has('notes.read'), permissions.canAsk('notes.read')]).toEqual([true, false]);
    stop();
    tell({ method: 'host.granted', params: { granted: ['storage'] } }); // (taken back in Settings)
    expect([heard.mock.calls.length, permissions.has('notes.read')]).toEqual([1, false]);
  });
  it('is all there is in an older app, which can’t ask', async () => {
    await connect({});
    expect(sdk.permissions.canAsk('notes.read')).toBe(false);
    const asked = sdk.permissions.ask('notes.read').catch((e) => e.code);
    tell({ id: sent.at(-1).id, error: { code: -32601, message: 'Unknown method permissions.ask' } });
    expect(await asked).toBe('unknown_method');
  });
});

it('asks the app to scroll, whatever it answers', async () => {
  const done = sdk.ui.reveal({ getBoundingClientRect: () => ({ top: 5, bottom: 9, left: 1 }) });
  expect(sent.at(-1)).toMatchObject({ method: 'ui.reveal', params: { top: 5, bottom: 9 } });
  answer(sent.length - 1, 'whatever');
  expect(await done).toBe(undefined);
});

it('says what a value is written over, and gives it back with its time', async () => {
  sdk.storage.set('a', 1);
  sdk.storage.set('a', 2, { updatedAt: 't1' });
  sdk.storage.set('a', 3, { updatedAt: null });
  expect(sent.map((m) => m.params)).toEqual([{ key: 'a', value: 1 }, { key: 'a', value: 2, updated_at: 't1' }, { key: 'a', value: 3, updated_at: null }]);
  const entry = sdk.storage.entry('a');
  tell({ id: sent.at(-1).id, result: { value: 5, updated_at: 't2' } });
  expect(await entry).toEqual({ value: 5, updated_at: 't2' });
});

it('offers a package under its name, and waits for as long as the person looks at it', async () => {
  const zip = new File(['PK'], 'water-1.0.0.zip');
  const pack = { isConnected: true, focus: vi.fn() };
  const page = { body: {}, activeElement: pack };
  vi.stubGlobal('document', page);
  const answer = sdk.packages.offer(zip);
  sdk.packages.offer(zip, { name: 'other.zip' });
  expect(sent.map((m) => [m.method, m.params.name])).toEqual([['packages.offer', 'water-1.0.0.zip'], ['packages.offer', 'other.zip']]);
  page.activeElement = page.body; // (the app's window took the focus)
  vi.advanceTimersByTime(20 * 60_000);
  tell({ id: sent[0].id, result: { saved: true, installed: null } });
  expect(await answer).toEqual({ saved: true, installed: null });
  expect(pack.focus).toHaveBeenCalled();
});

it('asks for what is shared, and lets the app ask before something is', async () => {
  vi.stubGlobal('document', { body: {}, activeElement: null });
  const { gallery } = sdk;
  const all = [gallery.list(), gallery.get('a'), gallery.take('a'), gallery.remove('b'), gallery.share({ kind: 'deck', title: 'Words', content: { cards: [] } }), gallery.report({ id: 'a', title: 'Spam', more: 1 })];
  expect(sent.map(({ method, params }) => [method, params])).toEqual([
    ['gallery.list', {}],
    ['gallery.get', { id: 'a' }],
    ['gallery.take', { id: 'a' }],
    ['gallery.remove', { id: 'b' }],
    ['gallery.share', { kind: 'deck', title: 'Words', content: { cards: [] } }],
    ['gallery.report', { id: 'a', title: 'Spam' }],
  ]);
  vi.advanceTimersByTime(20 * 60_000); // (the last two wait for the person, and the others don't)
  for (const one of all.slice(0, 4)) await expect(one).rejects.toMatchObject({ code: 'timeout' });
  tell({ id: sent[4].id, result: null });
  tell({ id: sent[5].id, result: true });
  expect(await Promise.all(all.slice(4))).toEqual([null, true]);
  const item = gallery.get('a');
  tell({ id: sent[6].id, result: { item: { id: 'a', content: 1 } } });
  expect(await item).toEqual({ id: 'a', content: 1 });
});

it('says who it is as the page goes, while browsers no longer do', async () => {
  vi.stubGlobal('document', { documentElement: { style: {}, dataset: {} }, addEventListener: () => {} });
  const ready = sdk.connect();
  tell({ id: sent[0].id, result: { bye: 'word', slot: { type: 'page' } } });
  await ready;
  sdk.storage.set('a', 1);
  does.pagehide();
  sdk.storage.set('a', 2);
  does.pageshow();
  sdk.storage.set('a', 3);
  expect(sent.slice(1).map((m) => m.bye)).toEqual([undefined, 'word', undefined]);
});

describe('the app bar', () => {
  const page = { scrollTop: 0 };
  let scrolls;
  beforeEach(async () => {
    page.scrollTop = 0;
    const root = { dataset: {}, style: { setProperty: () => {} } };
    vi.stubGlobal('document', { documentElement: root, scrollingElement: page, addEventListener: (type, fn) => type === 'scroll' && (scrolls = fn) });
  });
  const hello = async (result) => {
    const done = sdk.connect();
    tell({ id: sent.at(-1).id, result });
    await done;
    sent.length = 0;
  };
  const press = (rev, id, value) => tell({ method: 'host.bar', params: { rev, id, value } });
  const last = () => sent.at(-1).params;

  it('does nothing in an app that has none for modules', async () => {
    await hello({ hostApi: 2, slot: { type: 'page' } });
    expect(sdk.bar.here).toBe(false);
    sdk.bar.set({ title: 'Board' });
    sdk.bar.search();
    sdk.bar.cover('dim', () => {})();
    expect(sent).toEqual([]);
  });
  it('gets what is on screen, without the functions, and only when it changed', async () => {
    await hello({ hostApi: 2, bar: true });
    const run = vi.fn();
    const look = (n) => ({ title: 'Board', back: () => run(`back ${n}`), actions: [null, { id: 'a', icon: 'M1 1z', label: 'A', onPress: () => run(`a ${n}`) }], menu: [false, { label: 'X', onPick: () => run(`x ${n}`) }] });
    sdk.bar.set(look(1));
    expect(sent).toHaveLength(1);
    expect(last()).toMatchObject({ rev: 1, title: 'Board', scrolled: false, actions: [{ id: 'a', icon: 'M1 1z', label: 'A' }], menu: [{ label: 'X' }] });
    expect(JSON.stringify(sent)).toBe(JSON.stringify(structuredClone(sent)));
    sdk.bar.set(look(2));
    expect(sent).toHaveLength(1);
    press(1, 'action/a');
    press(1, 'menu/0');
    press(1, 'back');
    press(1, 'menu/7');
    expect(run.mock.calls.flat()).toEqual(['a 2', 'x 2', 'back 2']);
  });
  it('does what a menu said when it was pressed, but goes back from where the page is now', async () => {
    await hello({ hostApi: 2, bar: true });
    const run = vi.fn();
    sdk.bar.set({ title: 'Deck', depth: 1, back: () => run('leave'), menu: [{ label: 'One', onPick: () => run('one') }] });
    sdk.bar.set({ title: 'Home', menu: [{ label: 'Two', onPick: () => run('two') }] });
    press(1, 'menu/0');
    press(1, 'back');
    expect(run.mock.calls.flat()).toEqual(['one']);
  });
  it('keeps what is typed until the page has seen it', async () => {
    await hello({ hostApi: 2, bar: true });
    let text = '';
    const show = () => sdk.bar.set({ title: 'Board', search: { value: text, placeholder: 'Search', onInput: (now) => ((text = now), show()) } });
    show();
    expect(last().search).toEqual({ value: '', placeholder: 'Search', seen: 0 });
    press(1, 'search', { text: 'a', n: 1 });
    expect(last().search).toEqual({ value: 'a', placeholder: 'Search', seen: 1 });
  });
  it('doesn’t say that the page has seen it before the page answers, when something else changes in the bar', async () => {
    await hello({ hostApi: 2, bar: true });
    let text = '';
    const show = () => sdk.bar.set({ title: 'Board', search: { value: text, onInput: (now) => (text = now) } });
    show();
    press(1, 'search', { text: 'ab', n: 2 });
    page.scrollTop = 40;
    scrolls();
    sdk.bar.cover('clear', () => {})();
    expect(sent).toHaveLength(4);
    expect(last().search).toMatchObject({ value: '', seen: 0 });
    show();
    expect(last().search).toMatchObject({ value: 'ab', seen: 2 });
  });
  it('takes a late answer for what it is, and a value of the page’s own for the last word', async () => {
    await hello({ hostApi: 2, bar: true });
    const show = (value, more) => sdk.bar.set({ title: 'Board', search: { value, onInput: () => {} }, ...more });
    const now = () => [last().search.value, last().search.seen];
    show('');
    press(1, 'search', { text: 'w', n: 1 });
    press(1, 'search', { text: 'wa', n: 2 });
    show('', { progress: 0.3 }); // something else changed while it waits
    expect(now()).toEqual(['', 0]);
    show('w');
    expect(now()).toEqual(['w', 1]);
    press(1, 'search', { text: 'wat', n: 3 });
    show('wa');
    show('w'); // answers that come in the wrong order
    expect(now()).toEqual(['w', 2]);
    show('wat');
    expect(now()).toEqual(['wat', 3]);
    show('');
    expect(now()).toEqual(['', 3]);
    press(1, 'search', { text: 'x', n: 4 });
    show('water');
    expect(now()).toEqual(['water', 4]);
  });
  it('starts afresh when the page says hello again', async () => {
    await hello({ hostApi: 2, bar: true });
    const show = (value) => sdk.bar.set({ title: 'Board', search: { value, onInput: () => {} } });
    show('');
    press(1, 'search', { text: 'w', n: 7 });
    show('w');
    await hello({ hostApi: 2, bar: true });
    press(2, 'search', { text: 'wa', n: 1 });
    sdk.bar.cover('dim', () => {});
    expect(last().search).toMatchObject({ value: 'w', seen: 0 });
  });
  it('is another colour above a page that is scrolled', async () => {
    await hello({ hostApi: 2, bar: true });
    scrolls(); // (nothing in the bar yet)
    sdk.bar.set({ title: 'Deck' });
    page.scrollTop = 40;
    scrolls();
    scrolls();
    expect(sent.map((m) => m.params.scrolled)).toEqual([false, true]);
  });
  it('is covered as long as a menu or a dialog is open, one over the other too', async () => {
    await hello({ hostApi: 2, bar: true });
    const run = vi.fn();
    sdk.bar.set({ title: 'Board' });
    const dialog = sdk.bar.cover('dim', () => run('dialog'));
    const menu = sdk.bar.cover('clear', () => run('menu'));
    expect(last()).toMatchObject({ cover: 'dim', covers: 2 });
    press(2, 'cover');
    menu();
    menu();
    expect(last().covers).toBe(1);
    press(2, 'cover');
    dialog();
    expect([last().cover, last().covers]).toEqual([undefined, undefined]);
    press(2, 'cover');
    expect(run.mock.calls.flat()).toEqual(['menu', 'dialog']);
  });
  it('has the back button close what lies over the page before it goes back', async () => {
    await hello({ hostApi: 2, bar: true });
    const run = vi.fn();
    sdk.bar.set({ title: 'Deck', depth: 1, back: () => run('back') });
    const close = sdk.bar.cover('dim', () => (run('dialog'), close()));
    press(1, 'back'); // (from before the dialog, too)
    press(1, 'back');
    expect(run.mock.calls.flat()).toEqual(['dialog', 'back']);
  });
  it('says when the page was used last, and at once after the back button', async () => {
    await hello({ hostApi: 2, bar: true });
    sdk.bar.set({ title: 'Deck', depth: 1, back: () => {} });
    expect(last().usedAt).toBe(0);
    const from = Date.now();
    does.pointerdown({ type: 'pointerdown', pointerType: 'mouse' });
    does.pointerup({ type: 'pointerup', pointerType: 'mouse' });
    sdk.bar.cover('dim', () => {})();
    expect(last().usedAt).toBe(from);
    const many = sent.length;
    press(1, 'back');
    vi.advanceTimersByTime(3000);
    does.pointerdown({ type: 'pointerdown', pointerType: 'touch' }); // (may be the start of a scroll)
    does.keydown({ type: 'keydown', key: 'Escape' });
    expect(sent).toHaveLength(many);
    does.pointerup({ type: 'pointerup', pointerType: 'touch' });
    does.keydown({ type: 'keydown', key: 'a' });
    expect(sent).toHaveLength(many + 1);
    expect(last()).toMatchObject({ title: 'Deck', depth: 1, usedAt: from + 3000 });
  });
  it('is covered without anything else in it', async () => {
    await hello({ hostApi: 2, bar: true });
    const close = sdk.bar.cover('dim', () => {});
    expect(last()).toMatchObject({ rev: 1, cover: 'dim', covers: 1 });
    close();
    expect(last().cover).toBe(undefined);
  });
  it('is sent again when the page says hello again', async () => {
    await hello({ hostApi: 2, bar: true });
    sdk.bar.set({ title: 'Board' });
    const again = sdk.connect();
    tell({ id: sent.at(-1).id, result: { bar: true } });
    await again;
    expect(sent.filter((m) => m.method === 'bar.set').map((m) => m.params.title)).toEqual(['Board', 'Board']);
  });
});
