import { Buffer } from 'node:buffer';
import { crc32 as nodeCrc, deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { crc32, makeZip, readZip } from './zip.mjs';

const bytes = (text) => new TextEncoder().encode(text);
const files = new Map([
  ['module.json', bytes(JSON.stringify({ id: 'a', text: 'x'.repeat(500) }))],
  ['読む.txt', bytes('短い')],
  ['empty.js', new Uint8Array()],
]);

describe('a zip', () => {
  it('comes out as it went in', async () => {
    expect(await readZip(await makeZip(files))).toEqual(files);
    expect(await readZip(await makeZip(files, (data) => deflateRawSync(data, { level: 9 })))).toEqual(files);
  });
  it('is made without packing where a browser cannot', async () => {
    expect(await readZip(await makeZip(files, () => null))).toEqual(files);
  });
  it('has the right check sums, and is the same for the same files', async () => {
    for (const body of files.values()) expect(crc32(body)).toBe(nodeCrc(body));
    expect(Buffer.from(await makeZip(files)).equals(Buffer.from(await makeZip(files)))).toBe(true);
  });
  it('is refused when it is none, is cut off or holds too much', async () => {
    await expect(readZip(bytes('no zip'))).rejects.toThrow("isn't a zip");
    await expect(readZip(new Uint8Array())).rejects.toThrow("isn't a zip");
    const zip = await makeZip(files);
    await expect(readZip(zip.slice(0, -5))).rejects.toThrow("isn't a zip");
    await expect(readZip(zip, { limit: 100 })).rejects.toThrow('too much');
    const broken = zip.slice();
    broken.fill(0xff, 41, 60);
    await expect(readZip(broken)).rejects.toThrow("isn't a zip");
  });
});
