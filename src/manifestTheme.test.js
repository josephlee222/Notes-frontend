import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { nameManifest } from './manifestTheme';
import { colorsOf } from './palette';

const page = (href) => {
  const link = href && { getAttribute: () => href, setAttribute: vi.fn((_, to) => (href = to)) };
  return { link, querySelector: () => link || null };
};
const read = (name) => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const paper = (look) => colorsOf({ accent: 'amber', ...look }).background;

describe('the manifest the page names', () => {
  it('is the one for its theme', () => {
    const p = page('/manifest.webmanifest');
    nameManifest(false, paper({ mode: 'light' }), p);
    expect(p.link.setAttribute).not.toHaveBeenCalled(); // (a change makes the browser read it again)
    nameManifest(true, paper({ mode: 'dark' }), p);
    expect(p.link.getAttribute()).toBe('/manifest-dark.webmanifest');
    nameManifest(true, '', p); // (nothing stored: index.html has put no colour there)
    expect(p.link.setAttribute).toHaveBeenCalledTimes(1);
    nameManifest(false, '', p);
    expect(p.link.getAttribute()).toBe('/manifest.webmanifest');
  });
  it('is one of its own for another colour', () => {
    const p = page('/manifest.webmanifest');
    nameManifest(true, paper({ mode: 'dark', black: true }), p);
    expect(p.link.getAttribute()).toBe('/manifest-000000.webmanifest');
    nameManifest(false, '#eff4fc', p);
    expect(p.link.getAttribute()).toBe('/manifest-eff4fc.webmanifest');
  });
  it('may be missing', () => {
    expect(() => nameManifest(true, '', page())).not.toThrow();
  });
});

describe('nginx.conf', () => {
  const rules = [...read('nginx.conf').matchAll(/location ~ "?(\S*manifest[^"\s]*)"? \{[^}]*application\/manifest\+json/g)].map((m) => new RegExp(m[1]));
  const serves = (name) => rules.findIndex((rule) => rule.test(name));

  it('serves every manifest as one', () => {
    expect(rules).toHaveLength(2);
    for (const name of ['/manifest.webmanifest', '/manifest-dark.webmanifest']) expect(serves(name)).toBe(0);
    for (const accent of ['blue', 'green', '#FF00AA']) {
      const p = page('/manifest.webmanifest');
      nameManifest(false, paper({ mode: 'light', accent, tinted: true }), p);
      expect(serves(p.link.getAttribute())).toBe(1);
    }
    for (const name of ['/manifest-fff.webmanifest', '/manifest-red.webmanifest', '/x/manifest-ffffff.webmanifest']) expect(serves(name)).toBe(-1);
  });
  it('and the one for performance tests replace the colour that the manifest has', () => {
    const colour = paper({ mode: 'light' });
    expect(read('nginx.conf')).toContain(`sub_filter '"${colour}"' '"#$paper"';`);
    expect(read('scripts/perf/serve.mjs')).toContain(`'"${colour}"'`);
  });
});
