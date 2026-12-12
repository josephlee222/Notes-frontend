// Shared setup for the performance and smoke scripts. They drive a built app against a local backend
// seeded by seed.mjs; see README.md. Settings come from the environment:
//   PERF_APP  the app (default http://localhost:4173)     PERF_API  the API (default http://localhost:5000/api)
//   PERF_USER / PERF_PASSWORD   the seeded account (defaults match seed.mjs)
import { chromium, firefox, webkit } from 'playwright';

export const BASE = process.env.PERF_APP || 'http://localhost:4173';
export const API = process.env.PERF_API || 'http://localhost:5000/api';
export const USERS = { ana: process.env.PERF_USER || 'perf-ana', ben: process.env.PERF_USER2 || 'perf-ben' };
export const PASSWORD = process.env.PERF_PASSWORD || 'perf-pass-123';
// Fixed ids from seed.mjs: a long note, and a note Ana shares with Ben (live editing).
export const LONG_NOTE = '00000000-0000-4000-8000-0000000000a1';
export const SHARED_NOTE = '00000000-0000-4000-8000-0000000000a2';

export const engines = { chromium, firefox, webkit };
// Rich text is the default editor; scripts that measure the Markdown editor choose it first (unless the
// script has since chosen another for a step).
export const MARKDOWN_EDITOR = () => localStorage.getItem('notes.pref.editor') || localStorage.setItem('notes.pref.editor', '"markdown"');
export const profiles = {
  phone: { viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
// Headless WebKit hangs after sign-in when service workers run; that's a test limit, not an app bug.
export const contextOptions = (engine, profile = 'desktop') => ({ ...profiles[profile], serviceWorkers: engine === 'webkit' ? 'block' : 'allow' });
// Chromium phone runs emulate a mid-range phone: 4x slower CPU and slow 4G.
export async function throttle(cdp, on) {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: on ? 4 : 1 });
  await cdp.send('Network.emulateNetworkConditions', on ? { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 } : { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
}

// Collects paint, LCP, long tasks, layout shift, first card and key-to-frame latency in every page.
export const INIT = () => {
  window.__perf = { lt: [], lcp: 0, keys: [], cls: 0 };
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => __perf.lt.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true }); } catch {}
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => (__perf.lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true }); } catch {}
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) __perf.cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch {}
  const card = () => { if (document.querySelector('.MuiCard-root')) __perf.firstCard ??= performance.now(); else requestAnimationFrame(card); };
  requestAnimationFrame(card);
  addEventListener('keydown', () => { const t0 = performance.now(); requestAnimationFrame(() => setTimeout(() => __perf.keys.push(performance.now() - t0), 0)); }, true);
  // Frame sampler: gaps between animation frames while running.
  __perf.startFrames = () => { __perf.fr = []; __perf.sampling = true; let last = performance.now(); const f = () => { if (!__perf.sampling) return; const n = performance.now(); __perf.fr.push(n - last); last = n; requestAnimationFrame(f); }; requestAnimationFrame(f); };
  __perf.stopFrames = () => { __perf.sampling = false; const g = __perf.fr.slice(1); return { max: Math.max(0, ...g), janky: g.filter((x) => x > 50).length, frames: g.length }; };
};

export async function login(page, user = USERS.ana) {
  await page.goto(BASE + '/');
  await page.locator('input[autocomplete=username]').fill(user);
  await page.locator('input[type=password]').first().fill(PASSWORD);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  // Waits for a boolean, not an element: a handle to an element would keep that DOM alive in memory checks.
  await page.waitForFunction(() => !!document.querySelector('.MuiCard-root'), null, { timeout: 60000 });
  await page.waitForTimeout(2500);
}

export async function apiLogin(user = USERS.ana, password = PASSWORD) {
  const r = await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: user, password }) });
  if (!r.ok) throw new Error(`Sign-in as ${user} failed (${r.status})`);
  const j = await r.json();
  const token = j.access_token || j.token;
  return (method, path, body) =>
    fetch(API + path, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }).then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(`${method} ${path}: ${res.status}`), { status: res.status, data });
      return data;
    });
}

export const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null; };
export const r = (x) => (x == null ? null : Math.round(x));
export const median = (runs) => Object.fromEntries(Object.keys(runs[0]).map((k) => [k, pct(runs.map((x) => x[k]).filter((x) => x != null), 0.5)]));
// Card click target (the first button on a card can be a checklist tick).
export const CARD_OPEN = '.MuiCardActionArea-root';
