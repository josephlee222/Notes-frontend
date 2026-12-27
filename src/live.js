// Live editing: people editing a shared note at the same time see each other's typing and cursors.
// The note's title and text live in a Yjs document; this module swaps updates with the server right
// away after typing and tells the editor about remote changes. Over a WebSocket (liveSocket.js) the
// server pushes other people's changes as they happen; without one (cross-origin API, socket down,
// old proxy) it polls about once a second instead. Both carry the same exchange.
// Yjs is only needed while a shared note is open, so it is loaded then (and kept by the service worker
// for offline use).
let Y = null;
let yLoad = null;
export function loadYjs() {
  yLoad ||= import('yjs').then(
    (m) => (Y = m),
    (e) => {
      yLoad = null;
      throw e;
    },
  );
  return yLoad;
}
import { api } from './api';
import { b64, unb64 } from './base64';
import { changeEnd, lineEdits, mergeNote, sameText } from './merge';
import { onSignOut } from './session';
import { liveUnsent, sessions } from './liveSessions';
import { LiveSocket, liveSocketSupported } from './liveSocket';

const REMOTE = 'remote'; // changes that came from the server
const MERGED = 'merged'; // the changes of both sides, put together here when the session joins
const LONG = 50000; // letters in one update; a longer paste goes in several, as the server takes only so much at once
const SEND_MAX = 200000; // bytes of updates in one exchange; the rest goes in the next one
const WORD_WAIT = 50; // how soon to look again if the keyboard has finished its word
const GIVE_UP_AFTER = 5; // errors in a row on the server or here, as opposed to no connection
const REFUSED = [400, 403, 404, 409, 413];
const NEW_LINE = 2 ** 31; // see _edit

/** Sends what was typed in a note's live session at once. Resolves when the server has it, or after `max` ms. */
export async function sendLive(id, max) {
  const until = Date.now() + max;
  if (liveUnsent(id)) sessions.get(id).kick(0);
  while (liveUnsent(id) && !sessions.get(id).failures && Date.now() < until) await new Promise((r) => setTimeout(r, 15));
}

const readText = (doc) => ({ title: doc.getText('title').toString(), content: doc.getText('content').toString() });

// Text goes right behind the letter before it. Yjs by itself puts it behind deleted text that comes next, too: when someone
// takes back what they wrote at the end of a line, and brings it back while another person writes on there, it would come
// up in the middle of that person's word.
function insert(tr, type, at, text) {
  const { item: id } = Y.createRelativePositionFromTypeIndex(type, at, -1);
  const { doc } = tr;
  const before = id && Y.getItem(doc.store, id);
  if (!before?.right?.deleted || before.id.clock + before.length - 1 !== id.clock) return type.insert(at, text);
  const next = before.right;
  new Y.Item(Y.createID(doc.clientID, Y.getState(doc.store, doc.clientID)), before, before.lastId, next, next.id, type, null, new Y.ContentString(text)).integrate(tr, 0);
  type._searchMarker = []; // where its letters are is worked out anew, as after a change by others
}

/**
 * One open note's live session. It keeps the shared document twice:
 *   doc    exactly what the editor shows, so a local edit is simply how the editor's new text differs from it
 *   known  the part of it the server has too: the text to save an edit against if the session ends (`base`)
 * What others typed waits in `inbox` until the editor can take it (see composing), and what was typed here in
 * `pending` until the server has answered it. Yjs works out how the two go together.
 */
export class LiveSession {
  /**
   * opts.onRemote({ title, content, sel }): the text with someone else's changes. The editor must show it before
   *   this returns, or the next key would be taken for a change of the text before it. sel is the local selection
   *   moved along with them (null: not known).
   * opts.composing(): true while the keyboard is in the middle of a word in this note. Text from outside waits then.
   * opts.getSelection(): { field, start, end } of the local caret, or null.
   * opts.onPeers(peers), opts.onStatus('live' | 'offline' | 'error', error?)
   * opts.save(): before joining: saves edits the server doesn't have (made offline, or typed just now) the ordinary
   *   way. True when it did, and the document has to be read again.
   * opts.mine(): { text, base }: the editor's text now, and the server's text it was made from.
   * opts.onEnd(error): the server refused; the session is over and the text is ordinary sync's to save.
   */
  constructor(noteId, opts) {
    this.id = noteId;
    this.opts = opts;
    this.client = crypto.randomUUID().replace(/-/g, '');
    this.since = null;
    this.session = null;
    this.inbox = [];
    this.pending = [];
    this.peers = [];
    this.joined = false;
    this.stopped = false;
    this.busy = false;
    this.again = false;
    this.cursor = null;
    this.failures = 0;
    this.broken = 0;
    this.restUntil = 0;
    this.doc = null; // made on joining (see _meet)
    this.known = null;
  }

