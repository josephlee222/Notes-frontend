// Gateway errors (502/503/504) and dropped connections are retried once for requests that are safe to repeat.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let someoneElse = false;
vi.mock('./session', () => ({ sessionSignal: () => new AbortController().signal, accountChanged: () => someoneElse }));
vi.mock('./media', () => ({ rememberSize: () => {} }));

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });

const { api, Api, setUnauthorizedHandler } = await import('./api');
const reply = (status, body = {}) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  globalThis.fetch = vi.fn();
});

describe('api retries', () => {
  it('repeats a GET once after a 502', async () => {
    fetch.mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 })).mockResolvedValueOnce(reply(200, { ok: 1 }));
    expect(await api('/api/notes')).toEqual({ ok: 1 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('gives up after the second gateway error', async () => {
    fetch.mockResolvedValue(reply(503));
    await expect(api('/api/notes')).rejects.toMatchObject({ status: 503 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('repeats a dropped connection for a note save', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(reply(200, { id: 'n' }));
    expect(await Api.putNote({ id: 'n' })).toEqual({ id: 'n' });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('repeats sign-in, which opts in', async () => {
    fetch.mockResolvedValueOnce(reply(502)).mockResolvedValueOnce(reply(200, { token: 't' }));
    await Api.login('a', 'b');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('never repeats other POSTs or client errors', async () => {
    fetch.mockResolvedValue(reply(502));
    await expect(Api.addComment('n', 'hi')).rejects.toMatchObject({ status: 502 });
    expect(fetch).toHaveBeenCalledTimes(1);
    fetch.mockReset();
    fetch.mockResolvedValue(reply(404, { error: 'Not found' }));
    await expect(api('/api/notes/x')).rejects.toMatchObject({ status: 404 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('what a failed request says', () => {
  const said = async (status, body) => {
    fetch.mockImplementation(async () => reply(status, body));
    return (await api('/api/notes/x').catch((e) => e)).message;
  };

  it("the server's own words for what it refuses, and the same words for everything it broke down on", async () => {
    expect(await said(403, { error: 'Only the owner can do that' })).toBe('Only the owner can do that');
    expect(await said(418)).toBe('Request failed (418)');
    for (const [status, body] of [[500, { error: 'Internal server error' }], [502, 'Bad gateway'], [503, { error: 'database is locked' }], [504]])
      expect(await said(status, body)).toBe('Something went wrong on the server. Try again.');
  });
});

describe('a new token for this device', () => {
  const TOKEN = 'notes.token';
  // What is kept when `meanwhile` happens between the question and its answer.
  const kept = async (ask, meanwhile = () => {}) => {
    store.set(TOKEN, 'old');
    fetch.mockImplementationOnce(async () => (meanwhile(), reply(200, { username: 'ana', token: 'new' })));
    const data = await ask();
    expect(data).toEqual({ username: 'ana' }); // (AuthContext stores this as the account)
    return store.get(TOKEN);
  };
  const password = () => Api.updateMe({ new_password: 'x' });
  afterEach(() => {
    someoneElse = false;
    store.delete(TOKEN);
  });

  it('replaces the old one', async () => {
    expect([await kept(Api.me), await kept(password)]).toEqual(['new', 'new']);
  });

  it('never comes back after signing out', async () => {
    const signOut = () => store.delete(TOKEN);
    expect([await kept(Api.me, signOut), await kept(password, signOut)]).toEqual([undefined, undefined]);
  });

  it("never replaces someone else's sign-in in another window", async () => {
    const other = () => {
      store.set(TOKEN, 'theirs');
      someoneElse = true;
    };
    expect([await kept(Api.me, other), await kept(password, other)]).toEqual(['theirs', 'theirs']);
  });

  it('when a password change and a renewal cross, the one that counts stays', async () => {
    expect(await kept(Api.me, () => store.set(TOKEN, 'after the password change'))).toBe('after the password change');
    expect(await kept(password, () => store.set(TOKEN, 'renewed meanwhile'))).toBe('new');
  });

  it('one that came while the old one was refused keeps this device signed in', async () => {
    const ended = vi.fn();
    setUnauthorizedHandler(ended);
    vi.useFakeTimers();
    fetch.mockImplementation(async (_, { headers }) => reply(headers.Authorization === 'Bearer new' ? 200 : 401));
    for (const [now, times] of [['new', 0], ['old', 1]]) {
      store.set(TOKEN, 'old');
      const asked = Api.me().catch((e) => e.status);
      store.set(TOKEN, now);
      expect(await asked).toBe(401);
      await vi.advanceTimersByTimeAsync(2000);
      expect(ended).toHaveBeenCalledTimes(times);
    }
    vi.useRealTimers();
    setUnauthorizedHandler(() => {});
  });

  it('an old sign-in that is still good leaves the token alone', async () => {
    store.set(TOKEN, 'old');
    fetch.mockResolvedValueOnce(reply(200, { username: 'ana' }));
    await Api.me();
    expect(store.get(TOKEN)).toBe('old');
  });
});

describe('uploads', () => {
  let request;
  beforeEach(() => {
    vi.useFakeTimers();
    globalThis.XMLHttpRequest = class {
      constructor() {
        request = this;
        this.upload = {};
      }
      open() {}
      setRequestHeader() {}
      send() {}
      abort() {
        this.onabort?.();
      }
      answer(status, body) {
        Object.assign(this, { status, responseText: body });
        this.onload();
      }
    };
  });
  afterEach(() => vi.useRealTimers());
  const failure = (sent) => sent.then(() => null, (e) => e.status);

  it('a server that never answers counts as no connection, but not while bytes still go out', async () => {
    const sent = failure(Api.upload(new Blob(['x'])));
    await vi.advanceTimersByTimeAsync(80_000);
    request.upload.onprogress({ lengthComputable: true, loaded: 1, total: 2 });
    await vi.advanceTimersByTimeAsync(80_000);
    let over = false;
    sent.then(() => (over = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(over).toBe(false);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await sent).toBe(0);
  });

  it('a page from the network in between (a sign-in for the wifi) is not an answer', async () => {
    const sent = failure(Api.upload(new Blob(['x'])));
    request.answer(200, '<html>Welcome to the hotel</html>');
    expect(await sent).toBe(0);
  });

  it('gives what the server says', async () => {
    const sent = Api.upload(new Blob(['x']));
    request.answer(201, '{"url":"/uploads/1.png"}');
    expect((await sent).url).toBe('/uploads/1.png');
    const refused = Api.upload(new Blob(['x']));
    request.answer(413, '{"error":"Storage quota exceeded"}');
    await expect(refused).rejects.toMatchObject({ status: 413, message: 'Your storage is full' });
    const broken = Api.upload(new Blob(['x']));
    request.answer(500, '{"error":"Internal server error"}');
    await expect(broken).rejects.toMatchObject({ status: 500, message: 'Something went wrong on the server. Try again.' });
  });
});
