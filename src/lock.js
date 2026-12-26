// Locked notes are encrypted on this device with AES-GCM before they are stored or synced.
// A random data key (DEK) encrypts all of an account's locked notes. The DEK is wrapped with a key derived from the
// user's PIN or passphrase (PBKDF2-SHA256) and the wrapped copy is stored in user.lock on the server, so the server
// never sees the PIN, the DEK or note text.
//
// The wrapped copy is the only one, so while there is a lock the key in it is never replaced: changing the PIN wraps
// the same key again, and the server refuses a lock from a device that doesn't know the current one (saveLock).
// Locks that were removed stay in user.old_locks: another device may have locked a note before it heard of that, and
// the PIN of then still opens it (unlockOld).
import { Api, MODULES_STALE } from './api';
import { b64, unb64 } from './base64';
import { getMeta, setMeta } from './db';
import { onSignOut } from './session';
import { t } from './i18n';

const enc = new TextEncoder();
const dec = new TextDecoder();
const BIO_KEY = 'notes.bioCredential';
const ITER = 210000;
// Notes lock again after this long without writing in one, or this long with the app put away.
const IDLE = 30 * 60 * 1000;
const AWAY = 5 * 60 * 1000;
const CHECK = 10 * 1000;

let key = null; // { id, dek } while unlocked
let locked = false; // whether the account has a lock, as far as this device knows
const oldKeys = new Map(); // id -> dek: keys of earlier locks, opened since the app started
let until = 0;
let hiddenAt = 0;
let checking = null;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
export const onLockChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const closers = new Set();
/** fn() runs before the key goes and may still use it: an open note encrypts what was just typed. */
export const onLocking = (fn) => (closers.add(fn), () => closers.delete(fn));

const expired = () => Date.now() >= until || (hiddenAt > 0 && Date.now() - hiddenAt > AWAY);
export const isUnlocked = () => !!key && !expired();
/** Whether there is a key to encrypt with. There still is for the last edits when the time has just run out. */
export const getDek = () => key?.dek ?? null;

// By the clock, not with one long timer: that stands still while a computer sleeps.
const check = () => key && expired() && relock();
function setKey(next) {
  key = next;
  until = Date.now() + IDLE;
  hiddenAt = 0;
  clearInterval(checking);
  checking = setInterval(check, CHECK);
  emit();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') hiddenAt = Date.now();
  else {
    check();
    hiddenAt = 0;
  }
});

function forgetKey() {
  key = null;
  clearInterval(checking);
  emit();
}
let relocking = null;
/** Locks the notes again, once open ones have stored what was typed. */
export function relock() {
  const was = key;
  relocking ||= Promise.all([...closers].map(async (fn) => fn()))
    .catch(() => {})
    .then(() => key === was && forgetKey()) // (else the PIN was entered again meanwhile)
    .finally(() => (relocking = null));
  return relocking;
}

export const hasLock = () => locked || !!key;
/** Hears of the account's lock. It may have been removed or set anew on another device: the key here is an old one then. */
export function lockChanged(user) {
  locked = hasPin(user);
  if (!key || !user || (user.lock?.wrapped && (!user.lock.kid || user.lock.kid === key.id))) return;
  oldKeys.set(key.id, key.dek);
  relock();
}

