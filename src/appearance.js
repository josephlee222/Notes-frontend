// What people chose in Settings > Appearance. Two kinds:
//
//   of the account   accent, tinted, black, font, noteFont, spacing: the same on all its devices (unless this one is not synced)
//   of the device    theme, textSize, sync: a phone may be dark with large text, and a computer not
//
// Everything is kept on the device, so the first frame has it (paint.js) and signed-out pages keep it. The server has the last
// change of an account, with the time it was made (PUT /api/me/appearance): the newer one wins. So a device that was offline
// doesn't undo what was chosen on another one since. And what a change isn't about stays as the server has it: this device may
// not have heard yet of what was chosen on another one a moment ago.
//
// What another version of the app stored and this one doesn't know is kept and sent back as it is. Whatever draws it takes its
// own default then (accentHex in palette.js, knownFont in fonts/list.js).
import { useSyncExternalStore } from 'react';
import { api } from './api';
import { onSignOut, signedInAccount } from './session';

const ACCOUNT = { accent: 'amber', tinted: false, black: false, font: 'roboto', noteFont: 'app', spacing: 'default' };
const DEVICE = { theme: 'system', textSize: 100, sync: true };
export const DEFAULTS = { ...ACCOUNT, ...DEVICE };
export const THEMES = ['system', 'light', 'dark'];
export const TEXT_SIZES = [90, 100, 110, 125, 150]; // percent
export const SPACINGS = { compact: 0.88, default: 1, relaxed: 1.15 }; // times the line height of a note's text

// { user, born, at, sent, changed, look, alone }: changed names what was chosen here since it was sent, look has what isn't the
// default, alone is for no sync. (born: a server may give the number of a deleted account to the next one.)
const KEY = 'notes.appearance';
const OTHERS = 'notes.appearance.others'; // a list of the same, for accounts that were here before: see recordOf()
const THEME = 'notes.theme'; // (index.html reads it too)
const TEXT_SIZE = 'notes.textSize';

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage is blocked
  }
};
const write = (key, value) => {
  try {
    if (value == null) localStorage.removeItem(key);
    else if (value !== localStorage.getItem(key)) localStorage.setItem(key, value);
  } catch (e) {
    console.warn('not kept', key, e); // storage is full: it lasts until the app is closed
  }
};
const stored = () => [KEY, THEME, TEXT_SIZE].map(read).join();
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const time = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
// What isn't the default. (Anything odd would make the server refuse all of it.)
const counts = ([k, v]) => (Object.hasOwn(ACCOUNT, k) ? typeof v === typeof ACCOUNT[k] && v !== ACCOUNT[k] : v != null && typeof v !== 'object');
const own = (look) => Object.fromEntries(Object.entries(isObject(look) ? look : {}).filter(counts));

const accountOf = (kept) => {
  const { user = null, born, at, sent, changed, look, alone } = isObject(kept) ? kept : {};
  return { user, born, at: time(at), sent: time(sent), changed: Array.isArray(changed) ? changed.filter((k) => typeof k === 'string') : [], look: own(look), alone: !!alone };
};
const slim = ({ changed, alone, ...account }) => ({ ...account, ...(changed.length && { changed }), ...(alone && { alone }) });
const parsed = (key) => {
  try {
    return JSON.parse(read(key));
  } catch {
    return null; // not ours
  }
};

function load() {
  const theme = read(THEME);
  const textSize = Number(read(TEXT_SIZE));
  return {
    account: accountOf(parsed(KEY)),
    theme: THEMES.includes(theme) ? theme : DEVICE.theme,
    textSize: TEXT_SIZES.includes(textSize) ? textSize : DEVICE.textSize,
  };
}

const shownOf = ({ account, theme, textSize }) => ({ ...ACCOUNT, ...account.look, theme, textSize, sync: !account.alone });
let seen = stored(); // what `now` goes by, or what stays there when a change couldn't be kept
let now = load();
let shown = shownOf(now);
const subs = new Set();
const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
/** Everything that is chosen, by the names above. The same object until something changes. */
export const getAppearance = () => shown;
export const useAppearance = () => useSyncExternalStore(subscribe, getAppearance);

function become(next) {
  now = next;
  const all = shownOf(next);
  if (Object.keys({ ...all, ...shown }).every((k) => all[k] === shown[k])) return;
  shown = all;
  subs.forEach((fn) => fn());
}
/** Takes over what another window of the app changed. */
function catchUp() {
  const there = stored();
  if (there === seen) return;
  seen = there;
  become(load());
}
function keep(change) {
  const next = { ...now, ...change };
  if (change.account) write(KEY, JSON.stringify(slim(next.account)));
  if (change.theme) write(THEME, next.theme);
  if (change.textSize) write(TEXT_SIZE, next.textSize === DEVICE.textSize ? null : String(next.textSize));
  seen = stored();
  become(next);
}

