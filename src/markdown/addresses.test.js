import { describe, expect, test } from 'vitest';
import { mdast } from '../editor/markdown/parse';
import { addressesIn, canOpen } from './addresses';

const found = (text, bare) => addressesIn(text, bare).map((a) => text.slice(a.start, a.end));
// The addresses of the links in a note, and its text.
const links = (md) => {
  const out = [];
  const walk = (n) => (n.type === 'link' && out.push(n.url), n.children?.forEach(walk));
  walk(mdast(md));
  return out;
};
const text = (n) => n.value ?? n.children?.map(text).join('') ?? '';

describe('an address ends where Japanese or Chinese text begins', () => {
  test.each([
    ['詳しくはhttps://example.com/a。次の文です。', ['https://example.com/a']],
    ['サイト（https://example.com/a）を見る', ['https://example.com/a']],
    ['https://example.com/aを見る', ['https://example.com/a']],
    ['请看https://example.com/f请看', ['https://example.com/f']],
    ['https://example.com/a、https://example.com/b。', ['https://example.com/a', 'https://example.com/b']],
    ['https://example.com/を見る', ['https://example.com/']],
    ['www.example.comへ', ['www.example.com']],
    // One after a / belongs to it.
    ['https://ja.wikipedia.org/wiki/東京', ['https://ja.wikipedia.org/wiki/東京']],
    ['https://ja.wikipedia.org/wiki/東京を見る', ['https://ja.wikipedia.org/wiki/東京を見る']],
    ['https://ja.wikipedia.org/wiki/リンゴ とみかん', ['https://ja.wikipedia.org/wiki/リンゴ']],
    // As before in other text.
    ['see https://example.com/a_(b), or not', ['https://example.com/a_(b)']],
    ['(https://example.com/a?b=c&d=1).', ['https://example.com/a?b=c&d=1']],
    ['write to me@example.com.', ['me@example.com']],
  ])('%s', (md, want) => {
    expect(found(md)).toEqual(want);
    expect(links(md)).toEqual(want.map((a) => (/^www/.test(a) ? `http://${a}` : a.includes('@') ? `mailto:${a}` : a)));
    expect(text(mdast(md))).toBe(md);
  });
  test('also in < >, as whole sentences were saved until now', () => {
    const md = '詳しくは<https://example.com/a。次の文です。https://example.com/b>。';
    expect(links(md)).toEqual(['https://example.com/a', 'https://example.com/b']);
    expect(text(mdast(md))).toBe('詳しくはhttps://example.com/a。次の文です。https://example.com/b。');
  });
  test('and the text after it is read as Markdown', () => {
    const [p] = mdast('https://example.com/a。**重要** [資料](https://example.com/b)').children;
    expect(p.children.map((n) => n.type)).toEqual(['link', 'text', 'strong', 'text', 'link']);
  });
  test('but not in the address of a link with a name', () => {
    expect(links('[資料](https://example.com/a。b)')).toEqual(['https://example.com/a。b']);
    expect(links('[https://example.com/a。b](https://example.com/a。b)')).toEqual(['https://example.com/a。b']);
  });
});

describe('names without http:// are only addresses with an ending from the list, and only while typing', () => {
  test.each(['README.md', 'main.rs', 'run.sh', 'app.py', 'test.pl', 'photos.zip', 'clip.mov', 'what.is', 'logo.ai', 'index.html', 'v1.2.3', 'e.g.', 'example.com.py', 'a.b.c', 'user.id', '3.14'])('%s', (name) => {
    expect(found(`see ${name} please`, true)).toEqual([]);
  });
  test.each(['example.com', 'example.com/a?b=1', 'notes.example.co.jp', 'my-site.org', 'example.dev:8080'])('%s', (name) => {
    expect(found(`see ${name}, please`, true)).toEqual([name]);
    expect(found(`サイトは${name}です`, true)).toEqual([name]);
    expect(found(`see ${name}`)).toEqual([]);
    expect(addressesIn(name, true)[0].href).toBe(`https://${name}`);
  });
});

test('done: where the space or sign is that ends it', () => {
  const done = (s) => addressesIn(s, true).map((a) => a.done);
  expect(done('https://a.com')).toEqual([13]);
  expect(done('https://a.com. x')).toEqual([14]);
  expect(done('https://a.com。x')).toEqual([13]);
  expect(done('me@a.com/x')).toEqual([null]);
});

test('hundreds of addresses without a space between them are read once, not once for each', () => {
  mdast('https://example.com');
  const start = performance.now();
  mdast('https://!'.repeat(1400));
  expect(performance.now() - start).toBeLessThan(5000); // (70 ms here; 15 s before)
  // What the first look learned holds only up to the next space.
  expect(links('https://a.com/x https://b.com/y。次')).toEqual(['https://a.com/x', 'https://b.com/y']);
});

test('links are opened to the web, mail, phones and places in the app, and nowhere else', () => {
  const yes = ['https://example.com', 'HTTP://example.com', 'mailto:ana@example.com', 'tel:+81', '/note/1', '#top'];
  const no = ['javascript:alert(1)', ' javascript:x', 'JaVaScript:x', 'java\nscript:x', 'data:text/html,x', 'vbscript:x', 'file:///etc', 'blob:x', '//evil.example', '/\\evil.example', 'example.com', '', null];
  expect(yes.filter(canOpen)).toEqual(yes);
  expect(no.filter(canOpen)).toEqual([]);
});
