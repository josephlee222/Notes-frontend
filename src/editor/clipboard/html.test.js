// What a paste from other programs becomes. The programs themselves aren't here: these pieces are written the way they
// write their clipboard, with made-up words. The same cases were tried by script in Chromium, Firefox and WebKit.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { DOMParser as Reader } from '@tiptap/pm/model';
import { MarkdownBridge } from '../markdown/bridge';
import { FakeDOMParser, clipboard } from './dom.fake';
import { cleanHtml, editorCopy } from './html';
import { takesFiles } from './takesFiles';
import * as from from './fixtures';

beforeAll(() => vi.stubGlobal('DOMParser', FakeDOMParser));
const bridge = new MarkdownBridge();
// As the editor reads it; every block's Markdown, "(empty)" for an empty paragraph.
const md = (html) => {
  const doc = Reader.fromSchema(bridge.schema).parse(new FakeDOMParser().parseFromString(cleanHtml(html)).body);
  doc.check();
  return doc.content.content.map((node) => bridge.serializeBlock(node) || '(empty)').join('\n\n');
};

it('a picture from a shared note is the picture itself, not a link with a small copy', () => {
  const own = 'https://notes.example.com/uploads/1.jpg';
  expect(md(`<p>Lake:</p><p><a href="${own}" target="_blank" class="image-full"><span class="pic"><img src="${own}?w=960" alt="Lake"></span></a></p>`)).toBe(`Lake:\n\n![Lake](${own})`);
  expect(md('<p><a href="https://example.com"><img src="https://example.com/a.png" alt="A"></a></p>')).toBe('[![A](https://example.com/a.png)](https://example.com)');
});

describe('checklists keep their ticks', () => {
  it('from Google Docs, with sub-items, without the crossing out', () => {
    expect(md(from.docsChecklist)).toBe('- [ ] Tent\n  - [ ] Pegs\n- [x] Stove\n- [ ] Rope');
  });
  it('from GitHub', () => {
    expect(md(from.githubTasks)).toBe('- [ ] todo\n- [x] done\n  - [x] part **one**');
  });
  it('from Notion', () => {
    expect(md('<meta charset="utf-8"><ul>\n<li>[ ] Pack</li>\n<li>[x] Call the hotel</li>\n</ul><!-- notionvc: 1 -->')).toBe('- [ ] Pack\n- [x] Call the hotel');
  });
  it('from Keep, where the box is an element of its own', () => {
    expect(md(from.keepList)).toBe('- [ ] milk\n- [x] eggs');
  });
  it('from Word: box characters at the start of a line', () => {
    expect(md(from.wordBoxes)).toBe('Shopping\n\n- [ ] Milk\n- [x] Eggs\n\nDo you agree? ☐ Yes ☐ No');
  });
  it('a numbered one, and one with plain items in it', () => {
    expect(md('<ol><li><input type="checkbox" checked>a</li><li>b</li></ol>')).toBe('1. [x] a\n2. b');
    expect(md('<ul><li><input type="checkbox" checked>a</li><li>b</li></ul>')).toBe('- [x] a\n- b');
  });
  it('not when a box is in the middle of a text, or in a cell', () => {
    expect(md('<p>pick ☐ or ☑</p>')).toBe('pick ☐ or ☑');
    expect(md('<table><tr><td>a</td><td>b</td></tr><tr><td><input type="checkbox"></td><td>☑ x</td></tr></table>')).toBe('| a | b |\n| - | - |\n| ☐ | ☑ x |');
  });
});

describe('lists', () => {
  it('copied from a sub-item on: no empty item above it', () => {
    expect(md('<b style="font-weight:normal" id="docs-internal-guid-1"><ul><ul><li><p>deep</p></li></ul><li><p>top</p></li></ul></b>')).toBe('- deep\n- top');
    expect(md('<ul><li><ul><li><input type="checkbox" checked> deep</li></ul></li><li><input type="checkbox"> top</li></ul>')).toBe('- [x] deep\n- [ ] top');
    expect(md('<ul><li></li><li>b</li></ul>')).toBe('-\n- b');
  });
});

describe('tables', () => {
  it('merged cells: every column stays in its place', () => {
    expect(md('<table><tr><td colspan="2">Top</td></tr><tr><td rowspan="2">L</td><td>1</td></tr><tr><td>2</td></tr></table>')).toBe('| Top | |\n| - | - |\n| L | 1 |\n| | 2 |');
    expect(md('<table><tr><td rowspan="2" colspan="2">A</td><td>b</td></tr><tr><td>c</td></tr><tr><td>1</td><td>2</td><td>3</td></tr></table>')).toBe('| A | | b |\n| - | - | - |\n| | | c |\n| 1 | 2 | 3 |');
  });
  it('from Excel: bold from its style sheet, no hidden last row', () => {
    expect(md(from.excel)).toBe('| Item | Price |\n| - | - |\n| Tent | 120 |\n| **Total** | 120 |');
  });
  it('from Google Sheets; one cell is its text', () => {
    expect(md(from.sheets)).toBe('| Name | Qty |\n| - | - |\n| Rope | **3** |');
    expect(md('<table><tr><td>only this</td></tr></table>')).toBe('only this');
  });
  it('in a paragraph, as old pages and mails have it, and one without cells', () => {
    expect(md('<p>Text<table><tr><td>a</td><td>b</td></tr></table>after</p>')).toBe('Text\n\n| a | b |\n| - | - |\n\nafter');
    expect(md('<p>x</p><table><tr></tr></table>')).toBe('x');
  });
  it('a cell can’t be wide enough to stop the page', () => {
    const wide = md(`<table>${'<tr><td colspan="1000">x</td></tr>'.repeat(3)}</table>`);
    expect(wide.split('\n')[0].split('|')).toHaveLength(102);
  });
});

