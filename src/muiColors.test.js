import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(path.join(dir, f.name)) : f.name.endsWith('.jsx') ? [path.join(dir, f.name)] : []));

describe('text colours', () => {
  // MUI 9 knows textSecondary, primary and error here. It says nothing about "text.secondary" or "error.main", and the
  // text is simply black: grey text was black all over the app once. (In sx, `color: 'text.secondary'` is right.)
  it('are names that a color prop knows', () => {
    const wrong = files(new URL('.', import.meta.url).pathname).flatMap((f) =>
      [...fs.readFileSync(f, 'utf8').matchAll(/\bcolor=(?:"\w+\.\w+"|\{[^{}]*?['"]\w+\.\w+['"][^{}]*\})/g)].map((m) => `${path.basename(f)}: ${m[0]}`),
    );
    expect(wrong).toEqual([]);
  });
});
