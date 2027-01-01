// For the tests: a server that keeps things for a module, and the SDK's storage on it.
// vi.mock('notes-sdk', async (original) => ({ ...(await original()), storage }));

export const copy = (v) => JSON.parse(JSON.stringify(v));
/** What is kept, what was asked for ('set p:1'), and what fails: an error, or fails(method, key) that gives one. */
export const server = { kept: new Map(), fails: null, calls: [], count: 0 };
export const error = (code, data = {}) => Object.assign(new Error(code), { code, data });
/** What the SDK's storage does, as one device has it. Everything is asked for at once, and answered a moment later. */
export const storage = {
  ask(method, key, run) {
    server.calls.push(`${method} ${key}`);
    const why = typeof server.fails === 'function' ? server.fails(method, key) : server.fails;
    let answer;
    try {
      if (why) throw why;
      const result = copy(run());
      answer = () => result;
    } catch (e) {
      answer = () => Promise.reject(e);
    }
    return new Promise((done) => setTimeout(done, 20)).then(answer);
  },
  entry: (key) => storage.ask('get', key, () => server.kept.get(key) || { value: null, updated_at: null }),
  get: (key) => storage.entry(key).then((r) => r.value),
  set: (key, value, { updatedAt } = {}) =>
    storage.ask('set', key, () => {
      const now = server.kept.get(key) || { value: null, updated_at: null };
      if (updatedAt !== undefined && updatedAt !== now.updated_at) throw error('conflict', copy(now));
      const at = new Date(Date.now() + ++server.count).toISOString();
      server.kept.set(key, { value: copy(value), updated_at: at });
      return { updated_at: at };
    }),
  delete: (key) => storage.ask('delete', key, () => server.kept.delete(key)),
  list: (prefix = '') => storage.ask('list', prefix, () => ({ items: [...server.kept].filter(([key]) => key.startsWith(prefix)).map(([key, v]) => ({ key, size: JSON.stringify(v.value).length, updated_at: v.updated_at })), used: 1, limit: 2 })),
};
