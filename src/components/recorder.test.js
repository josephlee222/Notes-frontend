import { beforeEach, expect, it, vi } from 'vitest';
import { createRecorder } from './recorder';

let streams; // microphones handed out: { on } each
let audio; // the meters' AudioContexts: 'running' or 'closed'
let allow; // answers the question for the microphone
let recorders;

beforeEach(() => {
  streams = [];
  audio = [];
  recorders = [];
  let frames = 0;
  vi.stubGlobal('requestAnimationFrame', () => ++frames);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: () =>
        new Promise((ok, no) => {
          allow = (yes = true) => {
            if (!yes) return no(new Error('NotAllowedError'));
            const track = { on: true, stop: () => (track.on = false) };
            streams.push(track);
            return ok({ getTracks: () => [track] });
          };
        }),
    },
  });
  vi.stubGlobal(
    'AudioContext',
    class {
      constructor() {
        this.at = audio.push('running') - 1;
      }
      resume = async () => {};
      createAnalyser = () => ({ fftSize: 8, getByteTimeDomainData: () => {} });
      createMediaStreamSource = () => ({ connect: () => {} });
      close = async () => (audio[this.at] = 'closed');
    },
  );
  vi.stubGlobal(
    'MediaRecorder',
    class {
      static isTypeSupported = (type) => type === 'audio/webm';
      constructor(_stream, { mimeType }) {
        this.mimeType = mimeType;
        this.state = 'inactive';
        recorders.push(this);
      }
      start = () => (this.state = 'recording');
      stop = () => {
        this.state = 'inactive';
        queueMicrotask(() => {
          this.ondataavailable({ data: new Blob(['sound']) });
          this.onstop();
        });
      };
    },
  );
});
const settle = () => new Promise((r) => setTimeout(r));

it('gives what was recorded, and lets the microphone and the meter go', async () => {
  const r = createRecorder(() => {});
  const onEnd = vi.fn();
  const started = r.start(onEnd);
  allow();
  expect(await started).toBe(true);
  expect([streams[0].on, audio[0]]).toEqual([true, 'running']);
  r.stop();
  expect([streams[0].on, audio[0]]).toEqual([false, 'closed']);
  await settle();
  expect(onEnd).toHaveBeenCalledTimes(1);
  expect(onEnd.mock.calls[0][0].size).toBe(5);
});

it('a permission given after the window was closed starts nothing', async () => {
  const r = createRecorder(() => {});
  const started = r.start(vi.fn());
  r.close();
  allow();
  expect(await started).toBe(false);
  expect([streams[0].on, recorders.length, audio.length]).toEqual([false, 0, 0]);
});

it('of two starts only the last one records', async () => {
  const r = createRecorder(() => {});
  const one = r.start(vi.fn());
  const allowFirst = allow;
  const two = r.start(vi.fn());
  allow();
  allowFirst();
  expect([await one, await two]).toEqual([false, true]);
  expect(streams.map((s) => s.on)).toEqual([true, false]);
});

it('closing ends a recording and gives what it has', async () => {
  const r = createRecorder(() => {});
  const onEnd = vi.fn();
  const started = r.start(onEnd);
  allow();
  await started;
  r.close();
  await settle();
  expect([streams[0].on, audio[0], onEnd.mock.calls.length]).toEqual([false, 'closed', 1]);
});

it('a microphone that goes away ends the recording by itself', async () => {
  const r = createRecorder(() => {});
  const onEnd = vi.fn();
  const started = r.start(onEnd);
  allow();
  await started;
  recorders[0].stop(); // the browser does this when the track ends
  await settle();
  expect([audio[0], onEnd.mock.calls.length]).toEqual(['closed', 1]);
});

it('records without a meter where there is no AudioContext, and says when it cannot record', async () => {
  vi.stubGlobal('AudioContext', undefined);
  const r = createRecorder(() => {});
  const started = r.start(vi.fn());
  allow();
  expect(await started).toBe(true);
  r.close();
  const refused = r.start(vi.fn());
  allow(false);
  await expect(refused).rejects.toThrow('NotAllowed');
});
