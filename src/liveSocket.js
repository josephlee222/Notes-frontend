// WebSocket transport for live editing (see live.js). It carries the same exchange as
// POST /api/notes/<id>/live, and the server also pushes other people's updates, presence and cursor
// changes as they happen, so an open note doesn't have to poll. If the socket can't open or drops,
// live.js keeps going over HTTP polling, and this class reconnects in the background.
//
// The socket is only used when the API is on this origin (VITE_API_BASE_URL=same-origin): nginx routes
// /api/notes/<id>/live/ws to the live server. Browsers can't send headers with a WebSocket, so the login
// token goes in the first message.
import { API_BASE } from './config';
import { getToken } from './api';

const OFF = import.meta.env.VITE_LIVE_WS === 'off';
const REQUEST_TIMEOUT = 10000;
const GIVE_UP_AFTER = 6; // failed connects in a row that never got "ready": polling only for this note

export function liveSocketSupported() {
  return !OFF && API_BASE === '' && typeof WebSocket !== 'undefined' && typeof location !== 'undefined';
}

class TransportError extends Error {
  constructor(message) {
    super(message);
    this.transport = true;
  }
}

export class LiveSocket {
  /**
   * handlers.onReady(): connected and signed in; exchanges can go over the socket.
   * handlers.onPush(msg), handlers.onPeers(peers), handlers.onStale(): server pushes.
   * handlers.onDown(): the socket closed (requests in flight fall back to HTTP).
   */
  constructor(noteId, client, handlers) {
    this.noteId = noteId;
    this.client = client;
    this.h = handlers;
    this.ws = null;
    this.ready = false;
    this.closed = false;
    this.fails = 0;
    this.seq = 0;
    this.waiting = new Map(); // request id -> { resolve, reject, timer }
    this.onOnline = () => this._connectSoon(0);
    window.addEventListener('online', this.onOnline);
    this._connect();
  }

  close() {
    this.closed = true;
    clearTimeout(this.retry);
    window.removeEventListener('online', this.onOnline);
    this._drop('closed');
    try {
      this.ws?.close(1000);
    } catch {
      /* already closed */
    }
    this.ws = null;
  }

  // The page came back into view: reconnect now if the socket dropped meanwhile.
  wake() {
    if (!this.closed && !this.ws && this.fails < GIVE_UP_AFTER) this._connectSoon(0);
  }

  // One exchange; resolves with the same answer as the HTTP endpoint. Rejects with an error whose
  // .status matches the HTTP one, or with .transport when the socket is gone (caller retries over HTTP).
  request(body) {
    if (!this.ready) return Promise.reject(new TransportError('not connected'));
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        // No answer: treat the connection as dead and start over.
        this.waiting.delete(id);
        reject(new TransportError('timed out'));
        this._restart();
      }, REQUEST_TIMEOUT);
      this.waiting.set(id, { resolve, reject, timer });
      try {
        this.ws.send(JSON.stringify({ type: 'exchange', id, body }));
      } catch {
        clearTimeout(timer);
        this.waiting.delete(id);
        reject(new TransportError('send failed'));
      }
    });
  }

  _url() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}/api/notes/${encodeURIComponent(this.noteId)}/live/ws`;
  }

  _connect() {
    if (this.closed || this.ws) return;
    if (!navigator.onLine) return; // the 'online' event reconnects
    const token = getToken();
    if (!token) return;
    let ws;
    try {
      ws = new WebSocket(this._url());
    } catch {
      this._failed();
      return;
    }
    this.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', token, client: this.client }));
    ws.onmessage = (ev) => {
      let m;
      try {
        m = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (ws !== this.ws) return;
      switch (m.type) {
        case 'ready':
          this.ready = true;
          this.fails = 0;
          this.h.onReady?.();
          break;
        case 'exchange': {
          const w = this.waiting.get(m.id);
          if (!w) return;
          this.waiting.delete(m.id);
          clearTimeout(w.timer);
          if (m.ok) w.resolve(m.res);
          else w.reject(Object.assign(new Error(m.error || 'Live editing failed'), { status: m.status }));
          break;
        }
        case 'push':
          this.h.onPush?.(m);
          break;
        case 'peers':
          this.h.onPeers?.(m.peers || []);
          break;
        case 'stale':
          this.h.onStale?.();
          break;
        default:
      }
    };
    ws.onclose = (ev) => {
      if (ws !== this.ws) return;
      const wasReady = this.ready;
      this.ws = null;
      this._drop('closed');
      if (this.closed) return;
      // 4401: signed out or token revoked; 4403: no access any more. HTTP polling finds out and reacts,
      // so don't keep reconnecting.
      if (ev.code === 4401 || ev.code === 4403 || ev.code === 4400) {
        this.closed = true;
        return;
      }
      if (wasReady) this._connectSoon(500 + Math.random() * 1000);
      else this._failed();
    };
    ws.onerror = () => {}; // onclose follows
  }

  _failed() {
    this.ws = null;
    this.fails++;
    if (this.fails >= GIVE_UP_AFTER) return; // no WebSocket route here: stay on polling
    this._connectSoon(Math.min(60000, 1000 * 2 ** this.fails) * (0.75 + Math.random() / 2));
  }

  _connectSoon(delay) {
    if (this.closed || this.ws) return;
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this._connect(), delay);
  }

  _restart() {
    const ws = this.ws;
    this.ws = null;
    this._drop('restart');
    try {
      ws?.close(4000);
    } catch {
      /* gone */
    }
    this._connectSoon(500);
  }

  _drop(why) {
    const wasReady = this.ready;
    this.ready = false;
    for (const w of this.waiting.values()) {
      clearTimeout(w.timer);
      w.reject(new TransportError(why));
    }
    this.waiting.clear();
    if (wasReady) this.h.onDown?.();
  }
}
