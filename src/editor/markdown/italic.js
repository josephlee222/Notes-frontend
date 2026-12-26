import { hasCjk } from '../../cjk';

/**
 * The mark for italics in this text: _ (the notes' usual style), or * in Japanese and Chinese. Markdown reads
 * _italic_ only between spaces or punctuation, which those rarely have around it: the serializer would otherwise
 * write the letters next to it as &#x...; codes to make _ work.
 */
export const italicMark = (text) => (hasCjk(text) ? '*' : '_');
