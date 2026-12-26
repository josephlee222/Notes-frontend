// The lock itself: what a PIN or passphrase accepts, that the data key stays the same whatever happens to it, how
// long it stays open, and fingerprints.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const meta = new Map();
const ls = new Map();
const onDocument = {};
const doc = { addEventListener: (type, fn) => (onDocument[type] = fn), visibilityState: 'visible' };
vi.stubGlobal('document', doc);
vi.stubGlobal('window', { dispatchEvent: vi.fn() });
vi.stubGlobal('location', { hostname: 'localhost' });
vi.stubGlobal('localStorage', { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v), removeItem: (k) => ls.delete(k) });
vi.mock('./db', () => ({ getMeta: async (k) => meta.get(k), setMeta: async (k, v) => meta.set(k, v) }));
vi.mock('./session', () => ({ onSignOut: () => {} }));

// The account as the server has it: it takes a new lock only from someone who knows the current one.
let account = {};
const sent = [];
vi.mock('./api', () => ({
  MODULES_STALE: 'stale',
  Api: {
    updateMe: async (data) => {
      sent.push(data);
      if (JSON.stringify(data.replaces) !== JSON.stringify(account.lock ?? null)) {
        throw Object.assign(new Error('changed'), { code: 'lock_changed', data: { lock: account.lock ?? null, old_locks: account.old_locks } });
      }
      account = { ...account, lock: data.lock, old_locks: data.lock ? account.old_locks : [account.lock, ...(account.old_locks || [])] };
      return { user: account };
    },
  },
}));

const lock = await import('./lock');
const { checkSecret, clearPin, decryptNote, encryptNote, getDek, isUnlocked, lockChanged, lockKind, newerLock, onLocking, relock, setPin, unlockOld, unlockWithPin, PASSPHRASE_MIN } = lock;
const text = { title: 'Bank', content: 'code 1234' };
const open = async (str) => {
  const { title, content } = await decryptNote(str);
  return { title, content };
};

beforeEach(async () => {
  await relock();
  account = {};
  sent.length = 0;
  meta.clear();
  ls.clear();
  doc.visibilityState = 'visible';
});
afterEach(() => vi.useRealTimers());

describe('checkSecret', () => {
  it('PINs are 4 to 8 digits', () => {
    expect(checkSecret('pin', '123', '123')).toMatch(/4 to 8/);
    expect(checkSecret('pin', 'abcd', 'abcd')).toMatch(/4 to 8/);
    expect(checkSecret('pin', '1234', '1235')).toMatch(/match/);
    expect(checkSecret('pin', '12345678', '12345678')).toBe('');
  });
  it(`passphrases need ${PASSPHRASE_MIN}+ characters of any kind`, () => {
    expect(checkSecret('passphrase', 'short one', 'short one')).toMatch(/at least/);
    expect(checkSecret('passphrase', 'correct horse', 'correct hose')).toMatch(/match/);
    expect(checkSecret('passphrase', 'correct horse', 'correct horse')).toBe('');
  });
});

describe('the lock', () => {
  it('a passphrase lock is stored with its kind and unlocks with the passphrase only', async () => {
    const user = await setPin({}, 'correct horse battery', 'passphrase');
    expect(lockKind(user)).toBe('passphrase');
    await relock();
    expect(await unlockWithPin(user, 'wrong horse battery')).toBeNull();
    expect(isUnlocked()).toBe(false);
    expect(await unlockWithPin(user, 'correct horse battery')).toBe(user);
    expect(isUnlocked()).toBe(true);
  });

  it('changing the PIN takes the current one and keeps the key', async () => {
    const first = await setPin({}, 'correct horse battery', 'passphrase');
    const note = await encryptNote(text);
    await relock();
    await expect(setPin(first, '2468', 'pin', 'something else')).rejects.toThrow(/Wrong passphrase/);
    await expect(setPin(first, '2468', 'pin')).rejects.toThrow(/Wrong passphrase/);
    expect(account).toEqual(first);
    const second = await setPin(first, '2468', 'pin', 'correct horse battery');
    expect(lockKind(second)).toBe('pin');
    expect(second.lock.kid).toBe(first.lock.kid);
    await relock();
    expect(await unlockWithPin(second, 'correct horse battery')).toBeNull();
    await unlockWithPin(second, '2468');
    expect(await open(note)).toEqual(text);
  });

  it('a second device can not replace the lock of the first', async () => {
    const user = await setPin({}, '1111');
    await relock();
    const e = await setPin({ id: 1 }, '2222').catch((x) => x);
    expect(newerLock({ id: 1 }, e)).toMatchObject({ id: 1, lock: user.lock });
    expect(isUnlocked()).toBe(false);
    expect(account.lock).toEqual(user.lock);
  });

  it('gives a lock from before keys had names one, without changing it otherwise', async () => {
    const user = await setPin({}, '1111');
    const { kid, ...old } = user.lock;
    account = { lock: old };
    await relock();
    expect(await unlockWithPin({ lock: old }, '1111')).toEqual({ lock: old });
    await vi.waitFor(() => expect(account.lock).toEqual({ ...old, kid }));
  });

  it('opens notes locked with a PIN that was removed since', async () => {
    const first = await setPin({}, '1111');
    const note = await encryptNote(text);
    const none = await clearPin(first);
    expect(none.lock).toBeNull();
    const second = await setPin(none, '2222');
    expect(second.lock.kid).not.toBe(first.lock.kid);
    expect((await decryptNote(note)).old).toBe(true); // still known: it was opened in this session
    lock.lockChanged({ lock: null });
    expect(await unlockOld(second, '3333')).toBe(false);
    expect(await unlockOld(second, '1111')).toBe(true);
    expect(await open(note)).toEqual(text);
  });

  it('is locked when another device removed or replaced it', async () => {
    const user = await setPin({}, '1111');
    lockChanged(user);
    expect(isUnlocked()).toBe(true);
    lockChanged({ ...user, lock: { ...user.lock, salt: 'other PIN, same key' } });
    expect(isUnlocked()).toBe(true);
    const note = await encryptNote(text);
    // What was just typed is still stored, with the key there was.
    let stored;
    const off = onLocking(async () => (stored = await encryptNote(text)));
    lockChanged({ ...user, lock: { ...user.lock, kid: 'another key' } });
    await relock();
    off();
    expect(isUnlocked()).toBe(false);
    expect(await decryptNote(stored)).toEqual({ ...text, old: true });
    expect(getDek()).toBeNull();
    expect(await decryptNote(note)).toEqual({ ...text, old: true });
  });

  it('encrypts long notes', async () => {
    await setPin({}, '1111');
    const long = { title: 'long', content: 'ä1'.repeat(700_000) };
    expect(await open(await encryptNote(long))).toEqual(long);
  });
});

