import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { check, manifestProblems, pageProblems } from './rules.mjs';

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
  ])('says what is wrong: %s', (says, more) => {
    const problems = wrong(more);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(says);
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
  it('says when module.json is missing or broken', () => {
    expect(check(new Map()).errors[0]).toMatch(/no module\.json/);
    expect(check(new Map([['module.json', Buffer.from('{ "id": }')]])).errors[0]).toMatch(/isn't valid JSON/);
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
    expect(page('<script src="./other.js"></script>')[0]).toMatch(/isn't in the folder/);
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

describe('the examples', () => {
  const folder = (dir) => new Map(readdirSync(here(dir)).filter((n) => !/\.test\.js$/.test(n)).map((n) => [n, read(`${dir}/${n}`)]));
  it.each(['hello', 'kanban', 'flashcards', 'tables'])('%s has nothing to put right', (name) => {
    const files = folder(`examples/${name}`).set('notes-sdk.js', read('notes-sdk.js'));
    expect(check(files)).toEqual({ errors: [], warnings: [] });
  });
  it('are in the guide as they are', () => {
    const guide = read('README.md').toString();
    for (const [name, body] of folder('examples/hello')) expect(guide.includes(`\n${body}\`\`\``), `${name} in README.md`).toBe(true);
  });
});
