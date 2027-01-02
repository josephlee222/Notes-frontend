// The icon that an AI app means. It names them as Material has them, and not all of those are here: then the nearest by what it shows.
import { t } from '../../../kit/texts.js';
import { findIcons } from '../ui/icons/find.js';
import { ICONS, plain } from './aliases.js';

const ALIKE = new Map(Object.entries(ICONS).map(([from, to]) => [plain(from), plain(to)]));
// (Words that say nothing about the picture.)
const EMPTY = /^(?:local|access|set|all|add|new|on|off|my|the|for|and|with|what|this|that|your|one|icon|outline|outlined|rounded|sharp|filled|material|mdi)$/;
const ENDS = /(?:Outlined?|Rounded|Sharp|TwoTone|Filled|Icon)+$/;
const wordsIn = (text) => String(text ?? '').replace(/(\p{Ll})(\p{Lu}|\d)/gu, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 2 && !EMPTY.test(word.toLowerCase()));

/** find(name, …others) -> { icon: { name, d }, isIt } or null. isIt: it is the one that was named, or a plainer one of it (Delete for DeleteSweep); others: words of what it is for, when nothing in the name helps
 *  and it has to have one. */
export function iconFinder(icons) {
  const byName = new Map(icons.map((icon) => [plain(icon.name), icon]));
  const byWords = (words) => {
    const [all] = words.length > 1 ? findIcons(icons, words.join(' ')) : [];
    return all || words.map((word) => findIcons(icons, word)[0]).find(Boolean);
  };
  return (given, ...others) => {
    const name = String((given && typeof given === 'object' ? given.name : given) ?? '').replace(/^.*[.:/]/, '');
    const short = name.replace(ENDS, '');
    const own = [name, short].map((one) => byName.get(plain(one)) || byName.get(ALIKE.get(plain(one)))).find(Boolean);
    const found = own || byWords(wordsIn(short)) || others.map((words) => byWords(wordsIn(words))).find(Boolean);
    return found ? { icon: { name: found.name, d: found.d }, isIt: !!own || name.includes(found.name) } : null;
  };
}

/** An icon that is called like one of these words: Delete for "Delete all". (What is only near it would be wrong more often than right: a present for "Flip card".) */
export const iconCalled = (find, words) => wordsIn(words).map((word) => find(word)).find((found) => found?.isIt);

/** What to say of an icon that isn't here. found: what there is in its place, if anything. */
export const iconNote = (name, found) => (found ? t('Icon “{name}” not found. Replaced with “{other}”.', { name, other: found.icon.name }) : t('Icon “{name}” not found', { name }));
