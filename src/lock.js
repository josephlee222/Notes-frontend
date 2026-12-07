// A privacy lock for notes. It hides note content behind a PIN or the device's
// fingerprint/face unlock in this app. Note text is not encrypted.
import { Api } from './api';

const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const BIO_KEY = 'notes.bioCredential';
const UNLOCK_MS = 5 * 60 * 1000;

let unlockedUntil = 0;
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > UNLOCK_MS) unlockedUntil = 0;
});

export const isUnlocked = () => Date.now() < unlockedUntil;
export const markUnlocked = () => {
  unlockedUntil = Date.now() + 30 * 60 * 1000;
};
export const relock = () => {
  unlockedUntil = 0;
};

async function derive(pin, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return b64(bits);
}

export const hasPin = (user) => !!user?.lock?.hash;

export async function setPin(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = 150000;
  const lock = { v: 1, salt: b64(salt), iterations, hash: await derive(pin, salt, iterations) };
  const res = await Api.updateMe({ lock });
  return res.user || res;
}

export async function clearPin() {
  const res = await Api.updateMe({ lock: null });
  localStorage.removeItem(BIO_KEY);
  return res.user || res;
}

export async function verifyPin(user, pin) {
  const l = user?.lock;
  if (!l?.hash) return false;
  const h = await derive(pin, unb64(l.salt), l.iterations);
  if (h === l.hash) {
    markUnlocked();
    return true;
  }
  return false;
}

export function biometricAvailable() {
  return !!window.PublicKeyCredential && !!navigator.credentials;
}
export const hasBiometric = () => !!localStorage.getItem(BIO_KEY);

export async function enableBiometric(user) {
  if (!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.())) throw new Error('No fingerprint or face unlock on this device');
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
}

export const disableBiometric = () => localStorage.removeItem(BIO_KEY);

export async function unlockWithBiometric() {
  const id = localStorage.getItem(BIO_KEY);
  if (!id) return false;
  await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id: unb64(id), transports: ['internal'] }],
      userVerification: 'required',
      timeout: 60000,
    },
  });
  markUnlocked();
  return true;
}
