import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const LIST = { math: ['assets/katex-a.js', 'assets/katex-a.css'], graph: ['assets/GraphPage-b.js', 'assets/shared-c.js'], tasks: ['assets/shared-c.js'] };

describe('warmModules', () => {
  let fetched;
  let cached;
  let sw;
  beforeEach(() => {
    vi.resetModules();
    fetched = [];
    cached = new Set(['/assets/katex-a.css']);
    sw = { controller: {}, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal('navigator', { onLine: true, serviceWorker: sw });
    vi.stubGlobal('caches', { match: async (u) => cached.has(u) });
    vi.stubGlobal('fetch', vi.fn(async (u) => {
      fetched.push(u);
      return u === '/module-chunks.json' ? { ok: true, json: async () => LIST } : { ok: true };
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  const settle = () => new Promise((r) => setTimeout(r, 0));
  const now = (f) => f();

  it('fetches the uncached files of modules that are on, once each', async () => {
    const { warmModules } = await import('./warm');
    warmModules((id) => id !== 'graph', now);
    for (let i = 0; i < 10; i++) await settle();
    expect(fetched).toEqual(['/module-chunks.json', '/assets/katex-a.js', '/assets/shared-c.js']);
  });

  it('waits for the service worker on a first visit, and stops when asked', async () => {
    sw.controller = null;
    const { warmModules } = await import('./warm');
    const stop = warmModules(() => true, now);
    await settle();
    expect(fetched).toEqual([]);
    expect(sw.addEventListener).toHaveBeenCalledWith('controllerchange', expect.any(Function), { once: true });
    stop();
    expect(sw.removeEventListener).toHaveBeenCalled();
  });

  it('does nothing offline', async () => {
    navigator.onLine = false;
    const { warmModules } = await import('./warm');
    warmModules(() => true, now);
    for (let i = 0; i < 5; i++) await settle();
    expect(fetched).toEqual([]);
  });
});
