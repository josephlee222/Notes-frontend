import { Buffer } from 'node:buffer';
import process from 'node:process';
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
  it('that says it is small and is not is left alone at once', async () => {
    const huge = new Uint8Array(200 * 1024 * 1024);
    const zip = await makeZip(new Map([['a.txt', huge]]), (data) => deflateRawSync(data, { level: 9 }));
    expect(zip.length).toBeLessThan(300_000);
    const view = new DataView(zip.buffer);
    view.setUint32(zip.length - 22 - 51 + 24, 1000, true); // (what its list says)
    const before = process.memoryUsage().arrayBuffers;
    await expect(readZip(zip)).rejects.toThrow("isn't a zip");
    expect(process.memoryUsage().arrayBuffers - before).toBeLessThan(20 * 1024 * 1024);
    await expect(readZip(await makeZip(new Map([['a.txt', huge.subarray(0, 30 * 1024 * 1024)]])))).rejects.toThrow('too much');
  });
  it('is refused when something in it is damaged, or there is no end of files', async () => {
    const zip = await makeZip(files, () => null);
    const text = new TextDecoder('latin1').decode(zip);
    const broken = zip.slice();
    broken[text.indexOf('xxxx') + 10] ^= 1;
    await expect(readZip(broken)).rejects.toThrow("isn't a zip");
    const many = new Map(Array.from({ length: 20 }, (_, i) => [`${i}.txt`, bytes('a')]));
    await expect(readZip(await makeZip(many), { most: 10 })).rejects.toThrow('too many');
  });
});
