// Two people in one note, without a browser or a server: two live sessions talk to a stand-in for the server's live
// exchange (Notes-backend app/live.py) over a slow line, and pretend editors type into them.
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { chainCommands, splitBlock } from '@tiptap/pm/commands';
import { splitListItem } from '@tiptap/pm/schema-list';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { MarkdownBridge } from './editor/markdown/bridge';
import { outsideChange } from './editor/outsideChange';

vi.useFakeTimers();
const events = () => ({ addEventListener: () => {}, removeEventListener: () => {} });
vi.stubGlobal('document', { visibilityState: 'visible', ...events() });
vi.stubGlobal('window', events());
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });

vi.mock('./session', () => ({ onSignOut: () => {} }));
vi.mock('./api', () => ({ api: (path, { method, body } = {}) => net.request(path.split('/')[3], method, body) }));
vi.mock('./liveSocket', () => ({ liveSocketSupported: () => net.sockets, LiveSocket: class { constructor(...a) { return net.socket(...a); } } }));

const { shiftOffset } = await import('./merge');
const { LiveSession, loadYjs, sendLive } = await import('./live');
const { liveCovers, liveUnsent } = await import('./liveSessions');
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

// The same with the rich editor: its document, and how WysiwygEditor turns that into Markdown and back.
class RichPerson extends Person {
  constructor(id, text) {
    super(id, text, 0);
    this.bridge = new MarkdownBridge();
    this.state = EditorState.create({ doc: this.bridge.load(text.content) });
    this.s.opts.getSelection = () => null;
    this.s.opts.onRemote = ({ title, content }) => {
      const tr = outsideChange(this.state, this.bridge, this.text.content, content, true);
      this.text = { title, content };
      if (!tr) return;
      this.state = this.state.apply(tr);
      this.bridge.adopt(this.state.doc);
    };
  }
  press(key) {
    const { state } = this;
    const { from } = state.selection;
    const done = (tr) => (this.state = state.apply(tr));
    if (key === 'Enter') chainCommands(splitListItem(this.bridge.schema.nodes.listItem), splitBlock)(state, done);
    else done(key === 'Backspace' ? state.tr.delete(from - 1, from) : state.tr.insertText(key));
    const content = this.bridge.toMarkdown(this.state.doc);
    if (content === this.text.content) return;
    this.text = { ...this.text, content };
    this.s.setText({ content });
    if (this.s.joined && !this.s.stopped) expect(this.s.text.content).toBe(content);
  }
  // The ends of the paragraphs and items, and what is in them.
  ends() {
    const out = [];
    this.state.doc.descendants((n, pos) => void (n.isTextblock && out.push([n.textContent, pos + 1 + n.content.size])));
    return out;
  }
  goTo(at) {
    this.state = this.state.apply(this.state.tr.setSelection(TextSelection.create(this.state.doc, at)));
  }
}
Object.assign(Person.prototype, {
  press(key) {
    if (key === 'Backspace') this.edit(this.at - 1, this.at, '');
    else this.edit(this.at, this.at, key === 'Enter' ? '\n' : key);
  },
  ends() {
    let at = -1;
    return this.text.content.split('\n').map((line) => [line, (at += line.length + 1)]);
  },
  goTo(at) {
    this.at = at;
  },
});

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

  // Everyone goes on from words of their own, all over the note: in the same lists, right under each other's lines.
  it.each(['rich and rich', 'rich and Markdown'].flatMap((who) => runs.slice(0, 6).map((n) => [who, n])))('%s: every word arrives whole, with its line breaks (%i)', async (who, seed) => {
    rnd = random(seed);
    net.open(sockets, 20 + pick(300));
    const content = '# Plan\n\nstart\n\n- one\n- two\n\nmiddle **bold** text\n\n1. first\n2. second\n\nend';
    net.server = new Server('Trip', content);
    people = [RichPerson, who === 'rich and rich' ? RichPerson : Person].map((Kind) => new Kind('n1', { title: 'Trip', content }, 0));
    await settle(3000);
    const typed = [];
    const write = async (p, name, first) => {
      const mine = new RegExp(`(?:^|[ ;])(?:${first}|${name}\\d+q)$`);
      for (let n = 0; n < 25; ) {
        const spots = p.ends().filter(([text]) => mine.test(text));
        p.goTo(spots[pick(spots.length)][1]);
        for (let more = 1 + pick(4); more--; n++) {
          if (rnd() < 0.3) p.press('Enter');
          const word = `${name}${n}q`;
          typed.push(word);
          for (const key of [' ', ...word, ...(rnd() < 0.2 ? ['Backspace', 'q'] : [])]) {
            await wait(30 + pick(150));
            p.press(key);
          }
        }
        await wait(pick(500));
      }
    };
    const typing = Promise.all([write(people[0], 'a', 'one|first|text'), write(people[1], 'b', 'start|two|second')]);
    await settle();
    await typing;
    same(...people);
    const text = net.server.text.content;
    expect(typed.filter((w) => text.split(w).length !== 2)).toEqual([]);
    expect(text.replace(/\\n/g, ' ').match(/[a-z0-9]+/gi)).toHaveLength(typed.length + 'Plan start one two middle bold text first second end'.split(' ').length + (text.match(/^\d+\./gm) || []).length);
  });

  it.each([
    ['a paragraph', 'aaa bbb', 'aaa\n\nbbb ccc ddd eee'],
    ['a numbered list', '1. aaa bbb\n2. zzz', '1. aaa\n2. bbb ccc ddd eee\n3. zzz'],
  ])('Enter in the middle of %s, while someone types at its end: their letters stay together', async (_what, content, want) => {
    net.open(sockets, 200);
    net.server = new Server('Trip', content);
    people = [RichPerson, RichPerson].map((Kind) => new Kind('n1', { title: 'Trip', content }, 0));
    await settle(3000);
    const [a, b] = people;
    const [[text, end]] = b.ends();
    b.goTo(end);
    a.goTo(end - text.length + 'aaa'.length);
    const typing = (async () => {
      for (const key of ' ccc ddd eee') {
        await wait(120);
        b.press(key);
      }
    })();
    await settle(500);
    a.press('Enter');
    await settle(5000);
    await typing;
    same(a, b);
    expect(net.server.text.content).toBe(want);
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

  it('says when there is something of one\'s own to take back or bring back', async () => {
    const [a, b] = enter('one\n\ntwo', 3, 8);
    const said = [];
    a.s.opts.onHistory = (now) => said.push(`${now.undo ? 'undo' : ''}${now.redo ? 'redo' : ''}`);
    await settle();
    b.edit(8, 8, ' theirs');
    await settle();
    expect(said.filter(Boolean)).toEqual([]);
    a.edit(3, 3, ' mine');
    await settle();
    expect(said.at(-1)).toBe('undo');
    expect(a.s.undo().content).toBe('one\n\ntwo theirs');
    expect(said.at(-1)).toBe('redo');
    a.s.undo(true);
    expect(said.at(-1)).toBe('undo');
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

  it.each([['rich text', RichPerson], ['Markdown', Person]])('undo leaves the line someone else put right there, whole (%s)', async (_name, Kind) => {
    const text = { title: 'Trip', content: '- milk\n- eggs\n\nEnd' };
    net.server = new Server(text.title, text.content);
    people = [new Kind('n1', text, 0), new Kind('n1', text, 0)];
    await settle();
    const underEggs = async (p, words) => {
      p.goTo(p.ends().find(([line]) => /eggs/.test(line))[1]);
      p.press('Enter');
      for (const key of Kind === Person ? `- ${words}` : words) {
        await settle(100);
        p.press(key);
      }
      await settle();
    };
    const [a, b] = people;
    await underEggs(a, 'bread');
    await underEggs(b, 'butter');
    expect(a.text.content).toBe('- milk\n- eggs\n- butter\n- bread\n\nEnd');
    let now;
    for (let step; (step = a.s.undo()); ) now = step.content;
    expect(now).toBe('- milk\n- eggs\n- butter\n\nEnd');
  });

  it('what someone takes back and brings back does not come up in the middle of a word written there meanwhile', async () => {
    const [a, b] = enter('one\n\ntwo', 3, 3);
    await settle();
    a.edit(3, 3, ' mi');
    await settle();
    b.edit(6, 6, ' theirs');
    await settle();
    const undone = b.s.undo();
    expect(undone.content).toBe('one mi\n\ntwo');
    b.text = { title: undone.title, content: undone.content };
    await settle();
    a.edit(6, 6, 'n');
    a.edit(7, 7, 'e');
    await settle();
    const back = b.s.undo(true);
    expect(back.content).toBe('one mine theirs\n\ntwo');
    b.text = { title: back.title, content: back.content };
    await settle();
    a.edit(8, 8, '!');
    await settle();
    expect(a.text.content).toBe('one mine! theirs\n\ntwo');
    same(a, b);
  });

  it('a new item under one that someone removes at that moment stays an item', async () => {
    const [a, b] = enter('- [ ] eggs\n- [ ] milk\n- [ ] tea', 0, 0);
    await settle();
    a.edit(21, 21, '\n- [ ] bread');
    b.edit(17, 28, ''); // "milk\n- [ ] ", as the change reads from the left
    await settle();
    expect([a.text.content, b.text.content]).toEqual(Array(2).fill('- [ ] eggs\n- [ ] bread\n- [ ] tea'));
    expect(b.s.undo()).toMatchObject({ content: '- [ ] eggs\n- [ ] milk\n- [ ] bread\n- [ ] tea' });
  });

  it('words at the end of a line stay in it when someone puts a new line under it at that moment', async () => {
    for (let i = 0; i < 12; i++) {
      const [a, b] = enter('Milk\n---\nTotal', 0, 0);
      await settle();
      const [who, other] = i % 2 ? [a, b] : [b, a];
      who.edit(4, 4, ' | 3');
      other.edit(4, 4, '\nBread');
      await settle();
      expect([a.text.content, b.text.content]).toEqual(Array(2).fill('Milk | 3\nBread\n---\nTotal'));
      // (Each goes on in their own line, and takes back only that.)
      other.edit(14, 14, ' | 5');
      await settle();
      expect(who.s.undo()).toMatchObject({ content: 'Milk\nBread | 5\n---\nTotal' });
      a.s.stop();
      b.s.stop();
    }
  });

  it('what was just typed can be sent at once, for a module that reads the note', async () => {
    net.open(true, 300);
    const [a] = enter('one', 3);
    await settle();
    a.edit(3, 3, ' two');
    let done = false;
    const sent = sendLive('n1', 1000).then(() => (done = true));
    await settle(10);
    expect(done).toBe(false);
    await settle(990);
    await sent;
    expect(net.server.text.content).toBe('one two');
    // Without a connection it waits no longer than it may, or not at all once that is known.
    net.down = true;
    a.edit(7, 7, ' three');
    const start = Date.now();
    const gone = sendLive('n1', 100).then(() => Date.now() - start);
    await settle(3000);
    expect(await gone).toBeLessThan(130);
    const at = Date.now();
    await sendLive('n1', 1000);
    expect(Date.now()).toBe(at);
    net.down = false;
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
