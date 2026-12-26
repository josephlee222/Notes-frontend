import { describe, expect, it, test, vi } from 'vitest';
import { newZip, readZip } from './zip';

let languages = [];
let appLanguage = 'en';
vi.mock('../i18n', () => ({ locale: () => appLanguage }));
vi.stubGlobal('navigator', { get languages() { return languages; } });
const { decodeText } = await import('./decode');

const bytes = (base64) => new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))]);
const all = async (blob) => Promise.all((await readZip(blob, decodeText)).map(async (e) => [e.name, await (await e.blob()).text(), e]));

describe('zip files', () => {
  it('what is written is read back', async () => {
    const zip = newZip();
    const date = new Date(2026, 2, 5, 10, 20, 30);
    const picture = new Uint8Array(70000).map((_, i) => (i * i) % 251);
    await zip.add('買い物 😀.md', 'りんご\n', date);
    await zip.add('files/a.png', new Blob([picture]), date);
    await zip.add('empty.md', '', new Date(1970, 0, 1));
    const read = await all(zip.blob());
    expect(read.map(([name]) => name)).toEqual(['買い物 😀.md', 'files/a.png', 'empty.md']);
    expect(read[0][1]).toBe('りんご\n');
    expect(read[0][2].date).toEqual(date);
    expect(new Uint8Array(await (await read[1][2].blob()).arrayBuffer())).toEqual(picture);
    expect(read[2][2]).toMatchObject({ size: 0, date: null });
  });

  // Made with Python's zipfile.
  test.each([
    ['packed, with a folder and a comment', 'UEsDBBQAAAAIAI9SZVwAAAAAAgAAAAAAAAACAAAAYS8DAFBLAwQUAAAACACPUmVc9URGlwoAAACWAAAABgAAAGEvYi5tZCtJrShRKBlsBABQSwMEFAAAAAgAj1JlXAAAAAACAAAAAAAAAAQAAABjLm1kAwBQSwECFAMUAAAACACPUmVcAAAAAAIAAAAAAAAAAgAAAAAAAAAAAAAAgAEAAAAAYS9QSwECFAMUAAAACACPUmVc9URGlwoAAACWAAAABgAAAAAAAAAAAAAAgAEiAAAAYS9iLm1kUEsBAhQDFAAAAAgAj1JlXAAAAAACAAAAAAAAAAQAAAAAAAAAAAAAAIABUAAAAGMubWRQSwUGAAAAAAMAAwCWAAAAdAAAAAUAaGVsbG8=', [['a/b.md', 'text '.repeat(30)], ['c.md', '']]],
    ['in the form for large files (zip64)', 'UEsDBC0AAAAIAI9SZVz1REaX//////////8EABQAYi5tZAEAEACWAAAAAAAAAAoAAAAAAAAAK0mtKFEoGWwEAFBLAQItAy0AAAAIAI9SZVz1REaX//////////8EABQAAAAAAAAAAACAAQAAAABiLm1kAQAQAJYAAAAAAAAACgAAAAAAAABQSwYGLAAAAAAAAAAtAC0AAAAAAAAAAAABAAAAAAAAAAEAAAAAAAAARgAAAAAAAABAAAAAAAAAAFBLBgcAAAAAhgAAAAAAAAABAAAAUEsFBgAAAAABAAEARgAAAEAAAAAAAA==', [['b.md', 'text '.repeat(30)]]],
    ['with something before it', 'TVoganVua1BLAwQUAAAAAACPUmVcx6eLOwQAAAAEAAAABAAAAGIubWR0ZXh0UEsBAhQDFAAAAAAAj1JlXMenizsEAAAABAAAAAQAAAAAAAAAAAAAAIABBwAAAGIubWRQSwUGAAAAAAEAAQAyAAAALQAAAAAA', [['b.md', 'text']]],
  ])('%s', async (_, data, expected) => {
    expect((await all(bytes(data))).map(([name, text]) => [name, text])).toEqual(expected);
  });

  it('what can’t be read says so', async () => {
    await expect(readZip(new Blob(['not a zip file at all'.repeat(9)]))).rejects.toThrow();
    const [bzip2] = await readZip(bytes('UEsDBC4AAAAMAI9SZVzHp4s7KAAAAAQAAAAEAAAAYi5tZEJaaDkxQVkmU1nLKNMtAAAAgYACAARAIAAhmBmDLC7kinChIZZRplpQSwECLgMuAAAADACPUmVcx6eLOygAAAAEAAAABAAAAAAAAAAAAAAAgAEAAAAAYi5tZFBLBQYAAAAAAQABADIAAABKAAAAAAA='), decodeText);
    await expect(bzip2.blob()).rejects.toThrow();
  });
});

describe('text of old programs', () => {
  const SJIS = [0x89, 0xef, 0x8b, 0x63, 0x83, 0x81, 0x83, 0x82]; // 会議メモ
  const GBK = [0xbb, 0xe1, 0xd2, 0xe9, 0xbc, 0xc7, 0xc2, 0xbc]; // 会议记录
  const BIG5 = [0xb7, 0x7c, 0xc4, 0xb3, 0xb0, 0x4f, 0xbf, 0xfd]; // 會議記錄
  test.each([
    ['ja', [], SJIS, '会議メモ'],
    ['zh-Hans', [], GBK, '会议记录'],
    ['zh-TW', [], BIG5, '會議記錄'],
    ['en', ['en-GB', 'ja'], SJIS, '会議メモ'], // the app in English on a Japanese computer
    ['ja', [], [0x43, 0x61, 0x66, 0xe9, 0x20, 0x62], 'Café b'], // not Japanese: a letter is left without its other half
    ['en', [], [0x93, 0x43, 0x61, 0x66, 0xe9, 0x94], '“Café”'],
    ['ja', [], [...new TextEncoder().encode('会議')], '会議'],
    ['en', [], [0xef, 0xbb, 0xbf, 0x61], 'a'],
    ['en', [], [0xff, 0xfe, 0x61, 0x00, 0x1a, 0x4f], 'a会'],
    ['en', [], [0xfe, 0xff, 0x00, 0x61, 0x4f, 0x1a], 'a会'],
  ])('%s %j', (lang, others, data, text) => {
    [appLanguage, languages] = [lang, others];
    expect(decodeText(new Uint8Array(data))).toBe(text);
  });

  it('names in a zip file that aren’t marked as UTF-8', async () => {
    appLanguage = 'ja';
    // Ours are marked: take the mark off, and put the name in as an old program writes it.
    const named = async (names) => {
      const zip = newZip();
      for (const name of names) await zip.add('x'.repeat(name.length), 'text', new Date());
      const data = new Uint8Array(await zip.blob().arrayBuffer());
      let i = 0;
      for (let p = 0; p < data.length - 4; p++) {
        const mark = data[p] === 0x50 && data[p + 1] === 0x4b && [data[p + 2], data[p + 3]].join();
        if (mark !== '3,4' && mark !== '1,2') continue;
        data[p + (mark === '3,4' ? 7 : 9)] = 0;
        data.set(names[i++ % names.length], p + (mark === '3,4' ? 30 : 46));
      }
      return (await readZip(new Blob([data]), decodeText)).map((e) => e.name);
    };
    const end = [0x2e, 0x6d, 0x64];
    expect(await named([[...SJIS, ...end], [0x61, ...end]])).toEqual(['会議メモ.md', 'a.md']);
    expect(await named([[...new TextEncoder().encode('カ\u3099'), ...end]])).toEqual(['カ\u3099.md']); // from a Mac
  });
});