describe('how long it stays unlocked', () => {
  const MIN = 60_000;
  beforeEach(async () => {
    await setPin({}, '1111');
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] });
    await unlockWithPin(account, '1111'); // with the timers above
  });
  const pass = (ms) => vi.advanceTimersByTimeAsync(ms);

  it('locks 30 minutes after the last edit', async () => {
    await pass(29 * MIN);
    await encryptNote(text);
    await pass(29 * MIN);
    expect(isUnlocked()).toBe(true);
    await pass(2 * MIN);
    expect(isUnlocked()).toBe(false);
    expect(getDek()).toBeNull();
  });

  it('stores what was typed before the key goes', async () => {
    let stored;
    const off = onLocking(async () => (stored = await encryptNote(text)));
    await pass(31 * MIN);
    await vi.waitFor(() => expect(getDek()).toBeNull());
    off();
    vi.useRealTimers();
    await unlockWithPin(account, '1111');
    expect(await open(stored)).toEqual(text);
  });

  it('locks after five minutes in the background, not after four', async () => {
    const show = (state) => {
      doc.visibilityState = state;
      onDocument.visibilitychange();
    };
    show('hidden');
    await pass(4 * MIN);
    show('visible');
    await pass(3 * MIN);
    expect(isUnlocked()).toBe(true);
    show('hidden');
    await pass(6 * MIN);
    expect(isUnlocked()).toBe(false);
  });

  it('locks as soon as a computer that slept wakes up', async () => {
    vi.setSystemTime(Date.now() + 8 * 60 * MIN); // the timers stood still
    expect(isUnlocked()).toBe(false);
    onDocument.visibilitychange();
    await vi.waitFor(() => expect(getDek()).toBeNull());
  });
});

describe('fingerprint', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', { credentials: { create: async () => ({ rawId: new Uint8Array([1, 2, 3]) }), get: async () => ({}) } });
    vi.stubGlobal('PublicKeyCredential', { isUserVerifyingPlatformAuthenticatorAvailable: async () => true });
  });

  it('opens the same notes, also after the PIN was changed', async () => {
    const first = await setPin({ id: 1, username: 'a' }, '1111');
    const note = await encryptNote(text);
    await lock.enableBiometric({ id: 1, username: 'a' });
    await relock();
    expect(await lock.unlockWithBiometric(first)).toBe(true);
    expect(await open(note)).toEqual(text);
    const second = await setPin(first, '2222', 'pin', '1111');
    await relock();
    expect(await lock.unlockWithBiometric(second)).toBe(true);
    expect(await open(note)).toEqual(text);
    expect(await open(await encryptNote(text))).toEqual(text);
  });

  it('still opens notes whose key an earlier version of the app replaced', async () => {
    // Unlocked by fingerprint, that version made a new key when the PIN was changed. The fingerprint has the first one.
    const first = await setPin({ id: 1, username: 'a' }, '1111');
    const note = await encryptNote(text);
    await lock.enableBiometric({ id: 1, username: 'a' });
    meta.delete('bioKid'); // which it didn't keep
    account = {};
    const { kid: _, ...second } = (await relock(), await setPin({ id: 1 }, '2222')).lock;
    expect(second.salt).not.toBe(first.lock.salt);
    expect(await decryptNote(note)).toEqual({ ...text, old: true }); // for openWaiting, which locks it with the new one
  });

  it('is refused once the lock has another key', async () => {
    const first = await setPin({ id: 1, username: 'a' }, '1111');
    await lock.enableBiometric({ id: 1, username: 'a' });
    await relock();
    expect(await lock.unlockWithBiometric({ lock: { ...first.lock, kid: 'another key' } })).toBe(false);
    expect(await lock.unlockWithBiometric({ lock: null })).toBe(false);
    expect(isUnlocked()).toBe(false);
  });
});