async function kek(pin, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey', 'deriveBits']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function legacyHash(pin, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, 256));
}
// A data key's name (lock.kid): tells whether two locks open the same notes, and nothing about the key.
async function keyId(raw) {
  const hash = await crypto.subtle.digest('SHA-256', new Uint8Array([...enc.encode('notes key '), ...raw]));
  return b64(hash).slice(0, 16);
}
// The raw bytes are only around while a lock is opened or made; the key itself can't be read back.
const keyFrom = async (raw) => ({ id: await keyId(raw), dek: await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']) });

async function wrap(raw, secret, kind = 'pin') {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kek(secret, salt, ITER), raw);
  return { v: 2, salt: b64(salt), iterations: ITER, wrapped: { iv: b64(iv), ct: b64(ct) }, kid: await keyId(raw), ...(kind === 'passphrase' ? { kind } : {}) };
}
// The data key in a lock, or null when the PIN is wrong. (The first version of the app only had a hash of the PIN and
// didn't encrypt anything: a key is made then.)
async function unwrap(lock, secret) {
  const salt = unb64(lock.salt);
  if (!lock.wrapped) return (await legacyHash(secret, salt, lock.iterations)) === lock.hash ? crypto.getRandomValues(new Uint8Array(32)) : null;
  try {
    const k = await kek(secret, salt, lock.iterations);
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(lock.wrapped.iv) }, k, unb64(lock.wrapped.ct)));
  } catch {
    return null;
  }
}

export const hasPin = (user) => !!(user?.lock?.wrapped || user?.lock?.hash);
export const hasOldPin = (user) => !!user?.old_locks?.length;
// What unlocks locked notes: a PIN (4-8 digits, typed on a keypad) or a passphrase (typed as text).
export const lockKind = (user) => (user?.lock?.kind === 'passphrase' ? 'passphrase' : 'pin');
export const oldLockKind = (user) => (user?.old_locks?.some((l) => l.kind === 'passphrase') ? 'passphrase' : 'pin');
// A PIN only guards against someone holding the device: whoever has a copy of the server's data can try
// every PIN offline. A passphrase this long can't be worked through that way.
export const PASSPHRASE_MIN = 10;
export function checkSecret(kind, secret, confirm) {
  if (kind === 'passphrase') {
    if (secret.length < PASSPHRASE_MIN) return t('Use at least {n} characters', { n: PASSPHRASE_MIN });
  } else if (!/^\d{4,8}$/.test(secret)) return t('Use 4 to 8 digits');
  if (secret !== confirm) return kind === 'passphrase' ? t("Passphrases don't match") : t("PINs don't match");
  return '';
}

// Stores a lock with the same key as before (or a first one). Resolves to the user as the server has it now.
async function saveLock(user, lock) {
  const res = await Api.updateMe({ lock, replaces: user?.lock ?? null, same_key: true });
  return res.user || res;
}
/** The user with the lock another device set, when that is why saving one here failed. Else null. */
export const newerLock = (user, e) => (e?.code === 'lock_changed' ? { ...user, lock: e.data.lock, old_locks: e.data.old_locks } : null);

/** Unlock with the PIN. Returns the user (with a new lock if theirs was from before notes were encrypted, which takes
 *  the server), or null if the PIN is wrong. */
export async function unlockWithPin(user, secret) {
  const lock = user?.lock;
  const raw = lock && (await unwrap(lock, secret));
  if (!raw) return null;
  let now = user;
  if (!lock.wrapped) now = await saveLock(user, await wrap(raw, secret, lockKind(user)));
  setKey(await keyFrom(raw));
  await rememberForBiometric();
  if (lock.wrapped && !lock.kid) {
    // A lock from before keys had names. Nothing here needs it, other devices do.
    saveLock(user, { ...lock, kid: key.id }).then(() => window.dispatchEvent(new Event(MODULES_STALE)), () => {});
  }
  return now;
}

/** Try the PIN on the locks that were removed, for a note that was locked with one. True when one opened. */
export async function unlockOld(user, secret) {
  let found = false;
  for (const lock of user?.old_locks || []) {
    const raw = await unwrap(lock, secret);
    if (!raw) continue;
    const { id, dek } = await keyFrom(raw);
    oldKeys.set(id, dek);
    found = true;
  }
  return found;
}

