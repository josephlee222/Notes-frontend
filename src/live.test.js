// Two people in one note, without a browser or a server: two live sessions talk to a stand-in for the server's live
// exchange (Notes-backend app/live.py) over a slow line, and pretend editors type into them.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';

vi.useFakeTimers();
const events = () => ({ addEventListener: () => {}, removeEventListener: () => {} });
vi.stubGlobal('document', { visibilityState: 'visible', ...events() });
vi.stubGlobal('window', events());
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });

vi.mock('./session', () => ({ onSignOut: () => {} }));
vi.mock('./api', () => ({ api: (path, { method, body } = {}) => net.request(path.split('/')[3], method, body) }));
vi.mock('./liveSocket', () => ({ liveSocketSupported: () => net.sockets, LiveSocket: class { constructor(...a) { return net.socket(...a); } } }));

const { shiftOffset } = await import('./merge');
const { LiveSession, liveCovers, liveUnsent, loadYjs } = await import('./live');
await loadYjs();

// The same sequence every run.
const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
let rnd;
const pick = (n) => Math.floor(rnd() * n);
const b64 = (u) => Buffer.from(u).toString('base64');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const error = (status) => Object.assign(new Error(`HTTP ${status}`), { status });

class Server {
  constructor(title, content) {
    this.start({ title, content });
    this.sizes = [];
  }
  start({ title, content }) {
    this.session = `s${rnd()}`;
    this.doc = new Y.Doc();
    this.doc.getText('title').insert(0, title);
    this.doc.getText('content').insert(0, content);
    this.log = [];
  }
  get text() {
    return { title: this.doc.getText('title').toString(), content: this.doc.getText('content').toString() };
  }
  exchange({ client, session, since, updates }) {
    if (this.refuse) throw error(this.refuse);
    const same = session === this.session;
    if (same)
      for (const u of updates) {
        this.sizes.push(u.length * 0.75);
        Y.applyUpdate(this.doc, Buffer.from(u, 'base64'));
        this.log.push({ client, data: u });
      }
    const res = { session: this.session, since: this.log.length, reset: !!session && !same, permission: this.permission || 'edit', peers: [] };
    if (same && since != null) return { ...res, updates: this.log.slice(since).filter((r) => r.client !== client).map((r) => r.data) };
    return { ...res, state: b64(Y.encodeStateAsUpdate(this.doc)), updates: [] };
  }
}

// The line between them: every message takes its own time, so pushes can even overtake each other.
const net = {
  open(sockets, slow = 200) {
    Object.assign(this, { sockets, slow, open: this.open, down: false, all: new Set() });
  },
  async request(id, method, body) {
    if (method === 'DELETE') return {};
    await wait(pick(this.slow));
    if (this.down) throw error(0);
    const res = this.server.exchange(body);
    this.push();
    await wait(pick(this.slow));
    if (this.down || rnd() < this.lost) throw error(0);
    return structuredClone(res);
  },
  socket(id, client, h) {
    const s = {
      ready: false,
      sent: null,
      wake() {},
      close: () => this.all.delete(s),
      request: async (body) => {
        const res = await this.request(id, 'POST', { ...body, client });
        s.sent ??= res.since;
        return res;
      },
      push: async () => {
        const { session, log } = this.server;
        if (s.sent == null || s.sent >= log.length) return;
        const updates = log.slice(s.sent).filter((r) => r.client !== client).map((r) => r.data);
        s.sent = log.length;
        await wait(pick(this.slow));
        if (updates.length && this.all.has(s)) h.onPush({ session, since: log.length, updates });
      },
    };
    this.all.add(s);
    setTimeout(() => {
      s.ready = true;
      h.onReady();
    }, pick(400));
    return s;
  },
  push() {
    this.all.forEach((s) => s.push());
  },
};

// Someone with the note open: types at the caret, and shows what the session hands over (never while in a word).
class Person {
  constructor(id, text, at) {
    this.base = { ...text };
    this.text = { ...text };
    this.at = at;
    this.word = false;
    this.ended = null;
    this.s = new LiveSession(id, {
      composing: () => this.word,
      getSelection: () => ({ field: 'content', start: this.at, end: this.at }),
      onRemote: ({ title, content, sel }) => {
        expect(this.word).toBe(false);
        this.at = sel ? sel.start : shiftOffset(this.text.content, content, this.at); // as useShowText does
        this.text = { title, content };
      },
      save: async () => false,
      mine: async () => ({ text: { ...this.text }, base: this.base }),
      onEnd: () => (this.ended = { text: { ...this.text }, base: this.s.joined ? this.s.base : this.base }),
    });
    this.s.start();
  }
  edit(from, to, put) {
    const { content } = this.text;
    this.text = { ...this.text, content: content.slice(0, from) + put + content.slice(to) };
    this.at = from + put.length;
    this.s.setText({ content: this.text.content });
    if (this.s.joined && !this.s.stopped) expect(this.s.text.content).toBe(this.text.content);
  }
  // Letter by letter, with a slip of the finger now and then, sometimes through an input method.
  async type(words, pace) {
    for (const c of words) {
      if (rnd() < 0.05) {
        this.edit(this.at, this.at, 'x');
        await wait(pick(pace));
        this.edit(this.at - 1, this.at, '');
      }
      this.word = rnd() < 0.3;
      this.edit(this.at, this.at, c);
      await wait(pick(pace));
    }
    this.word = false;
  }
}

