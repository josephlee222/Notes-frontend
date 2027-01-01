import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { needsBuild, pageOf, pagesOf } from './build.mjs';
import { filesOf } from './files.mjs';
import { check } from './rules.mjs';

const text = (body) => new TextDecoder().decode(body);
const asFiles = (all) => new Map(Object.entries(all).map(([path, body]) => [path, new TextEncoder().encode(body)]));
let folder;
beforeAll(() => (folder = mkdtempSync(join(tmpdir(), 'notes-module-'))));
afterAll(() => rmSync(folder, { recursive: true, force: true }));
/** A module's folder with these files in it. */
function moduleOf(name, all) {
  const root = join(folder, name);
  for (const [path, body] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), body);
  }
  return root;
}
const manifest = (more) => JSON.stringify({ id: 'tee', name: 'Tee & co', version: '1.0.0', hostApi: 2, slots: [{ type: 'page' }], ...more });

describe('what has to be built', () => {
  it('is what has JSX, or imports by name', () => {
    for (const code of ["import { el } from 'notes-kit';", 'import React, { useState } from "react"', "import 'notes-kit/kit.css'", "export * from '@mui/material'", "const x = await import('react')", "import {\n  a,\n  b,\n} from 'notes-kit';", 'import{a as b}from"react";', "import { a /* the first */ } from 'react'", "import a, * as b from 'react'"])
      expect(needsBuild(asFiles({ 'a.js': code })), code).toBe(true);
    expect(needsBuild(asFiles({ 'a.jsx': '' }))).toBe(true);
  });
  it('is nothing else', () => {
    const plain = "// import x from 'react'\n/** @type {import('react').Ref} */ import { connect } from './notes-sdk.js';\nimport x from '../b.js'; import('./c.js'); t('import it from'); import y from 'https://x.y/z.js'; t(`import 'react'`); t.import('react'); /[/`]/.test('`');";
    expect(needsBuild(asFiles({ 'a.js': plain, 'index.html': '<script type="module" src="./a.js">', 'x.css': "@import 'y.css'" }))).toBe(false);
  });
});

describe('the pages', () => {
  it('are those of module.json, each once', () => {
    expect(pagesOf({ name: 'A', slots: [{ type: 'page' }, { type: 'panel', title: 'P', entry: 'panel.html' }, { type: 'note_action', entry: 'panel.html' }] })).toEqual([{ path: 'index.html', title: 'A' }, { path: 'panel.html', title: 'P' }]);
    expect(pagesOf({ name: 'A', entry: 'a.html' })).toEqual([{ path: 'a.html', title: 'A' }]);
  });
  it('need no file of their own beside a script', () => {
    const root = moduleOf('pages', { 'index.jsx': '', 'own.html': 'mine', 'own.js': '' });
    expect(pageOf(root, { path: 'index.html', title: 'A <b>' })).toMatch(/<title>A &lt;b&gt;<\/title>\s+<script type="module" src="\.\/index\.jsx">[\s\S]*<div id="root">/);
    expect([pageOf(root, { path: 'own.html' }), pageOf(root, { path: 'none.html' })]).toEqual(['mine', null]);
  });
});

