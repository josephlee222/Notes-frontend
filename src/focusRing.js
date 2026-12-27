// The ring around what the keyboard is on (theme.js) is for people who use one. A browser also counts it as the keyboard's
// when a script moves the focus out of a text field: a tap on "Colour" over the notes put a ring around the first colour.
// So the ring has no colour (--focus-off) from a press with a finger, pen or mouse until the next key.
export function installFocusRing() {
  const root = document.documentElement;
  window.addEventListener('pointerdown', () => root.setAttribute('data-pointer', ''), true);
  window.addEventListener('keydown', () => root.removeAttribute('data-pointer'), true);
}
