// PIN and passphrase locks: what each accepts, and that a passphrase lock unlocks with the passphrase only.
import { describe, expect, it, vi } from 'vitest';

const meta = new Map();
const ls = new Map();
vi.stubGlobal('document', { addEventListener: () => {}, visibilityState: 'visible' });
vi.stubGlobal('localStorage', { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v), removeItem: (k) => ls.delete(k) });
vi.mock('./db', () => ({ getMeta: async (k) => meta.get(k), setMeta: async (k, v) => meta.set(k, v) }));
vi.mock('./session', () => ({ onSignOut: () => {} }));
let saved = null;
vi.mock('./api', () => ({ Api: { updateMe: async ({ lock }) => ((saved = lock), { user: { lock } }) } }));

const { checkSecret, lockKind, lockWord, setPin, unlockWithPin, relock, isUnlocked, PASSPHRASE_MIN } = await import('./lock');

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

describe('passphrase lock', () => {
  it('is stored with its kind and unlocks with the passphrase only', async () => {
    const user = await setPin({}, 'correct horse battery', 'passphrase');
    expect(saved.kind).toBe('passphrase');
    expect(lockKind(user)).toBe('passphrase');
    expect(lockWord(user)).toBe('passphrase');
    relock();
    expect(await unlockWithPin(user, 'wrong horse battery')).toBeNull();
    expect(isUnlocked()).toBe(false);
    expect(await unlockWithPin(user, 'correct horse battery')).toBe(user);
    expect(isUnlocked()).toBe(true);
  });
  it('switching back to a PIN keeps the same data key and drops the kind', async () => {
    const user = await setPin({ lock: saved }, '2468', 'pin');
    expect(saved.kind).toBeUndefined();
    expect(lockKind(user)).toBe('pin');
    relock();
    expect(await unlockWithPin(user, '2468')).toBe(user);
  });
});
