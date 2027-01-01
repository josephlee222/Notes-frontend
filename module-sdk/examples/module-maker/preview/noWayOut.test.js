import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { closeWays } from './noWayOut.js';

it('takes away what the content policy does not reach', () => {
  const world = { RTCPeerConnection: class {}, webkitRTCPeerConnection: class {}, RTCDataChannel: class {}, fetch: () => {} };
  closeWays(world);
  expect(Object.keys(world)).toEqual(['fetch']);
});
it('is the first thing that the frame does', () => {
  const code = readFileSync(join(import.meta.dirname, '../standalone/runner.js'), 'utf8').replace(/^\/\/.*\n/gm, '').replace(/^import .*\n/gm, '');
  expect(code.trim()).toMatch(/^closeWays\(globalThis\);/);
});