/** Set the first PIN or passphrase (kind), or change it: that takes the current one. */
export async function setPin(user, secret, kind = 'pin', current = null) {
  const raw = hasPin(user) ? await unwrap(user.lock, current || '') : crypto.getRandomValues(new Uint8Array(32));
  if (!raw) throw new Error(lockKind(user) === 'passphrase' ? t('Wrong passphrase') : t('Wrong PIN'));
  const now = await saveLock(user, await wrap(raw, secret, kind));
  setKey(await keyFrom(raw));
  await rememberForBiometric();
  return now;
}

/** Removes the lock. The server refuses while notes are still locked (e.code: locked_notes). */
export async function clearPin(user) {
  const res = await Api.updateMe({ lock: null, replaces: user.lock });
  await disableBiometric();
  if (key) oldKeys.set(key.id, key.dek);
  locked = false;
  await relock();
  return res.user || res;
}

export async function encryptNote({ title, content }) {
  if (!key) throw new Error('Locked');
  if (!expired()) until = Date.now() + IDLE; // still being written in
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key.dek, enc.encode(JSON.stringify({ title, content })));
  return JSON.stringify({ v: 1, iv: b64(iv), ct: b64(ct) });
}

/** A locked note's { title, content }; old: it was locked with an earlier key. Rejects when no key here opens it. */
export async function decryptNote(str) {
  const { iv, ct } = JSON.parse(str);
  const data = [unb64(iv), unb64(ct)];
  const now = getDek();
  for (const dek of [now, ...oldKeys.values()]) {
    if (!dek) continue;
    try {
      const { title, content } = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data[0] }, dek, data[1])));
      return { title: title || '', content: content || '', old: dek !== now };
    } catch {
      /* not this one */
    }
  }
  throw new Error('Locked');
}

// ---- Fingerprint / face unlock (WebAuthn user verification gates a device-held copy of the key) ----

export function biometricAvailable() {
  return !!window.PublicKeyCredential && !!navigator.credentials;
}
export const hasBiometric = () => !!localStorage.getItem(BIO_KEY);

// (The key can't be read back out of IndexedDB either.)
async function rememberForBiometric() {
  if (!hasBiometric() || !key) return;
  // Another key than the PIN's: an earlier version of the app could lose that one when the PIN was changed after a
  // fingerprint, and this copy is then all that still opens the notes from before (openWaiting locks them with the new one).
  const [dek, kid] = await Promise.all([getMeta('bioDek'), getMeta('bioKid')]);
  if (dek && kid !== key.id) oldKeys.set(kid || BIO_KEY, dek);
  await setMeta('bioDek', key.dek);
  await setMeta('bioKid', key.id);
}

export async function enableBiometric(user) {
  if (!isUnlocked()) throw new Error(t('Unlock with your PIN first'));
  if (!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.())) throw new Error(t('No fingerprint or face unlock on this device'));
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Cloud Notepad', id: location.hostname },
      user: { id: enc.encode(String(user.id)), name: user.username, displayName: user.display_name || user.username },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000,
    },
  });
  localStorage.setItem(BIO_KEY, b64(cred.rawId));
  await rememberForBiometric();
}

export async function disableBiometric() {
  localStorage.removeItem(BIO_KEY);
  await setMeta('bioDek', null);
  await setMeta('bioKid', null);
}

/** False when the key kept for the fingerprint isn't the one of the lock any more: the PIN is needed once. */
export async function unlockWithBiometric(user) {
  const id = localStorage.getItem(BIO_KEY);
  const [dek, kid] = await Promise.all([getMeta('bioDek'), getMeta('bioKid')]);
  if (!id || !dek || !user?.lock?.wrapped || (user.lock.kid && user.lock.kid !== kid)) return false;
  await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id: unb64(id), transports: ['internal'] }],
      userVerification: 'required',
      timeout: 60000,
    },
  });
  setKey({ id: kid || null, dek });
  return true;
}

// Sign-out: forget the keys. The biometric copy is in the database and the credential id in storage,
// both wiped with the rest of the account's data.
onSignOut('lock', () => {
  oldKeys.clear();
  forgetKey();
});