  start() {
    sessions.set(this.id, this);
    if (liveSocketSupported()) {
      this.sock = new LiveSocket(this.id, this.client, {
        // Join (or catch up) over the socket so the server starts pushing to it.
        onReady: () => this.kick(0),
        onPush: (m) => this._onPush(m),
        onPeers: (p) => this._onPeers(p),
        onStale: () => this.kick(0),
        onDown: () => this.kick(this.joined ? 300 : 0),
      });
    }
    this.poll();
    this.onVis = () => {
      if (document.visibilityState !== 'visible') return;
      this.sock?.wake();
      this.kick(0);
    };
    this.onOnline = () => this.kick(0);
    document.addEventListener('visibilitychange', this.onVis);
    window.addEventListener('online', this.onOnline);
  }

  // The note was closed. The session still covers it until what's unsent has gone up, so that a sync doesn't
  // send the same words a second way; if that fails, the next sync sends them (see `base`).
  stop() {
    if (this.stopped) return;
    this._close();
    this._finish()
      .catch(() => {})
      .finally(() => this._leave());
  }

  // The server said no: from here on ordinary sync carries the text.
  _end(e) {
    this._close();
    this._leave();
    this.opts.onEnd?.(e);
  }

  _close() {
    this.stopped = true;
    clearTimeout(this.timer);
    clearTimeout(this.wait);
    document.removeEventListener('visibilitychange', this.onVis);
    window.removeEventListener('online', this.onOnline);
    this.sock?.close();
  }

  _leave() {
    if (sessions.get(this.id) === this) sessions.delete(this.id);
    api(`/api/notes/${encodeURIComponent(this.id)}/live?client=${this.client}`, { method: 'DELETE' }).catch(() => {});
  }

  async _finish() {
    for (let left = Infinity; this.joined && this.pending.length && this.pending.length < left; ) {
      left = this.pending.length;
      await this._send(true);
    }
  }

  get text() {
    return readText(this.doc);
  }

  /** The text here that the server has too, which an edit saved outside this session was made from. */
  get base() {
    return readText(this.known);
  }

  // Local edit: the editor's new text.
  setText(text) {
    if (!this.joined || this.stopped) return;
    // A word put together by an input method is taken back as one, however long it took.
    const word = !!this.opts.composing?.();
    if (word && this.word) this.history.lastChange = Date.now();
    this.word = word;
    if (!this.readOnly) this._edit(text);
    else if (!sameText(this.text, { ...this.text, ...text })) this._end(); // may only read this note since a moment ago
  }

  _edit({ title, content }, origin = null) {
    for (const [type, text] of [
      [this.title, title],
      [this.content, content],
    ]) {
      if (text === undefined) continue;
      for (const [start, end, added] of lineEdits(type.toString(), text)) {
        if (end > start) this.doc.transact(() => type.delete(start, end - start), origin);
        // When two people put something in at one place at the same moment, Yjs puts what the one with the lower number wrote first.
        // So everyone has two numbers, of 32 bits as Yjs wants them: words that go on at the end of a line stay in that line, before
        // the new line that someone else puts under it.
        this.doc.clientID = this.writer + (added[0] === '\n' ? NEW_LINE : 0);
        for (let at = 0, to; at < added.length; at = to) {
          to = at + LONG;
          if (/[\ud800-\udbff]/.test(added[to - 1] || '')) to--; // not between the halves of an emoji
          this.doc.transact((tr) => insert(tr, type, start + at, added.slice(at, to)), origin);
        }
      }
    }
  }

  /**
   * Takes back (redo: brings back) what was typed here, never what others typed. Returns the text and where the caret
   * goes, or null when there is nothing left. For plain text fields, whose own undo forgets everything as soon as
   * someone else's text comes in.
   */
  undo(redo) {
    const was = this.text;
    if (!(redo ? this.history.redo() : this.history.undo())) return null;
    const now = this.text;
    const field = now.content === was.content ? 'title' : 'content';
    const at = changeEnd(was[field], now[field]);
    return { ...now, sel: { field, start: at, end: at } };
  }

