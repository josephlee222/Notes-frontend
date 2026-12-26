import { expect, test, vi } from 'vitest';

vi.mock('../config', () => ({ API_BASE: 'https://api.test' }));
const { attachmentMarkdown, attachmentsIn } = await import('./attachments');
const { MarkdownBridge } = await import('../editor/markdown/bridge');
const { inlinePlain } = await import('../markdown/plain');

const url = 'https://api.test/uploads/11111111-2222-3333-4444-555555555555.pdf';
const cards = (md) => {
  const found = [];
  new MarkdownBridge().load(md).descendants((n) => {
    if (n.isInline) found.push(n.type.name === 'attachment' ? n.attrs.name : n.type.name);
  });
  return found;
};

test.each([
  ['plan.pdf', 'plan.pdf'],
  ['my_file_v2.pdf', 'my_file_v2.pdf'],
  ['_DSC1234.NEF', '_DSC1234.NEF'],
  ['見積書（最終）🎉.pdf', '見積書（最終）🎉.pdf'],
  ['$5 (a|b) "x".pdf', '$5 (a|b) "x".pdf'],
  ['__init__.py', '\\_\\_init\\__.py'],
  ['a__.py', 'a\\__.py'],
  ['*draft* v2.pdf', '\\*draft* v2.pdf'],
  ['a`b`c.pdf', 'a\\`b`c.pdf'],
  ['~~old~~.pdf', '\\~\\~old\\~~.pdf'],
  ['$x$.pdf', '\\$x$.pdf'],
  ['<b>.pdf', '\\<b>.pdf'],
  ['R&amp;D.pdf', 'R\\&amp;D.pdf'],
  ['end\\', 'end\\\\'],
])('a file called %s is a card with that name, in both editors', (name, written) => {
  const md = attachmentMarkdown({ url, size: 2048, original_name: name });
  expect(md).toBe(`[📎 ${written}](${url} "attachment 2 KB")`);
  expect(cards(md)).toEqual([name]);
  expect(attachmentsIn(`before ${md} after`)).toMatchObject([{ name, href: url, size: '2 KB', index: 7, length: md.length }]);
  expect(inlinePlain(md)).toBe(`📎 ${name}`); // (on the note's card in the list)
});

test('brackets and line ends would end the link: they become spaces', () => {
  expect(cards(attachmentMarkdown({ url, size: 1, original_name: 'a [1]\n b.pdf' }))).toEqual(['a 1 b.pdf']);
});
