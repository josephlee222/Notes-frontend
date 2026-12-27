import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name) => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

describe('the script in index.html that sets the theme of the first frame', () => {
  // Without its hash in the policy browsers don't run it, and people who chose the dark theme get a white flash again.
  it('is the one that nginx.conf lets run', () => {
    const inline = [...read('index.html').matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
    const allowed = read('nginx.conf').match(/script-src ([^;]*);/)[1].match(/'sha256-[^']*'/g);
    expect(inline).toHaveLength(1);
    expect(allowed).toEqual(inline);
  });
});