const A = 'we leave on Friday evening and take the night train';
const B = 'about three hundred for each of us, \u{1F514}\u{1F914} included';
const settle = (ms = 40000) => vi.advanceTimersByTimeAsync(ms);
const same = (...people) => people.forEach((p) => expect(p.text).toEqual(net.server.text));
let people = [];
const enter = (content, ...at) => {
  net.server = new Server('Trip', content);
  people = at.map((o) => new Person('n1', { title: 'Trip', content }, o));
  return people;
};

beforeEach(() => {
  rnd = random(3);
  Object.assign(net, { lost: 0, server: null });
  net.open(false);
});
afterEach(() => people.forEach((p) => p.s.stop()));

describe.each([['polling', false], ['over the socket', true]])('two people typing at once, %s', (_name, sockets) => {
  const runs = Array.from({ length: 25 }, (_, i) => i + 1);

  it.each(runs)('in two paragraphs: every letter arrives where it was typed (%i)', async (seed) => {
    rnd = random(seed);
    net.open(sockets, 20 + pick(600));
    net.lost = seed % 3 ? 0 : 0.2;
    const [a, b] = enter('Plan: \n\nBudget: ', 6, 16);
    if (seed % 2) await settle(3000); // else they start before they have joined
    const typing = Promise.all([a.type(A, 40 + pick(400)), b.type(B, 40 + pick(400))]);
    await settle(80000);
    await typing;
    expect(net.server.text).toEqual({ title: 'Trip', content: `Plan: ${A}\n\nBudget: ${B}` });
    same(a, b);
  });

  it.each(runs.slice(0, 10))('at the very same place: one after the other, not mixed up (%i)', async (seed) => {
    rnd = random(seed);
    net.open(sockets, 20 + pick(300));
    const [a, b] = enter('Ideas: \n\nEnd', 7, 7);
    await settle(3000);
    const typing = Promise.all([a.type(A, 300), b.type(B, 300)]);
    await settle();
    await typing;
    expect([`Ideas: ${A}${B}\n\nEnd`, `Ideas: ${B}${A}\n\nEnd`]).toContain(net.server.text.content);
    same(a, b);
  });

  it.each(runs.slice(0, 10))('any edits at all: everyone ends up with the same text (%i)', async (seed) => {
    rnd = random(seed);
    net.open(sockets, 20 + pick(400));
    const list = (n) => Array.from({ length: n }, (_, i) => `- [ ] item ${i} \u{1F514}\n`).join('');
    const [a, b] = enter(list(6), 0, 0);
    const busy = async (p) => {
      for (let i = 0; i < 60; i++) {
        const { content } = p.text;
        const from = pick(content.length + 1);
        const whole = (at) => (/[\udc00-\udfff]/.test(content[at] || '') ? at - 1 : at); // no caret in the middle of an emoji
        p.word = rnd() < 0.2;
        if (rnd() < 0.1) p.edit(0, content.length, content.split('\n').reverse().join('\n').trim() + '\n');
        else p.edit(whole(from), whole(Math.min(content.length, from + pick(12))), ['', 'a', ' two words', '\n- [x] ', '\u{1F914}'][pick(5)]);
        await wait(pick(300));
      }
      p.word = false;
    };
    const typing = Promise.all([busy(a), busy(b)]);
    await settle();
    await typing;
    same(a, b);
  });

  it('when the server starts its document over in the middle: nothing typed meanwhile is lost or doubled', async () => {
    net.open(sockets, 300);
    const [a, b] = enter('Plan: \n\nBudget: ', 6, 16);
    await settle(3000);
    const typing = Promise.all([a.type(A, 200), b.type(B, 200)]);
    for (let i = 0; i < 3; i++) {
      await settle(1500);
      net.server.start(net.server.text);
    }
    await settle();
    await typing;
    expect(net.server.text.content).toBe(`Plan: ${A}\n\nBudget: ${B}`);
    same(a, b);
  });
});

