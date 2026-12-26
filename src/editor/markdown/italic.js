// Markdown reads _italic_ only between spaces or punctuation, which Japanese and Chinese text rarely has
// around it: there italics are written *italic*. (The serializer would otherwise write the letters next to
// them as &#x...; codes to make _ work.)
const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
/** The mark for italics in this text: _ (the notes' usual style), or * where words have no spaces between them. */
export const italicMark = (text) => (NO_SPACES.test(text) ? '*' : '_');
