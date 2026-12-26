// Bytes as text and back. In pieces, because a function call takes only so many arguments (Chrome gives up at about
// 120,000, less than a long note).
export function b64(bytes) {
  const all = new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < all.length; i += 0x8000) s += String.fromCharCode(...all.subarray(i, i + 0x8000));
  return btoa(s);
}
export const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
