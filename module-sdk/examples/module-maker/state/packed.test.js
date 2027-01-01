// @vitest-environment node
// What is kept is packed, and comes back as it was.
import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { newProject } from '../model/project.js';
import { shrink, unpack } from './packed.js';

describe('a packed project', () => {
  it('comes back as it was', async () => {
    const project = newProject({ name: '水分 👨‍👩‍👧', summary: 'é'.repeat(70_000) });
    const packed = await shrink(project);
    expect(packed.z.length).toBeLessThan(2000);
    expect(await unpack(packed)).toEqual(project);
    expect(await unpack({ json: JSON.stringify(project) })).toEqual(project);
  });
  it('stops at what grows too large', async () => {
    const z = deflateRawSync(Buffer.alloc(60 * 1024 * 1024, ' ')).toString('base64');
    expect(z.length).toBeLessThan(100_000);
    await expect(unpack({ z })).rejects.toMatchObject({ code: 'too_big' });
    await expect(unpack({ z: 'AAAA' })).rejects.toThrow();
  });
});