  // sel: { field: 'content' | 'title', start, end } or null.
  setCursor(sel) {
    if (!this.joined || this.stopped) return;
    const next = this._selRel(sel);
    const key = JSON.stringify(sel && [next.field, sel.start, sel.end]);
    if (key === this.cursorKey) return;
    this.cursorKey = key;
    this.cursor = next && { field: next.field, anchor: b64(Y.encodeRelativePosition(next.start)), head: b64(Y.encodeRelativePosition(next.end)) };
    this.kick(this.sock?.ready ? 60 : 250);
  }

  // Absolute positions of the other people's cursors, with the field they're in.
  peerCursors() {
    const out = [];
    if (!this.doc) return out;
    for (const p of this.peers) {
      const c = p.cursor;
      if (!c) continue;
      const abs = (s) => {
        if (!s) return null;
        try {
          return Y.createAbsolutePositionFromRelativePosition(Y.decodeRelativePosition(unb64(s)), this.doc)?.index ?? null;
        } catch {
          return null;
        }
      };
      const head = abs(c.head);
      const anchor = abs(c.anchor);
      if (head == null) continue;
      out.push({ ...p, field: c.field === 'title' ? 'title' : 'content', head, anchor: anchor ?? head });
    }
    return out;
  }

  // Exchange again within `delay` (an earlier plan stands).
  kick(delay) {
    const at = Date.now() + delay;
    if (this.stopped || (this.timer && this.timerAt <= at)) return;
    clearTimeout(this.timer);
    this.timerAt = at;
    this.timer = setTimeout(() => {
      this.timer = 0;
      this.poll();
    }, delay);
  }

  _interval() {
    if (this.failures) return Math.min(this.pending.length ? 5000 : 30000, 2000 * 2 ** (this.failures - 1));
    // More than fits in one exchange was typed (a very long paste).
    if (this.pending.length) return 0;
    // Over the socket the server pushes changes; an exchange now and then only checks the line is alive.
    if (this.sock?.ready) return 25000;
    if (document.visibilityState !== 'visible') return 15000;
    return this.peers.length ? 900 : 2500;
  }

  async poll() {
    if (this.stopped) return;
    if (this.busy) {
      this.again = true;
      return;
    }
    this.busy = true;
    try {
      await loadYjs().catch((e) => {
        throw Object.assign(e, { status: 0 });
      });
      if (!navigator.onLine) throw Object.assign(new Error('Offline'), { status: 0 });
      await this._send(false);
      // Back after a while without an answer: the socket needn't wait for its next try either.
      if (this.failures) this.sock?.wake();
      this.failures = this.broken = 0;
    } catch (e) {
      if (this.stopped) return;
      this.failures++;
      this.broken = e.status === 500 || e.status === undefined ? this.broken + 1 : 0;
      if (REFUSED.includes(e.status) || this.broken >= GIVE_UP_AFTER) {
        this._end(e);
        return;
      }
      this.opts.onStatus?.(e.status === 0 ? 'offline' : 'error', e);
    } finally {
      this.busy = false;
    }
    this.kick(this.again ? 0 : this._interval());
    this.again = false;
  }

  // One exchange: what was typed here goes up, what others typed comes down.
  async _send(final) {
    const sent = [];
    let size = 0;
    for (const u of this.pending) {
      size += u.length;
      if (sent.length && size > SEND_MAX) break;
      sent.push(u);
    }
    const update = sent.length ? Y.mergeUpdates(sent) : null;
    const res = await this._exchange({ client: this.client, session: this.session, since: this.since, updates: update ? [b64(update)] : [], cursor: this.cursor }, final);
    const same = res.session === this.session;
    if (same && update) {
      this.pending = this.pending.filter((u) => !sent.includes(u));
      Y.applyUpdate(this.known, update);
    }
    if (final || this.stopped) return;
    this.readOnly = res.permission === 'view';
    // Over the socket, presence comes as its own pushes after the first answer.
    if (res.peers) this.peers = res.peers;
    const news = [...(res.state ? [res.state] : []), ...(res.updates || [])].map(unb64);
    let base = null;
    if (same) {
      this.inbox.push(...news);
      // A push may already have moved `since` past this answer: never go back.
      this.since = Math.max(this.since ?? 0, res.since);
    } else {
      // The first answer, or the server started a new document from the note: join it, with what the editor has.
      if (this.joined) base = this.base;
      this.joined = false;
      this.session = res.session;
      this.since = res.since;
      this.inbox = news;
    }
    if (this.joined) this._takeIn();
    else if (!(await this._join(base))) return;
    this.opts.onPeers?.(this.peers);
    this.opts.onStatus?.('live');
  }

