// The signed-in account's lifetime on this device. Anything that stores or runs work for one account
// registers a cleanup here with onSignOut(), so signing out (or a different account signing in) clears
// all of it in one pass: a new feature that keeps per-account data adds one onSignOut() call.
//
// Sign-out order matters. Requests still in flight are cancelled first and the session "epoch" moves on,
// so an answer that arrives later is thrown away instead of being written back after the wipe. Then each
// module's cleanup runs while the token is still valid (push needs it to unregister), and only then is
// stored data wiped. The caller drops the token last.
import * as db from './db';
import { clearFiles, countFiles } from './uploads/store';

const cleanups = new Map(); // name -> async () => void, run in registration order
let epoch = 0;
let controller = new AbortController();

export const sessionEpoch = () => epoch;
// True while signing out: no new work may start for the account.
export const signingOut = () => !!ending;
// Passed to every signed-in request, so sign-out can cancel them all at once.
export const sessionSignal = () => controller.signal;

export function onSignOut(name, fn) {
  cleanups.set(name, fn);
}

// Cancel in-flight work and start a new epoch: anything that captured the old epoch must not write.
function cancelInFlight() {
  epoch++;
  controller.abort();
  controller = new AbortController();
}

// ---- Account-scoped storage ----

// localStorage keys that hold one account's data. Device preferences (theme, rail items, sort, tips,
// panel open states) are left alone, and so is the look of the app, which signed-out pages keep (appearance.js). Keep this list next to the code that adds a new key.
const ACCOUNT_KEYS = [
  'notes.labelPrefs',
  'notes.labelPrefs.dirty',
  'notes.extraLabels',
  'notes.labels.recent',
  'notes.labels.open',
  'notes.labelMoves',
  'notes.tasks.hiddenLabels',
  'notes.shownReminders',
  'notes.pushRegistered',
  'notes.pushEndpoint',
  'notes.bioCredential',
  'notes.pref.ownAccent', // the last custom colour (Appearance.jsx)
];
/** Text not stored yet, one key per note and page (src/unsaved.js). */
export const DRAFT_PREFIX = 'notes.draft.';
// Caches holding files an account opened (see vite.config.js) and the reminders it was shown (push.js).
const ACCOUNT_CACHES = ['note-images', 'reminders'];

/** How many notes and files of someone else on this device never reached the server: signing in as userId would delete
 *  them. */
export async function unsentByOthers(userId, previousUserId = null) {
  const owner = (await db.getMeta('owner')) ?? previousUserId;
  if (String(owner ?? '') === String(userId)) return { notes: 0, files: 0 };
  return { notes: (await db.getDirtyNotes()).filter((n) => !n.purge).length, files: await countFiles() };
}

async function wipeStoredData() {
  await db.clearAll();
  await clearFiles().catch((e) => console.warn('clearing the files failed', e));
  [...ACCOUNT_KEYS, ...Object.keys(localStorage).filter((k) => k.startsWith(DRAFT_PREFIX))].forEach((k) => localStorage.removeItem(k));
  if ('caches' in window) await Promise.all(ACCOUNT_CACHES.map((c) => caches.delete(c).catch(() => false)));
}

let ending = null;
// Sign out: cancel, clean up every module, wipe. Safe to call more than once at the same time.
export function endSession() {
  ending ||= (async () => {
    cancelInFlight();
    for (const [name, fn] of cleanups) {
      try {
        await fn();
      } catch (e) {
        console.warn(`sign-out cleanup "${name}" failed`, e);
      }
    }
    // A write that slipped in while cleanups awaited belongs to the old epoch too.
    cancelInFlight();
    await wipeStoredData();
  })().finally(() => {
    ending = null;
  });
  return ending;
}

// ---- Several windows ----

// All windows of the app share the sign-in and the stored notes. The account this window shows is kept here, to
// notice when another window signed out, or in as someone else: nothing this window holds may go to that account.
let account = signedInAccount();
export const currentAccount = () => account;
export const setAccount = (id) => (account = id ?? null);
/** Who is signed in on this device now, whatever this window shows: the user's id, or null. */
export function signedInAccount() {
  try {
    return (localStorage.getItem('notes.token') && JSON.parse(localStorage.getItem('notes.user'))?.id) ?? null;
  } catch {
    return null;
  }
}
export const accountChanged = () => account != null && String(signedInAccount() ?? '') !== String(account);
/** Stops this window's work for its account without touching stored data: another window has taken care of that. */
export const leaveSession = cancelInFlight;

// ---- Which account the data on this device belongs to ----

// Runs before the first sync of a signed-in account, so nothing from another account is ever shown or
// synced into this one, whatever left it on the device.
//  - Recorded owner is someone else: wipe everything.
//  - No owner recorded (devices from before this check): on sign-in, keep the data only if it belongs to
//    the account that was last signed in here and is signing back in (a session that expired keeps its
//    offline edits); on app start, keep only unsynced edits and download everything else again, which
//    also clears notes a previous account left behind (once, when online).
export async function claimDevice(userId, { signIn = false, previousUserId = null } = {}) {
  if (userId == null) return;
  const owner = await db.getMeta('owner');
  if (owner != null) {
    if (String(owner) !== String(userId)) await endSession();
  } else if (signIn) {
    const same = previousUserId != null && String(previousUserId) === String(userId);
    if (!same && (await db.getAllNotes()).length) await endSession();
  } else {
    // Offline, the notes on the device are all there is to show: check again next time.
    if (!navigator.onLine) return;
    await db.rebuildKeepingUnsynced();
  }
  await db.setMeta('owner', userId);
}
