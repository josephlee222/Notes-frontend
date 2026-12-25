// Hearing about note changes at once, for parts of the app that need it while they are open (custom modules
// with the "events" permission). Changes come through the ordinary sync; this makes that sync run the moment
// the server has something new, instead of at its next minute.
//
// The server says "changed" over a small WebSocket (live_server/events.py in the backend), open only while
// someone is watching and the page is visible. Without it (the API on another origin, or the socket down) the
// app syncs every POLL milliseconds instead.
import { getToken } from './api';
import { liveSocketSupported } from './liveSocket';
import { onSignOut } from './session';
import { onServerChanges, sync } from './sync';

const POLL = 15000;
// Kept open this long after the last watcher left, so going from one module to another doesn't reconnect.
const LINGER = 5000;

const watchers = new Set();
let ws = null;
let ready = false;
let fails = 0;
let refused = false; // signed out, or no such route: poll until the next sign-in or reload
let retry = 0;
let poll = 0;
let linger = 0;
let soon = 0;

const visible = () => document.visibilityState === 'visible';
const wanted = () => (watchers.size > 0 || linger) && visible();

// Several changes in quick succession (someone typing elsewhere) are one sync.
function syncSoon() {
  soon ||= setTimeout(() => {
    soon = 0;
    sync();
  }, 100);
}

function connect() {
  clearTimeout(retry);
  if (ws || refused || !wanted() || !navigator.onLine || !liveSocketSupported()) return;
  const token = getToken();
  if (!token) return;
  let s;
  try {
    s = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/api/events/ws`);
  } catch {
    refused = true;
    return;
  }
  ws = s;
  s.onopen = () => s.send(JSON.stringify({ type: 'auth', token }));
  s.onmessage = (e) => {
    if (ws !== s) return;
    if (e.data === '{"type":"ready"}') {
      ready = true;
      fails = 0;
    }
    // Ready counts too: something may have changed before the socket was there.
    syncSoon();
  };
  s.onclose = (e) => {
    if (ws !== s) return;
    ws = null;
    ready = false;
    if (e.code === 4401 || e.code === 4400) refused = true;
    else retry = setTimeout(connect, Math.min(60000, 1000 * 2 ** fails++) * (0.75 + Math.random() / 2));
  };
}

function disconnect() {
  clearTimeout(retry);
  clearTimeout(linger);
  linger = 0;
  const s = ws;
  ws = null;
  ready = false;
  s?.close(1000);
}

const onVisible = () => (visible() ? connect() : disconnect());

function start() {
  clearTimeout(linger);
  linger = 0;
  if (!poll) {
    poll = setInterval(() => !ready && visible() && sync(), POLL);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', connect);
  }
  connect();
}

function stop() {
  clearInterval(poll);
  poll = 0;
  document.removeEventListener('visibilitychange', onVisible);
  window.removeEventListener('online', connect);
  linger = setTimeout(disconnect, LINGER);
}

/**
 * Hear about changes to this person's notes as soon as the server has them, whoever made them (this app too).
 * fn([{ id, type: 'created' | 'updated' | 'deleted', updated_at }]). Returns a function that stops it.
 */
export function watchNotes(fn) {
  watchers.add(fn);
  const off = onServerChanges(fn);
  if (watchers.size === 1) start();
  return () => {
    off();
    if (watchers.delete(fn) && !watchers.size) stop();
  };
}

onSignOut('note-events', () => {
  disconnect();
  refused = false;
  fails = 0;
});
