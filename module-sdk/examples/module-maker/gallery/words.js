// How something shared is called, and what is said about it.
import { language, t, tn } from 'notes-kit';

/** A text of an item in the language of the person, if it has it: { text, lang }. key: 'title' or 'description'. */
export function wordsOf(item, key) {
  const own = item[`${key}_localized`]?.[language()];
  return own ? { text: own, lang: language() } : { text: item[key], lang: item.languages?.[0] };
}
export const titleOf = (item) => wordsOf(item, 'title').text;
/** "by Mei" */
export const byText = ({ mine, author }) => (mine ? t('by you') : t('by {name}', { name: author }));
/** "used 12 times", or nothing. */
export const usedText = ({ takes }) => (takes ? tn(takes, 'used once', 'used {n} times') : '');
export const aboutText = (item) => [byText(item), usedText(item)].filter(Boolean).join(' · ');

const COLOUR = /^#[0-9a-f]{6}$/i;
/** What its card is drawn from. (It comes from somebody else: what isn't right is left out.) */
export function cardOf({ kind, card }) {
  const { icon, color, tags } = card || {};
  return {
    icon: typeof icon === 'string' ? icon : '',
    color: kind === 'module' && COLOUR.test(color) ? color : null,
    tags: Array.isArray(tags) ? tags.filter((tag) => typeof tag === 'string') : [],
  };
}