describe('a session', () => {
  it('sends what was typed while it was joining, down to the last letter', async () => {
    for (let ms = 0; ms < 700; ms += 35) {
      const [a] = enter('first line', 10);
      await settle(ms);
      a.edit(a.at, a.at, 'X');
      await settle();
      expect(net.server.text.content).toBe('first lineX');
      a.s.stop();
      await settle(1000);
    }
  });

  it('joins with both sides when the document moved on from the text it was opened with', async () => {
    const [a] = enter('one\n\ntwo', 8);
    net.server.start({ title: 'Trip to Rome', content: 'one more\n\ntwo' });
    a.edit(8, 8, '!');
    await settle();
    expect(net.server.text).toEqual({ title: 'Trip to Rome', content: 'one more\n\ntwo!' });
    same(a);
  });

  it('sends a very long paste in pieces the server takes, never half an emoji', async () => {
    const [a, b] = enter('head', 4, 0);
    await settle();
    const paste = `x${'\u{1F514}line of a long log\n'.repeat(40000)}`;
    a.edit(4, 4, paste);
    await settle(1000);
    a.edit(a.at, a.at, ' and my own words after it');
    await settle();
    expect(net.server.text.content === `head${paste} and my own words after it`).toBe(true);
    expect(Math.max(...net.server.sizes)).toBeLessThan(256 * 1024);
    expect(b.text.content === net.server.text.content).toBe(true);
  });

  it.each([400, 413, 403, 500])('ends when the server keeps saying %i, and knows what is still to be saved and from which text', async (status) => {
    const [a, b] = enter('one\n\ntwo', 3, 8);
    await settle();
    b.edit(8, 8, ' more');
    a.edit(3, 3, ' sent');
    await settle();
    net.server.refuse = status;
    a.edit(a.at, a.at, ' unsent');
    expect(liveUnsent('n1')).toBe(false); // (b opened it last; one device has one of them)
    expect(a.s.pending).not.toEqual([]);
    await settle();
    expect(a.ended).toEqual({ text: { title: 'Trip', content: 'one sent unsent\n\ntwo more' }, base: { title: 'Trip', content: 'one sent\n\ntwo more' } });
  });

  it('covers the note until its last words are sent, and lets go when they cannot be', async () => {
    const [a] = enter('one', 3);
    expect(liveCovers('n1')).toBe(false);
    await settle();
    expect([liveCovers('n1'), liveUnsent('n1')]).toEqual([true, false]);
    a.edit(3, 3, ' two');
    expect(liveUnsent('n1')).toBe(true);
    a.s.stop();
    expect([liveCovers('n1'), liveUnsent('n1')]).toEqual([true, true]);
    await settle(1000);
    expect(liveCovers('n1')).toBe(false);
    expect(net.server.text.content).toBe('one two');

    const [c] = enter('one', 3);
    await settle();
    net.down = true;
    c.edit(3, 3, ' two');
    c.s.stop();
    await settle(1000);
    expect([liveCovers('n1'), liveUnsent('n1')]).toEqual([false, false]);
    expect([c.s.base.content, c.text.content]).toEqual(['one', 'one two']);
  });

  it('catches up after an outage, both ways', async () => {
    net.open(true);
    const [a, b] = enter('one\n\ntwo', 3, 8);
    await settle();
    net.down = true;
    a.edit(3, 3, ' a');
    b.edit(8, 8, ' b');
    await settle(100000);
    net.down = false;
    await settle(31000);
    expect(net.server.text.content).toBe('one a\n\ntwo b');
    same(a, b);
  });

  it('ends when something is typed though the note became view only', async () => {
    const [a] = enter('one', 3);
    await settle();
    net.server.permission = 'view';
    await settle();
    expect(a.ended).toBe(null);
    a.edit(3, 3, ' two');
    expect(a.ended).toEqual({ text: { title: 'Trip', content: 'one two' }, base: { title: 'Trip', content: 'one' } });
  });

  it('undo takes back what was typed here, not what others typed', async () => {
    const [a, b] = enter('one\n\ntwo', 3, 8);
    await settle();
    a.edit(3, 3, ' mine');
    await settle();
    b.edit(b.at, b.at, ' theirs');
    await settle();
    const undone = a.s.undo();
    expect(undone).toEqual({ title: 'Trip', content: 'one\n\ntwo theirs', sel: { field: 'content', start: 3, end: 3 } });
    a.text = { title: undone.title, content: undone.content };
    expect(a.s.undo()).toBe(null);
    await settle();
    same(a, b);
    expect(a.s.undo(true)).toMatchObject({ content: 'one mine\n\ntwo theirs', sel: { start: 8, end: 8 } });
  });

  it('undo takes back a word from an input method whole, not letter by letter', async () => {
    const [a] = enter('one', 3);
    await settle();
    a.word = true;
    for (const [i, half] of ['n', 'ni', 'nihao', '\u4f60\u597d'].entries()) {
      a.edit(3, i ? a.at : 3, half);
      await settle(2000);
    }
    a.word = false;
    expect(a.s.undo()).toMatchObject({ content: 'one' });
    expect(a.s.undo()).toBe(null);
  });
});
