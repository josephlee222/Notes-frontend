// The note link picker: what is typed behind [[ is looked for in the other notes' titles. A Japanese keyboard writes ［［
// for it and a Chinese one 【【, so those open it too, and what is picked replaces them.
const TYPED = /(?:\[\[([^\]\n|]{0,40})|［［([^\]］\n|]{0,40})|【【([^\]】\n|]{0,40}))$/;
const CLOSING = [']]', '］］', '】】'];

/** The link that is being typed at the end of `before`, the text up to the caret: { query, wide }, or null. wide: behind
 *  ［［ or 【【, which can also just be text. */
export function linkAt(before) {
  const m = TYPED.exec(before);
  return m && { query: m[1] ?? m[2] ?? m[3], wide: m[1] === undefined };
}

/** Whether Enter and Tab pick the first note in the list. */
export const picksOnEnter = ({ wide, query }) => !wide || !!query.trim();

/** Whether `after`, the text behind the caret, begins with brackets that close the link (typed, or added by the keyboard). */
export const closes = (after) => CLOSING.includes(after.slice(0, 2));

/** `text` with a link to the picked note in place of what was typed for it: [text, where the caret goes]. */
export function withLink(text, caret, { query }, title) {
  const start = caret - query.length - 2;
  const after = text.slice(caret);
  return [`${text.slice(0, start)}[[${title}]]${closes(after) ? after.slice(2) : after}`, start + title.length + 4];
}
