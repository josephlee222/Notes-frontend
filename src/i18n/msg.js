/**
 * Marks text for translation without translating it yet: for constants made when a file loads, before the
 * language is known (tables of labels, module manifests). Translate it where it is shown, with t(). The second
 * argument is the context, when the same English needs different words (see README.md).
 */
export const msg = (text, ctx) => (ctx ? `${text}||${ctx}` : text);
