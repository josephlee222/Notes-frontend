// Recording from the microphone, without the window around it (VoiceDialog.jsx).
//
// The microphone is on only while it records. All that takes (the stream, the meter's AudioContext, a frame loop) is let go
// as soon as it stops, however that comes about, and an answer to "may it use the microphone?" that comes after the
// window was closed, or after another start, starts nothing.

export const canRecord = () => !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder === 'function';

function pickMime() {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return types.find((type) => MediaRecorder.isTypeSupported?.(type)) || '';
}

const turnOff = (stream) => stream.getTracks().forEach((track) => track.stop());

/** Calls onLevel(0..1) with how loud it is, every frame. Returns a function that ends it. Only a nicety: without it the
 *  recording goes on. */
function meter(stream, onLevel) {
  let audio = null;
  let frame = 0;
  try {
    audio = new AudioContext();
    audio.resume?.().catch?.(() => {}); // Safari starts it paused
    const an = audio.createAnalyser();
    audio.createMediaStreamSource(stream).connect(an);
    const data = new Uint8Array(an.fftSize);
    const tick = () => {
      an.getByteTimeDomainData(data);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
      onLevel(peak / 128);
      frame = requestAnimationFrame(tick);
    };
    tick();
  } catch {
    /* no meter */
  }
  return () => {
    cancelAnimationFrame(frame);
    audio?.close().catch(() => {});
    onLevel(0);
  };
}

export function createRecorder(onLevel) {
  let turn = 0; // goes up with every start and close
  let on = null; // { rec, release }
  return {
    /** Resolves to true once it records, false when it was closed or started again meanwhile; rejects when the microphone
     *  can't be used. onEnd(blob) gets the recording when it stops: by stop(), or because the microphone went away. */
    async start(onEnd) {
      const mine = ++turn;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (mine !== turn) {
        turnOff(stream);
        return false;
      }
      try {
        const mime = pickMime();
        const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
        const chunks = [];
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        rec.onstop = () => {
          if (on?.rec === rec) on.release();
          onEnd(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
        };
        rec.start(250);
        const endMeter = meter(stream, onLevel);
        on = {
          rec,
          release() {
            on = null;
            endMeter();
            turnOff(stream);
          },
        };
      } catch (e) {
        turnOff(stream);
        throw e;
      }
      return true;
    },
    /** Ends the recording; onEnd gets it. */
    stop() {
      const { rec, release } = on || {};
      if (!rec) return;
      if (rec.state !== 'inactive') rec.stop(); // what it has so far comes with that
      release();
    },
    /** The window goes: no start that is still waiting for an answer goes on. */
    close() {
      turn++;
      this.stop();
    },
  };
}