  // True once joined. base: the text the editor's was made from, when this session knows it.
  async _join(base) {
    if (!base && !this.saved) {
      this.saved = true;
      // The server has merged those edits: read the document again before joining.
      if (await this.opts.save?.()) return this._send(false).then(() => false);
    }
    while (this.opts.composing?.() && !this.stopped) await new Promise((r) => setTimeout(r, WORD_WAIT));
    const mine = await this.opts.mine();
    if (this.stopped) return false;
    this._meet(base || mine.base, mine.text);
    return true;
  }

  // The editor has `mine`, made from `base`; the server's document may say something else by now. Both get both
  // changes: the document ours, as a local edit, and the editor theirs.
  _meet(base, mine) {
    this.known = new Y.Doc();
    this.doc = new Y.Doc();
    this.writer = Math.floor(Math.random() * NEW_LINE);
    this.title = this.doc.getText('title');
    this.content = this.doc.getText('content');
    this._apply();
    this.pending = [];
    this.history = new Y.UndoManager([this.title, this.content]);
    const steps = () => this.opts.onHistory?.({ undo: this.history.canUndo(), redo: this.history.canRedo() });
    for (const now of ['stack-item-added', 'stack-item-popped', 'stack-cleared']) this.history.on(now, steps);
    steps();
    this.doc.on('update', (u, origin) => {
      if (origin === REMOTE) return;
      this.pending.push(u);
      // While there's no connection the next try is already planned.
      if (!this.failures) this.kick(this.sock?.ready ? 16 : 120);
    });
    this.joined = true;
    const both = this.readOnly ? this.text : mergeNote(base, mine, this.text);
    this._edit(both, MERGED);
    if (!sameText(both, mine)) this.opts.onRemote?.({ ...both, sel: null });
  }

  _apply() {
    for (const doc of [this.known, this.doc]) doc.transact(() => this.inbox.forEach((u) => Y.applyUpdate(doc, u, REMOTE)), REMOTE);
    this.inbox = [];
  }

  // What others typed, into the editor.
  _takeIn() {
    clearTimeout(this.wait);
    if (!this.joined || this.stopped || !this.inbox.length) return;
    const rest = this.restUntil - Date.now();
    if (rest > 0 || this.opts.composing?.()) {
      this.wait = setTimeout(() => this._takeIn(), Math.max(rest, WORD_WAIT));
      return;
    }
    const start = Date.now();
    const before = this.text;
    const sel = this._selRel(this.opts.getSelection?.());
    this._apply();
    const after = this.text;
    if (!sameText(before, after)) this.opts.onRemote?.({ ...after, sel: this._selAbs(sel) });
    // Cursors are stored relative to the text, so their positions moved with it.
    this.opts.onPeers?.(this.peers);
    // Showing it takes a while in a very long note. The keys pressed here come first, however fast others type.
    this.restUntil = Date.now() + 2 * (Date.now() - start);
  }

  // Over the socket when it's up, else (or if it drops mid-request) over HTTP. Updates are idempotent,
  // so resending ones the socket may have delivered is harmless.
  async _exchange(body, final) {
    if (this.sock?.ready && !final) {
      try {
        return await this.sock.request(body);
      } catch (e) {
        if (!e.transport) throw e;
      }
    }
    return api(`/api/notes/${encodeURIComponent(this.id)}/live`, { method: 'POST', body });
  }

  // Someone else's updates, pushed by the server.
  _onPush(m) {
    if (this.stopped || m.session !== this.session) return;
    this.inbox.push(...[...(m.state ? [m.state] : []), ...(m.updates || [])].map(unb64));
    this.since = Math.max(this.since ?? 0, m.since);
    this._takeIn();
  }

  _onPeers(peers) {
    if (this.stopped) return;
    this.peers = peers;
    if (this.joined) this.opts.onPeers?.(this.peers);
  }

  // A caret belongs to the letter before it: what someone else types at the same place then comes after it, and two
  // people can write side by side without mixing their letters.
  _selRel(sel) {
    if (!sel) return null;
    const field = sel.field === 'title' ? 'title' : 'content';
    const at = (i) => Y.createRelativePositionFromTypeIndex(this[field], i, -1);
    return { field, start: at(sel.start), end: at(sel.end) };
  }

  _selAbs(rel) {
    if (!rel) return null;
    const [start, end] = [rel.start, rel.end].map((p) => Y.createAbsolutePositionFromRelativePosition(p, this.doc)?.index);
    return start == null || end == null ? null : { field: rel.field, start, end };
  }
}

// Sign-out: leave every live note (sends what's unsent while the token still works).
onSignOut('live', () => [...sessions.values()].forEach((s) => s.stop()));
