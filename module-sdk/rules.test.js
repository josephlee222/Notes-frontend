import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { check, manifestProblems, missingLanguages, pageProblems } from './rules.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const read = (path) => readFileSync(here(path));
const manifest = (more) => ({ id: 'board', name: 'Board', version: '1.0.0', hostApi: 2, slots: [{ type: 'page' }], ...more });
const pack = (m = manifest(), more = {}) => new Map(Object.entries({ 'module.json': JSON.stringify(m), 'index.html': '<p>Hi</p>', ...more }).map(([path, text]) => [path, Buffer.from(text)]));
const wrong = (more, files = ['index.html']) => manifestProblems(manifest(more), files);

describe('module.json', () => {
  it('accepts what the server accepts', () => {
    expect(wrong({})).toEqual([]);
    expect(
      wrong(
        {
          version: '2.0.0-beta.1',
          entry: 'pages/main.html',
          icon: 'icon.svg',
          summary: 'x'.repeat(200),
          permissions: ['ui', 'notes.read', 'webhooks'],
          optionalPermissions: ['notes.write', 'labels.read', 'storage', 'uploads', 'events', 'packages', 'gallery'],
          slots: [{ type: 'page' }, { type: 'panel', title: 'A' }, { type: 'panel', title: 'B' }, { type: 'codeblock', language: 'board', template: '- a' }],
          network: ['https://api.example.com:8443'],
          webhook: { url: 'https://hooks.example.com:443/x?y=1', include: 'note' },
        },
        ['pages/main.html', 'icon.svg'],
      ),
    ).toEqual([]);
  });

  it.each([
    ['id', { id: 'Board' }],
    ['id', { id: 'board\n' }],
    ['taken', { id: 'tasks' }],
    ['version', { version: '1.0' }],
    ['version', { version: 1 }],
    ['hostApi', { hostApi: '2' }],
    ['hostApi', { hostApi: 3 }],
    ['name', { name: ' ' }],
    ['summary', { summary: 'x'.repeat(201) }],
    ['there is no "main.html"', { entry: 'main.html' }],
    ['icon', { icon: 'icon.svg' }],
    ['permissions', { permissions: ['notes.delete'] }],
    ['"optionalPermissions" may hold', { optionalPermissions: 'notes.read' }],
    ['"optionalPermissions" may hold', { optionalPermissions: ['webhooks'] }],
    ['"notes.read" is in "permissions" and in "optionalPermissions"', { permissions: ['notes.read'], optionalPermissions: ['notes.read', 'labels.read'] }],
    ['slots', { slots: undefined }],
    ['"type"', { slots: [{ type: 'sidebar' }] }],
    ['title', { slots: [{ type: 'panel' }] }],
    ['listed twice', { slots: [{ type: 'page' }, { type: 'page', title: 'Other' }] }],
    ['language', { slots: [{ type: 'codeblock', language: 'mermaid' }] }],
    ['template', { slots: [{ type: 'codeblock', language: 'board', template: '```' }] }],
    ['https origin', { network: ['https://a.example/path'] }],
    ['https origin', { network: ['https://a.example:99999'] }],
    ['go together', { permissions: ['webhooks'] }],
    ['https address', { permissions: ['webhooks'], webhook: { url: 'http://a.example/' } }],
    ['https address', { permissions: ['webhooks'], webhook: { url: 'https://a.example:99999/' } }],
    ['notes.read', { permissions: ['webhooks'], webhook: { url: 'https://a.example/', include: 'note' } }],
    ['"name_localized" must hold a text for each language', { name_localized: ['ボード'] }],
    ['"name_localized" must hold a text for each language', { name_localized: { Japanese: 'ボード' } }],
    ['"ja" in "name_localized" must be text of 1 to 60', { name_localized: { ja: ' ' } }],
    ['"zh-Hant" in "summary_localized" must be text of 1 to 200', { summary: 'x', summary_localized: { 'zh-Hant': 'x'.repeat(201) } }],
    ['"summary_localized" needs a "summary" too', { summary_localized: { ja: 'x' } }],
    ['the page slot\'s "title_localized" needs a "title" too', { slots: [{ type: 'page', title_localized: { ja: 'x' } }] }],
    ['"ja" in the panel slot\'s "title_localized" must be text', { slots: [{ type: 'panel', title: 'A', title_localized: { ja: 1 } }] }],
    ['"ja" in the codeblock slot\'s "template_localized" must be text', { slots: [{ type: 'codeblock', language: 'board', template: '- a', template_localized: { ja: '```' } }] }],
    ['over 100 KB', { slots: Array.from({ length: 20 }, (_, i) => ({ type: 'codeblock', language: `b${i}`, template: 'x', template_localized: { ja: 'x'.repeat(2000), de: 'x'.repeat(2000), fr: 'x'.repeat(2000) } })) }],
  ])('says what is wrong: %s', (says, more) => {
    const problems = wrong(more);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(says);
  });

  it('takes texts in other languages, and says which ones are missing somewhere', () => {
    const ja = { ja: 'ボード' };
    const own = { name_localized: ja, slots: [{ type: 'page' }, { type: 'panel', title: 'Board' }, { type: 'codeblock', language: 'board', template: '- a', template_localized: { 'pt-BR': '- b' } }] };
    expect(wrong(own)).toEqual([]);
    expect(missingLanguages(manifest(own))).toEqual([
      `module.json: "name" isn't in pt-BR`,
      `module.json: "title" of the panel slot isn't in pt-BR`,
      `module.json: "template" of the codeblock slot "board" isn't in ja`,
    ]);
    expect(missingLanguages(manifest())).toEqual([]);
    // One tag can do for another, as it does in the app.
    const two = (name, summary) => missingLanguages(manifest({ name_localized: name, summary: 'A', summary_localized: summary, slots: [{ type: 'page' }] }));
    expect(two({ zh: 'A' }, { 'zh-Hans': 'A', 'zh-TW': 'A' })).toEqual([]);
    expect(two({ 'zh-Hant': 'A' }, { 'zh-TW': 'A' })).toEqual([]);
    expect(two({ 'zh-Hans': 'A' }, { 'zh-TW': 'A' })).toHaveLength(2);
    expect(check(pack(manifest(own))).hints).toHaveLength(3);
  });

  it('lists every mistake at once', () => {
    expect(wrong({ id: 'x', version: '1', slots: [] })).toHaveLength(3);
  });
});

