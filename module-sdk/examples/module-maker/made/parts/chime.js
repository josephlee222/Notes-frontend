// What is heard when a time is up: two soft double tones, made here, so that there is no file for them. A phone shakes with it, where it can.
const TONES = [660, 880, 660, 880];
const EACH = 0.28; // seconds from one to the next
let sound = null;
let needed = 0; // until when it has to go on
/** (It takes some of the battery for as long as it goes, so it only does while there is something to hear.) */
const rest = () => Date.now() >= needed && sound.suspend();
const quiet = () => {};

/** Call this when someone presses a button: a browser lets nothing be heard that nobody asked for. */
export function getReady() {
  try {
    sound ||= new AudioContext();
    sound.resume().then(rest).catch(quiet);
  } catch {
    // None here: then it is quiet.
  }
}
function tone(hz, at) {
  const [wave, loud] = [sound.createOscillator(), sound.createGain()];
  wave.frequency.value = hz;
  loud.gain.setValueAtTime(0.0001, at);
  loud.gain.exponentialRampToValueAtTime(0.2, at + 0.02);
  loud.gain.exponentialRampToValueAtTime(0.0001, at + EACH - 0.03);
  wave.connect(loud).connect(sound.destination);
  wave.start(at);
  wave.stop(at + EACH);
}
export function ring() {
  // (Chromium complains in the console about one that nobody asked for.)
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([200, 100, 200]);
  if (!sound) return;
  const length = (TONES.length * EACH + 0.5) * 1000;
  needed = Date.now() + length;
  const go = () => {
    // (Where it has to wait for a press after all, it would be much too late.)
    if (Date.now() < needed) TONES.forEach((hz, i) => tone(hz, sound.currentTime + 0.05 + i * EACH));
    setTimeout(rest, length);
  };
  sound.resume().then(go).catch(quiet);
}
