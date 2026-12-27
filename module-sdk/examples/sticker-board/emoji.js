// An emoji as a sticker: the device's own emoji, with a white edge as if it was cut out.
const SIDE = 96; // on the board
const SHARP = 3; // drawn this much bigger, so it can be made bigger
const EDGE = 5.5;
const made = new Map();

const canvasOf = (side) => Object.assign(document.createElement('canvas'), { width: side, height: side });

function draw(emoji) {
  const side = SIDE * SHARP;
  const glyph = canvasOf(side);
  const g = glyph.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const size = 66 * SHARP;
  g.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  // In the middle by what is really drawn, and never wider than there is room for (flags, and what this device draws as two).
  const m = g.measureText(emoji);
  const [left, right] = [m.actualBoundingBoxLeft || size / 2, m.actualBoundingBoxRight || size / 2];
  const [up, down] = [m.actualBoundingBoxAscent || size * 0.8, m.actualBoundingBoxDescent || size * 0.2];
  const room = side - EDGE * SHARP * 2 - 8;
  const by = Math.min(1, room / (left + right), room / (up + down));
  g.translate(side / 2, side / 2);
  g.scale(by, by);
  g.fillText(emoji, (left - right) / 2, (up - down) / 2);

  const white = canvasOf(side);
  const w = white.getContext('2d');
  w.drawImage(glyph, 0, 0);
  w.globalCompositeOperation = 'source-in';
  w.fillStyle = '#fff';
  w.fillRect(0, 0, side, side);

  const out = canvasOf(side);
  const o = out.getContext('2d');
  const around = (picture, far, down) => {
    for (let i = 0; i < 32; i++) o.drawImage(picture, Math.cos((i / 16) * Math.PI) * far, Math.sin((i / 16) * Math.PI) * far + down);
  };
  // The shadow is the same edge a little lower: drawn dark first, then faded as one.
  around(white, (EDGE + 1) * SHARP, 1.4 * SHARP);
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = 'rgba(27, 20, 16, 0.16)';
  o.fillRect(0, 0, side, side);
  o.globalCompositeOperation = 'source-over';
  around(white, EDGE * SHARP, 0);
  o.drawImage(glyph, 0, 0);
  return out;
}

/** A canvas of its own with this emoji on it. */
export function emojiCanvas(emoji) {
  if (!made.has(emoji)) made.set(emoji, draw(emoji));
  const from = made.get(emoji);
  const copy = canvasOf(from.width);
  copy.getContext('2d').drawImage(from, 0, 0);
  copy.setAttribute('aria-hidden', 'true');
  return copy;
}
export const EMOJI_BOX = { w: SIDE, h: SIDE };

const IS_EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3/u;
/** The last emoji in a text, as one piece (families and flags are several signs), or null. */
export function emojiIn(text) {
  const pieces = globalThis.Intl?.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment) : [...text];
  return pieces.findLast((p) => IS_EMOJI.test(p) && p.length <= 32) || null;
}

/** To start with; any other can be typed. */
export const EMOJIS = '❤️ 😊 😂 🥰 😎 🤔 😴 🥳 😭 😱 👍 👏 🙌 💪 🙏 ✌️ 👀 🎉 🎂 🎁 🎈 🏆 ⭐ 🔥 💯 ✅ ❗ ❓ 💡 📌 📚 💻 🎵 🎮 ⚽ 🚗 ✈️ 🏠 ☕ 🍕 🍜 🧋 🐶 🐱 🐼 🦄 🌈 🌙'.split(' ');