describe('Word', () => {
  it('lists keep their levels and kinds, without the bullet characters', () => {
    expect(md(from.wordLists)).toBe('Plan\n\n- First\n  - Under it\n    1. Deep\n    2. Deeper\n- Second **part**\n\n3. Third step\n4. Fourth step\n\nEnd');
  });
  it('on the web: an own list for every item', () => {
    expect(md(from.wordOnline)).toBe('- One\n  - Two\n- Three\n\nText');
  });
  it('titles, numbered headings, empty paragraphs, pictures of the other computer', () => {
    expect(md(from.wordText)).toBe('# My plan\n\n## 1. Start\n\nA line that Word broke in two.\n\n(empty)\n\nAnother _one_.');
  });
});

describe('text', () => {
  it('Google Docs: bold and italics from styles, its wrapper isn’t bold, no paragraph too many', () => {
    expect(md(from.docsText)).toBe('# Trip\n\nPlain **bold** _slanted_ ~~gone~~\n\n(empty)\n\nEnd');
  });
  it('lines that are a <div> each (Gmail)', () => {
    expect(md('<div dir="ltr">Dear Bob,<div>line two</div><div><br></div><div>New <b>paragraph</b></div><div><br></div><div><br></div><div>End</div></div>')).toBe('Dear Bob,\nline two\n\nNew **paragraph**\n\n(empty)\n\nEnd');
  });
  it('two breaks are a new paragraph', () => {
    expect(md('<p>one<br>two<br><br>three</p>')).toBe('one\ntwo\n\nthree');
  });
  it('an address or a picture that isn’t for here goes', () => {
    expect(md('<p><a href="#note1">[1]</a> <a href="javascript:alert(1)">x</a><img src="file:///C:/a.png"><img src="javascript:alert(1)"></p><p><a data-attachment href="javascript:alert(1)">y</a></p>')).toBe('[1] x\n\ny');
  });
  it('bold headings aren’t bold twice', () => {
    expect(md('<h2 style="font-weight: 600; margin: 0">Title</h2><h3><b>Part</b></h3><h3>Half <b>bold</b></h3>')).toBe('## Title\n\n### Part\n\n### Half **bold**');
  });
});

describe('code editors', () => {
  it('VS Code: notes are read as text, programs become a code block', () => {
    expect(editorCopy(from.vscode(['# Title', '', '- a **b**']))).toEqual({ text: '# Title\n\n- a **b**', code: false });
    expect(editorCopy(from.vscode(['const a = 1;', '', '# no title']))).toEqual({ text: 'const a = 1;\n\n# no title', code: true });
  });
  it('IntelliJ', () => {
    expect(editorCopy(from.intellij('# Title<br>- a'))).toEqual({ text: '# Title\n- a', code: false });
    expect(editorCopy(from.intellij('def go():<br>    return 1'))).toEqual({ text: 'def go():\n    return 1', code: true });
  });
  it('a page’s own code stays what it is', () => {
    expect(editorCopy('<pre style="font-family: monospace"># a\nb</pre>')).toBe(null);
    expect(editorCopy('<p style="font-family: monospace">a</p>')).toBe(null);
  });
});

describe('code and formulas on a page', () => {
  it('no empty line at the end, a line for each box, the language', () => {
    expect(md('<pre><code class="hljs language-js">a\n\nb\n</code></pre>')).toBe('```js\na\n\nb\n```');
    expect(md('<pre><div>a</div><div>  b<br></div><div><br></div><div>c</div></pre>')).toBe('```\na\n  b\n\nc\n```');
    expect(md('<div class="highlight highlight-source-shell"><pre>npm start</pre></div>')).toBe('```shell\nnpm start\n```');
    expect(md('<div><pre>say <code>x</code> twice</pre></div>')).toBe('```\nsay x twice\n```');
  });
  it('from a chat with an AI: without the name and the button around it', () => {
    expect(md('<pre><div class="box"><div>python</div><div><button>Copy code</button></div><div dir="ltr"><code class="whitespace-pre! language-python"><span>def</span> go():\n    return 1\n</code></div></div></pre>')).toBe('```python\ndef go():\n    return 1\n```');
  });
  it('a formula is there once', () => {
    const katex = '<span class="katex"><span class="katex-mathml"><math><semantics><mrow><mi>x</mi><mn>2</mn></mrow><annotation encoding="application/x-tex">x^2</annotation></semantics></math></span><span class="katex-html" aria-hidden="true">x2</span></span>';
    expect(md(`<p>So ${katex} it is</p>`)).toBe('So $x^2$ it is');
  });
});

describe('text or picture', () => {
  const files = [{ type: 'image/png' }];
  const takes = (html, text = '') => takesFiles(clipboard({ files, 'text/html': html, 'text/plain': text }));
  it('a table or text wins over the picture of it', () => {
    expect(takes(from.excel, 'Item\tPrice')).toBe(false);
    expect(takes(from.wordText, 'My plan')).toBe(false);
  });
  it('a copied picture, a screenshot and a copied file are files', () => {
    expect(takes('<meta charset="utf-8"><img src="https://example.com/a.png" alt="A">')).toBe(true);
    expect(takes('<html><head><style>p{}</style></head><body><p class=MsoNormal><img src="file:///C:/a.png"><o:p></o:p></p></body></html>')).toBe(true);
    expect(takes('', 'notes.pdf')).toBe(true);
    expect(takesFiles(clipboard({ 'text/plain': 'a' }))).toBe(false);
  });
});
