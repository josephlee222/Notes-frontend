import { hasCjk } from '../../cjk';

/**
 * The mark for italics in this text, for the Markdown field: _ (the notes' usual style), or * in Japanese and Chinese.
 * Markdown reads _italic_ only between spaces or punctuation, which those rarely have around it. (The editor decides for
 * every place: see marks.js.)
 */
export const italicMark = (text) => (hasCjk(text) ? '*' : '_');
