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
import { onSignOut } from './session';
import { LiveSocket, liveSocketSupported } from './liveSocket';

const REMOTE = 'remote';
const sessions = new Map(); // note id -> open LiveSession

// True while a live session that has joined holds this note's text: its edits reach the server as live
// updates (queued while offline), so normal sync leaves title/content out of its PUT. Before the session
// joins, or after it ends, sync sends the text with its base so the server merges it.
export function liveCovers(id) {
  const s = sessions.get(id);
  return !!s && s.joined && !s.stopped;
}

const b64 = (u8) => {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// Change ytext from `from` to `to` with one delete and one insert.
export function applyDiff(ytext, from, to) {
  if (from === to) return;
  const n = Math.min(from.length, to.length);
  let p = 0;
  while (p < n && from.charCodeAt(p) === to.charCodeAt(p)) p++;
  let s = 0;
  while (s < n - p && from.charCodeAt(from.length - 1 - s) === to.charCodeAt(to.length - 1 - s)) s++;
  // Don't split a surrogate pair.
  if (p > 0 && /[\uD800-\uDBFF]/.test(from[p - 1])) p--;
  const del = from.length - s - p;
  if (del > 0) ytext.delete(p, del);
  const ins = to.slice(p, to.length - s);
  if (ins) ytext.insert(p, ins);
}

export class LiveSession {
  /**
   * opts.onRemote({ title, content, sel }): text changed by someone else; sel is the local selection
   *   moved past their edits (or null).
   * opts.getSelection(): { start, end } of the local caret in the content, or null.
   * opts.onPeers(peers), opts.onStatus('connecting' | 'live' | 'offline' | 'error', error?)
   * opts.onJoin({ title, content }): first answer; returns the text the editor has now, which is
   *   merged in as a local edit when it differs (offline edits, typing while joining).
   */
  constructor(noteId, opts) {
    this.id = noteId;
    this.opts = opts;
    this.client = crypto.randomUUID().replace(/-/g, '');
    this.since = null;
    this.session = null;
    this.pending = [];
    this.peers = [];
    this.joined = false;
    this.stopped = false;
    this.busy = false;
    this.again = false;
    this.cursor = null;
    this.failures = 0;
    this.doc = null; // made once Yjs has loaded (see poll)
  }

  _newDoc() {
    this.doc?.destroy();
    this.doc = new Y.Doc();
    this.title = this.doc.getText('title');
    this.content = this.doc.getText('content');
    this.doc.on('update', (u, origin) => {
      if (origin !== REMOTE) {
        this.pending.push(u);
        this.kick(this.sock?.ready ? 16 : 120);
      }
    });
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

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.onVis);
    window.removeEventListener('online', this.onOnline);
    if (sessions.get(this.id) === this) sessions.delete(this.id);
    this.sock?.close();
    // Send anything still unsent, then leave.
    const send = this.pending.length ? this._send(true).catch(() => {}) : Promise.resolve();
    send.finally(() => api(`/api/notes/${encodeURIComponent(this.id)}/live?client=${this.client}`, { method: 'DELETE' }).catch(() => {}));
    setTimeout(() => this.doc?.destroy(), 3000);
  }

  get text() {
    return { title: this.title.toString(), content: this.content.toString() };
  }

  // Local edit: the editor's new text.
  setText({ title, content }) {
    if (!this.joined || this.readOnly) return;
    this.doc.transact(() => {
      if (title !== undefined) applyDiff(this.title, this.title.toString(), title);
      if (content !== undefined) applyDiff(this.content, this.content.toString(), content);
    });
  }

  // sel: { field: 'content' | 'title', start, end } or null.
  setCursor(sel) {
    if (!this.joined) return;
    const field = sel?.field === 'title' ? 'title' : 'content';
    const type = field === 'title' ? this.title : this.content;
    const enc = (i) => b64(Y.encodeRelativePosition(Y.createRelativePositionFromTypeIndex(type, i)));
    const next = sel ? { field, anchor: enc(sel.start), head: enc(sel.end) } : null;
    const key = JSON.stringify(next && [field, sel.start, sel.end]);
    if (key === this.cursorKey) return;
    this.cursorKey = key;
    this.cursor = next;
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

  kick(delay) {
    if (this.stopped) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.poll(), delay);
  }

  _interval() {
    if (this.failures) return Math.min(30000, 2000 * 2 ** (this.failures - 1));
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
    if (!this.doc) {
      try {
        await loadYjs();
      } catch {
        this.opts.onStatus?.('offline');
        this.kick(5000);
        return;
      }
      if (this.stopped) return;
      if (!this.doc) this._newDoc();
    }
    if (!navigator.onLine) {
      this.opts.onStatus?.('offline');
      this.kick(this._interval() || 5000);
      return;
    }
    this.busy = true;
    try {
      await this._send(false);
      this.failures = 0;
    } catch (e) {
      this.failures++;
      this.opts.onStatus?.(e.status === 0 ? 'offline' : 'error', e);
      if (e.status === 403 || e.status === 404 || e.status === 409) {
        this.stopped = true;
        if (sessions.get(this.id) === this) sessions.delete(this.id);
        this.opts.onEnd?.(e);
        return;
      }
    } finally {
      this.busy = false;
    }
    if (this.again) {
      this.again = false;
      this.kick(0);
    } else this.kick(this._interval());
  }

  async _send(final) {
    const sent = this.pending;
    this.pending = [];
    let res;
    try {
      res = await this._exchange(
        {
          client: this.client,
          session: this.session,
          since: this.since,
          updates: sent.length ? [b64(Y.mergeUpdates(sent))] : [],
          cursor: this.cursor,
        },
        final,
      );
    } catch (e) {
      this.pending = sent.concat(this.pending);
      throw e;
    }
    if (final || this.stopped) return;
    this.readOnly = res.permission === 'view';
    const before = this.text;
    const selRel = this._selRel();
    const lostLocal = res.reset && sent.length ? before : null;
    if (res.state && (res.reset || (this.session && this.session !== res.session))) {
      // The server started a new session: rebuild from its document.
      this.pending = [];
      this._newDoc();
    }
    if (res.state) Y.applyUpdate(this.doc, unb64(res.state), REMOTE);
    for (const u of res.updates || []) Y.applyUpdate(this.doc, unb64(u), REMOTE);
    // A push may already have moved `since` past this answer (same session): never go back.
    this.since = this.session === res.session && this.since != null ? Math.max(this.since, res.since) : res.since;
    this.session = res.session;
    // Over the socket, presence comes as its own pushes after the first answer.
    if (res.peers) this.peers = res.peers;
    if (!this.joined) {
      // The editor may first save edits made offline (sent with their base, so the server merges them);
      // their merged text then arrives with the next exchange.
      const mine = await this.opts.onJoin?.(this.text);
      if (this.stopped) return;
      // Saved and merged on the server: fetch the merged text before joining.
      if (mine === 'resync' && !this.resynced) {
        this.resynced = true;
        return this._send(false);
      }
      this.joined = true;
      if (mine && typeof mine === 'object' && !this.readOnly) this.setText(mine);
    } else if (lostLocal && !this.readOnly) {
      // Our unsent edits were for the old session: apply them again as plain text changes.
      this.setText(lostLocal);
    }
    const after = this.text;
    if (after.title !== before.title || after.content !== before.content) {
      this.opts.onRemote?.({ ...after, sel: this._selAbs(selRel) });
    }
    this.opts.onPeers?.(this.peers);
    this.opts.onStatus?.('live');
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
    if (!this.joined || this.stopped || !this.doc || m.session !== this.session) return;
    const before = this.text;
    const selRel = this._selRel();
    if (m.state) Y.applyUpdate(this.doc, unb64(m.state), REMOTE);
    for (const u of m.updates || []) Y.applyUpdate(this.doc, unb64(u), REMOTE);
    this.since = Math.max(this.since ?? 0, m.since);
    const after = this.text;
    if (after.title !== before.title || after.content !== before.content) {
      this.opts.onRemote?.({ ...after, sel: this._selAbs(selRel) });
      // Cursors are stored relative to the text, so their positions moved with it.
      this.opts.onPeers?.(this.peers);
    }
  }

  _onPeers(peers) {
    if (!this.joined || this.stopped) return;
    this.peers = peers;
    this.opts.onPeers?.(this.peers);
  }

  _selRel() {
    const s = this.opts.getSelection?.();
    if (!s) return null;
    const type = s.field === 'title' ? this.title : this.content;
    return {
      field: s.field || 'content',
      start: Y.createRelativePositionFromTypeIndex(type, s.start),
      end: Y.createRelativePositionFromTypeIndex(type, s.end),
    };
  }

  _selAbs(rel) {
    if (!rel) return null;
    const a = Y.createAbsolutePositionFromRelativePosition(rel.start, this.doc);
    const b = Y.createAbsolutePositionFromRelativePosition(rel.end, this.doc);
    return a && b ? { field: rel.field, start: a.index, end: b.index } : null;
  }
}

// Sign-out: leave every live note (sends what's unsent while the token still works).
onSignOut('live', () => [...sessions.values()].forEach((s) => s.stop()));
