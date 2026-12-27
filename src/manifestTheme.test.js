import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { nameManifest } from './manifestTheme';

const page = (href) => {
  const link = href && { getAttribute: () => href, setAttribute: vi.fn((_, to) => (href = to)) };
  return { link, querySelector: () => link || null };
};

describe('the manifest the page names', () => {
  it('is the one for its theme', () => {
    const p = page('/manifest.webmanifest');
    nameManifest(false, p);
    expect(p.link.setAttribute).not.toHaveBeenCalled(); // (a change makes the browser read it again)
    nameManifest(true, p);
    expect(p.link.getAttribute()).toBe('/manifest-dark.webmanifest');
    nameManifest(true, p);
    expect(p.link.setAttribute).toHaveBeenCalledTimes(1);
    nameManifest(false, p);
    expect(p.link.getAttribute()).toBe('/manifest.webmanifest');
  });
  it('may be missing', () => {
    expect(() => nameManifest(true, page())).not.toThrow();
  });
  it('is served as a manifest, both of them', () => {
    const rule = fs.readFileSync(new URL('../nginx.conf', import.meta.url), 'utf8').match(/location ~ (\S*manifest\S*) \{[^\n]*application\/manifest\+json/)[1];
    for (const name of ['/manifest.webmanifest', '/manifest-dark.webmanifest']) expect(name).toMatch(new RegExp(rule));
  });
});
