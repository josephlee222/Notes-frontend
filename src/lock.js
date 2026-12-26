// Locked notes are encrypted on this device with AES-GCM before they are stored or synced.
// A random data key (DEK) encrypts notes. The DEK is wrapped with a key derived from the
// user's PIN (PBKDF2-SHA256) and the wrapped copy is stored in user.lock on the server,
// so the server never sees the PIN, the DEK or note text.
import { Api } from './api';
import { getMeta, setMeta } from './db';
import { onSignOut } from './session';
import { t } from './i18n';

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const BIO_KEY = 'notes.bioCredential';
const UNLOCK_MS = 5 * 60 * 1000;
const ITER = 210000;

let dek = null; // CryptoKey while unlocked
let unlockedUntil = 0;
let hiddenAt = 0;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
export const onLockChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > UNLOCK_MS) relock();
});

export const isUnlocked = () => !!dek && Date.now() < unlockedUntil;
export const getDek = () => (isUnlocked() ? dek : null);
function setUnlocked(key) {
  dek = key;
  unlockedUntil = Date.now() + 30 * 60 * 1000;
  emit();
}
export function relock() {
  dek = null;
  unlockedUntil = 0;
  emit();
}

async function kek(pin, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey', 'deriveBits']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function legacyHash(pin, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, 256));
}
const importDek = (raw) => crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

async function wrap(rawDek, pin, kind = 'pin') {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await kek(pin, salt, ITER);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, rawDek);
  return { v: 2, salt: b64(salt), iterations: ITER, wrapped: { iv: b64(iv), ct: b64(ct) }, ...(kind === 'passphrase' ? { kind } : {}) };
}

export const hasPin = (user) => !!(user?.lock?.wrapped || user?.lock?.hash);
// What unlocks locked notes: a PIN (4-8 digits, typed on a keypad) or a passphrase (typed as text).
export const lockKind = (user) => (user?.lock?.kind === 'passphrase' ? 'passphrase' : 'pin');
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

// Raw DEK bytes are only kept while re-wrapping (PIN change); otherwise keys are non-extractable.
let rawForRewrap = null;

/** Unlock with the PIN. Upgrades a v1 (hash-only) lock to v2 when online. Returns the updated user, or null if the PIN is wrong. */
export async function unlockWithPin(user, pin) {
  const l = user?.lock;
  if (!l) return null;
  if (l.v === 2) {
    try {
      const k = await kek(pin, unb64(l.salt), l.iterations);
      const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(l.wrapped.iv) }, k, unb64(l.wrapped.ct));
      rawForRewrap = new Uint8Array(raw);
      setUnlocked(await importDek(raw));
      await rememberForBiometric();
      return user;
    } catch {
      return null;
    }
  }
  // v1: verify the old hash, then create a data key.
  if ((await legacyHash(pin, unb64(l.salt), l.iterations)) !== l.hash) return null;
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const lock = await wrap(raw, pin, lockKind(user));
  const res = await Api.updateMe({ lock });
  rawForRewrap = raw;
  setUnlocked(await importDek(raw));
  await rememberForBiometric();
  return res.user || res;
}

/** Set or change the PIN or passphrase (kind). Keeps the existing data key when unlocked, so encrypted notes stay readable. */
export async function setPin(user, pin, kind = 'pin') {
  if (hasPin(user) && !isUnlocked()) throw new Error(lockKind(user) === 'passphrase' ? t('Unlock with your current passphrase first') : t('Unlock with your current PIN first'));
  const raw = rawForRewrap || crypto.getRandomValues(new Uint8Array(32));
  const lock = await wrap(raw, pin, kind);
  const res = await Api.updateMe({ lock });
  rawForRewrap = raw;
  setUnlocked(await importDek(raw));
  return res.user || res;
}

export async function clearPin() {
  const res = await Api.updateMe({ lock: null });
  localStorage.removeItem(BIO_KEY);
  await setMeta('bioDek', null);
  rawForRewrap = null;
  relock();
  return res.user || res;
}

export async function encryptNote({ title, content }) {
  const key = getDek();
  if (!key) throw new Error('Locked');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify({ title, content })));
  return JSON.stringify({ v: 1, iv: b64(iv), ct: b64(ct) });
}

export async function decryptNote(str) {
  const key = getDek();
  if (!key) throw new Error('Locked');
  const { iv, ct } = JSON.parse(str);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(ct));
  return JSON.parse(dec.decode(pt));
}

// ---- Fingerprint / face unlock (WebAuthn user verification gates a device-held copy of the key) ----

export function biometricAvailable() {
  return !!window.PublicKeyCredential && !!navigator.credentials;
}
export const hasBiometric = () => !!localStorage.getItem(BIO_KEY);

async function rememberForBiometric() {
  if (hasBiometric() && dek) await setMeta('bioDek', dek); // non-extractable CryptoKey in IndexedDB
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
  await setMeta('bioDek', dek);
}

export async function disableBiometric() {
  localStorage.removeItem(BIO_KEY);
  await setMeta('bioDek', null);
}

export async function unlockWithBiometric() {
  const id = localStorage.getItem(BIO_KEY);
  if (!id) return false;
  const key = await getMeta('bioDek');
  if (!key) return false;
  await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id: unb64(id), transports: ['internal'] }],
      userVerification: 'required',
      timeout: 60000,
    },
  });
  setUnlocked(key);
  return true;
}

// Sign-out: forget the key. The biometric copy is in the database and the credential id in storage,
// both wiped with the rest of the account's data.
onSignOut('lock', () => {
  rawForRewrap = null;
  relock();
});
