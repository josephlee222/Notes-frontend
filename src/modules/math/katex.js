// KaTeX for the rich editor's maths view, loaded on first use (the same files as the reading view's).
let katex = null;
let loading = null;

/** The KaTeX library once loaded, else null. */
export const loadedKatex = () => katex;

/** Loads KaTeX and its styles once. */
export const loadKatex = () =>
  (loading ||= Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(
    ([m]) => (katex = m.default || m),
    () => (loading = null), // no connection: formulas stay as typed, and the next one fetches it again
  ));