describe('packing', () => {
  it('a plain module leaves it as it is', async () => {
    const root = moduleOf('plain', { 'module.json': manifest(), 'index.html': '<script type="module" src="./a.js"></script>', 'a.js': "import { connect } from './notes-sdk.js'; connect();", 'README.md': 'x', 'a.test.js': '', '.hidden': '' });
    const { files, leftOut } = await filesOf(root);
    expect([...files.keys()].sort()).toEqual(['a.js', 'index.html', 'module.json', 'notes-sdk.js']);
    expect(leftOut).toEqual(['.hidden', 'README.md']);
    expect(text(files.get('a.js'))).toBe("import { connect } from './notes-sdk.js'; connect();");
    expect(check(files)).toEqual({ errors: [], warnings: [], hints: [] });
  });

  it('one with JSX joins it into a few files, with one SDK in them', async () => {
    const root = moduleOf('jsx', {
      'module.json': manifest({ icon: 'icon.svg', slots: [{ type: 'page' }, { type: 'panel', title: 'P', entry: 'panel.html' }] }),
      'icon.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
      'index.jsx': "import { start } from 'notes-kit/react';\nimport { Button } from '@mui/material';\nimport { notes } from './notes-sdk.js';\nimport './a.css';\nimport './b.css';\nimport '@fontsource/roboto/latin-400.css';\nstart(() => <Button onClick={() => notes.list()}>hi</Button>);",
      'panel.js': "import { el, icon } from 'notes-kit';\nimport ADD from 'notes-kit/icons/Add';\nimport { connect } from 'notes-sdk';\nconnect().then(() => document.body.append(el('p', null, icon(ADD))));",
      'a.css': '.mine { color: red }',
      'public/words/a.txt': 'as it is',
      'b.css': "@font-face { font-family: Own; src: url('fonts/own.woff2') } .mine { font-family: Own }",
      'fonts/own.woff2': 'x'.repeat(3000),
      'fonts/OFL.txt': 'Own may be used by all',
    });
    const { files, pages } = await filesOf(root);
    const names = [...files.keys()];
    expect(names).toEqual(expect.arrayContaining(['index.html', 'panel.html', 'icon.svg', 'module.json', 'licenses.txt', 'words/a.txt']));
    expect(names.length).toBeLessThan(14);
    expect(check(files)).toEqual({ errors: [], warnings: [], hints: [] });
    // (Its addresses have to be its own: the package has no fixed place.)
    for (const page of ['index.html', 'panel.html']) expect(text(files.get(page))).not.toMatch(/(?:src|href)="\//);
    const all = names.filter((n) => n.endsWith('.js')).map((n) => text(files.get(n))).join('\n');
    expect(all.split('host.hello').length).toBe(2); // one SDK, whichever way it was imported
    const licences = text(files.get('licenses.txt'));
    expect(licences).toContain('react');
    expect(licences).toMatch(/## fonts\/own\.woff2\n\nOwn may be used by all/);
    expect(licences).toMatch(/## @fontsource\/roboto\/files\/roboto-latin-400-normal\.woff2\n\n[\s\S]*(?:OPEN FONT|Apache)/);
    // (What the two pages share has no name of one of its parts, and each page's share is told.)
    expect(names.filter((n) => n.startsWith('js/')).sort()).toEqual(['js/index.js', 'js/panel.js', expect.stringMatching(/^js\/shared\d?\.js$/)]);
    expect(pages.map((p) => [p.path, p.files])).toEqual([['index.html', expect.any(Number)], ['panel.html', expect.any(Number)]]);
    expect(pages[0].size).toBeGreaterThan(pages[1].size);
    expect(pages[1].size).toBeGreaterThan(5000);
    const styles = names.filter((n) => n.endsWith('.css')).map((n) => text(files.get(n))).join('\n');
    expect(styles).toMatch(/\.mine/);
    expect(styles).toMatch(/@layer notes-kit/);
    expect([names.filter((n) => /woff/.test(n)), styles.match(/url\([^)]*woff2?\)/g)]).toEqual([expect.arrayContaining(['assets/@fontsource/roboto/files/roboto-latin-400-normal.woff2', 'assets/fonts/own.woff2']), expect.arrayContaining(['url(./@fontsource/roboto/files/roboto-latin-400-normal.woff2)', 'url(./fonts/own.woff2)'])]);
  });

  it('leaves small data and workers files of their own: the app lets no page fetch a data: address', async () => {
    const root = moduleOf('small', {
      'module.json': manifest(),
      'index.jsx': "import dot from './dot.png';\ndocument.body.append(dot, new URL('./data.json', import.meta.url), new Worker(new URL('./count.js', import.meta.url), { type: 'module' }));",
      'dot.png': 'small',
      'data.json': '[1]',
      'count.js': 'postMessage(1);',
    });
    const { files } = await filesOf(root);
    expect([...files.keys()].filter((n) => /data|count|dot/.test(n)).sort()).toEqual([expect.stringMatching(/^assets\/count.*\.js$/), 'assets/data.json']);
    expect(text(files.get('js/index.js'))).toMatch(/data:image\/png/);
  });

  it('gives two pictures with one name a place each, and drops the fonts of old browsers', async () => {
    const root = moduleOf('twice', {
      'module.json': manifest(),
      'index.jsx': "import a from './a/p.png';\nimport b from './b/p.png';\nimport './a.css';\ndocument.body.append(a, b);",
      'a/p.png': 'a'.repeat(3000),
      'b/p.png': 'b'.repeat(3000),
      'a.css': "@font-face { font-family: Own; src: url('own.woff2') format('woff2'), url('own.woff') format('woff'), url('own.ttf') format('truetype') } p { font-family: Own }",
      'own.woff2': '2'.repeat(3000),
      'own.woff': '1'.repeat(3000),
      'own.ttf': '0'.repeat(3000),
    });
    const { files } = await filesOf(root);
    expect([...files.keys()].filter((n) => /^assets/.test(n)).sort()).toEqual(['assets/a/p.png', 'assets/b/p.png', 'assets/index.css', 'assets/own.woff2']);
    expect(text(files.get('assets/index.css'))).not.toMatch(/own\.(?:woff|ttf)\)/);
  });

  it("takes this repository's React, also for a library that brought its own", async () => {
    const root = moduleOf('library', {
      'module.json': manifest(),
      'index.jsx': "import { version } from 'react';\nimport { theirs } from 'some-library';\ndocument.body.append(version, theirs);",
      'node_modules/some-library/package.json': '{ "name": "some-library", "version": "1.0.0", "type": "module", "main": "index.js" }',
      'node_modules/some-library/index.js': "export { version as theirs } from 'react';",
      'node_modules/react/package.json': '{ "name": "react", "version": "0.0.1", "type": "module", "main": "index.js" }',
      'node_modules/react/index.js': "export const version = 'another React';",
    });
    expect(text((await filesOf(root)).files.get('js/index.js'))).not.toContain('another React');
  });

  it('takes along what is in public, but not in the place of what it built', async () => {
    const root = moduleOf('public', { 'module.json': manifest(), 'index.jsx': 'document.body.append(<b />);', 'public/a.txt': 'a', 'public/.hidden': 'x', 'public/about.md': 'x' });
    const { files, leftOut } = await filesOf(root);
    expect([text(files.get('a.txt')), leftOut]).toEqual(['a', ['public/.hidden', 'public/about.md']]);
    writeFileSync(join(root, 'public/index.html'), 'mine');
    await expect(filesOf(root)).rejects.toThrow('public/index.html would take the place of index.html in the package: give it another name');
  });

  it('says what is wrong, without the insides of the tools', async () => {
    const wrong = moduleOf('wrong', { 'module.json': manifest(), 'index.jsx': "import Add from '@mui/icons-material/Addd';\nexport default () => <Add />;" });
    await expect(filesOf(wrong)).rejects.toThrow(/index\.jsx imports "@mui\/icons-material\/Addd", which isn't there\. Like it are .*Add\b/);
    const broken = moduleOf('broken', { 'module.json': manifest(), 'index.jsx': 'export default () => <b>;' });
    const error = await filesOf(broken).catch((e) => e);
    expect(error.message).toContain('index.jsx');
    expect(error.message).not.toMatch(/^\s+at /m);
    const named = moduleOf('named', { 'module.json': manifest(), 'index.js': "import 'react';\nexport default () => <b />;" });
    await expect(filesOf(named)).rejects.toThrow('A file with JSX in it needs a name that ends in .jsx');
    // (Only what is wrong with module.json, and not also that a package can't have .jsx files in it.)
    for (const bad of ['{ "id": ', 'null', manifest({ entry: 1 })]) {
      const { errors } = check((await filesOf(moduleOf('bad', { 'module.json': bad, 'index.jsx': '' }))).files);
      expect([errors.length > 0, errors.join()]).toEqual([true, expect.not.stringContaining('.jsx')]);
    }
  });

  it('works for every example', async () => {
    const examples = readdirSync(join(import.meta.dirname, 'examples'), { withFileTypes: true }).filter((d) => d.isDirectory());
    expect(examples.length).toBeGreaterThan(5);
    for (const { name } of examples) {
      const { files } = await filesOf(join(import.meta.dirname, 'examples', name));
      expect({ name, ...check(files) }).toEqual({ name, errors: [], warnings: [], hints: [] });
    }
  });
});