let timer;
const sendSoon = () => {
  clearTimeout(timer);
  timer = setTimeout(sendAppearance, 600);
};
/** Changes some of it: setAppearance({ accent: 'blue' }). With DEFAULTS all of it is as at the start. */
export function setAppearance({ theme, textSize, sync, ...look }) {
  catchUp();
  const change = {};
  if (theme) change.theme = theme;
  if (textSize) change.textSize = textSize;
  let { account } = now;
  const all = own({ ...account.look, ...look });
  const names = Object.keys({ ...all, ...account.look }).filter((k) => all[k] !== account.look[k]);
  // (Later than what it follows, also where the clock of this device is behind.)
  if (names.length) account = { ...account, look: all, changed: [...new Set([...account.changed, ...names])], at: Math.max(Date.now(), account.at + 1) };
  // (Synced again, it is sent even where nothing was changed here: the answer is the account's.)
  if (sync !== undefined) account = { ...account, alone: !sync, sent: sync && account.alone ? Math.min(account.sent, account.at - 1) : account.sent };
  if (account !== now.account) change.account = account;
  keep(change);
  if (change.account) sendSoon();
}

/** What this device has of an account. That of the one before is put aside where nobody else knows it, for when they are back. */
function recordOf(user) {
  const { account } = now;
  const isTheirs = (a) => String(a.user ?? '') === String(user.id) && a.born === user.created_at;
  if (isTheirs(account)) return account;
  const kept = parsed(OTHERS);
  const all = [...(Array.isArray(kept) ? kept.map(accountOf) : []), account];
  const others = all.filter((a) => a.user != null && String(a.user) !== String(user.id) && (a.alone || a.at > a.sent));
  write(OTHERS, others.length ? JSON.stringify(others.map(slim)) : null);
  return all.find(isTheirs) || accountOf({ user: user.id, born: user.created_at });
}

let able = false; // the server keeps it: one from before Jan 2027 says nothing of it, and would be asked again every minute
/** What the server said about the account (`appearance` of the user: { at, look }, or null when none was ever chosen). old: that
 *  was a while ago, as when it is kept from the last time the app was open. */
export function accountAppearance(user, old = false) {
  if (!user) return;
  catchUp();
  able = user.appearance !== undefined;
  let account = recordOf(user);
  const theirs = isObject(user.appearance) ? user.appearance : {};
  const at = time(theirs.at);
  if (!account.alone) {
    // (Also one of the same time: that is what was sent from here, when the answer got lost.)
    if (at && at >= account.at) account = { ...account, at, sent: at, changed: [], look: own(theirs.look) };
    // It has lost what it had from here (a backup was restored), or this answer is from just before that: then it says so.
    else if (able && !old && at < account.sent) account = { ...account, sent: at, changed: Object.keys({ ...ACCOUNT, ...account.look }) };
  }
  if (account !== now.account) keep({ account });
  sendAppearance();
}

let sending = null;
let refused; // when a change was made that the server will never take: don't ask again every minute
/** Sends what was changed here, if the server doesn't have it yet. Offline it waits for the next time. */
export function sendAppearance() {
  clearTimeout(timer);
  catchUp();
  const { user, at, sent, alone } = now.account;
  if (!able || alone || user == null || at <= sent || at === refused || String(signedInAccount()) !== String(user)) return Promise.resolve();
  sending ||= send(now.account).finally(() => (sending = null));
  return sending;
}
async function send({ user, at, changed, look }) {
  let answer;
  try {
    answer = await api('/api/me/appearance', { method: 'PUT', body: { at, look, changed } });
  } catch (e) {
    if (e.status === 400) refused = at;
    return;
  }
  catchUp();
  const { account } = now;
  if (account.alone || String(account.user) !== String(user) || !Number.isSafeInteger(answer?.at)) return; // (at is 0 where nobody chose anything)
  if (account.at !== at && account.at > account.sent) {
    // Changed again meanwhile, which is the newest of all.
    const newest = Object.fromEntries(account.changed.map((k) => [k, account.look[k]]));
    keep({ account: { ...account, sent: answer.at, at: Math.max(account.at, answer.at + 1), look: own({ ...answer.look, ...newest }) } });
    sendSoon();
  } else if (account.at === at || answer.at > account.at) keep({ account: { ...account, at: answer.at, sent: answer.at, changed: [], look: own(answer.look) } });
}

// Another window changed it. One that was asleep may have missed that, so it looks again when it is shown.
if (typeof window !== 'undefined') {
  for (const event of ['storage', 'pageshow']) window.addEventListener(event, catchUp);
  document.addEventListener('visibilitychange', catchUp);
}
// It stays on the device as the last one used. What isn't sent yet goes first, or, offline, when the same account is back.
onSignOut('appearance', async () => {
  await sending;
  await sendAppearance();
});