describe('files', () => {
  const errors = (more) => check(pack(manifest(), more)).errors;
  it('names the ones that can not be in a package', () => {
    expect(errors({ 'app.ts': '1' })[0]).toMatch(/^app\.ts: \.ts files can't/);
    expect(errors({ LICENSE: 'MIT' })[0]).toMatch(/^LICENSE: files without an ending can't/);
    expect(errors({ 'a.js': '', 'A.js': '' })[0]).toMatch(/only in capitals/);
    expect(errors(Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`${i}.js`, ''])))[0]).toMatch(/502 files/);
    expect(errors({ 'big.wasm': 'x'.repeat(26 * 1024 * 1024) })[0]).toMatch(/26\.0 MB/);
  });
  it('warns of names that the server looks for in other letters', () => {
    expect(check(pack(manifest(), { 'my app.js': '', 'bilder/größe.png': 'x' })).warnings).toEqual([expect.stringMatching(/^bilder\/größe\.png: the app can't find/)]);
  });
  it('says when module.json is missing or broken', () => {
    expect(check(new Map()).errors[0]).toMatch(/no module\.json/);
    expect(check(new Map([['module.json', Buffer.from('{ "id": }')]])).errors[0]).toMatch(/isn't valid JSON/);
    expect(check(pack({ ...manifest(), name: 'Half \ud83d' })).errors).toEqual(['module.json has half a character in one of its texts']);
    for (const name of ['\ud83d\ude00', '\\ud83d', '\\\\ud83d']) expect(check(pack({ ...manifest(), name })).errors, name).toEqual([]);
  });
});

describe('pages', () => {
  const page = (html, files = ['index.html', 'app.js', 'css/a.css', 'my app.js']) => pageProblems('index.html', html, files);
  it('finds what a browser blocks without a word', () => {
    expect(page('<body>\n<script>go()</script>')).toEqual([expect.stringMatching(/line 2: a script written in the page never runs/)]);
    expect(page('<script type="module">go()</script>')).toHaveLength(1);
    expect(page('<button type=button onclick="go()">Go</button>')[0]).toMatch(/onclick= never runs/);
    expect(page('<script src="https://cdn.example/x.js"></script>')[0]).toMatch(/another website/);
    expect(page('<link rel="stylesheet" href="//fonts.example/x.css">')[0]).toMatch(/another website/);
    expect(page('<script type="module" src="/assets/app.js"></script>')[0]).toMatch(/Write \.\/assets\/app\.js/);
    expect(page('<script src="./other.js"></script>')[0]).toMatch(/isn't in the package/);
  });
  it('leaves the rest alone', () => {
    const fine = [
      '<script type="module" src="./app.js?v=2"></script>',
      "<script src='my%20app.js'></script>",
      '<link rel=stylesheet href=css/a.css>',
      '<link rel="icon" href="data:,">',
      '<script type="application/json">{"onclick": "<b onclick=1>"}</script>',
      '<!-- <script>old()</script>\n<b onclick="x"> -->',
      '<style>a > b { color: red }</style>',
      '<p title="onclick= is > nothing">one onclick= two</p>',
      '<a href="https://example.com">site</a>',
    ];
    expect(page(fine.join('\n'))).toEqual([]);
    expect(pageProblems('pages/a.html', '<script src="../app.js"></script>', ['app.js'])).toEqual([]);
  });
});

// (That the examples have nothing to put right is in build.test.js.)
describe('the guide', () => {
  it('has the first example as it is', () => {
    const guide = read('README.md').toString();
    for (const [name, body] of readdirSync(here('examples/hello')).map((n) => [n, read(`examples/hello/${n}`)])) expect(guide.includes(`\n${body}\`\`\``), `${name} in README.md`).toBe(true);
  });
});
