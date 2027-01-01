// What a module is, out of module.json: its name, icon, colour and language.
import { t } from '../../../kit/texts.js';
import { LANGUAGES } from '../model/names.js';
import { languageIn } from '../words/readAnswer.js';
import { iconNote } from './icons.js';

const words = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');
/** '#1b7f4b', also of '#1b7'. Nothing for a name of a colour. */
function colorOf(v) {
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(v);
  return short ? `#${short.slice(1).map((c) => c + c).join('')}` : /^#[0-9a-f]{6}$/i.test(v) ? v : null;
}

/** Fields for the project, only those that are said. base, languages: as in read.js; icon: find(name, …words); say(where, text, level) */
export function aboutFrom({ name, summary, color, icon: given, language, network }, { base, languages, icon, say }) {
  const about = {};
  if (words(name)) about.name = words(name);
  if (typeof summary === 'string') about.summary = words(summary);
  if (colorOf(color)) about.color = colorOf(color);
  else if (color) say('color', t('“{name}” can\'t be “{value}”', { name: 'color', value: String(color).slice(0, 40) }), 'hint');
  if (given || !base) {
    const wanted = String(given?.name ?? given ?? '');
    const found = icon(wanted, words(name), words(summary), 'extension');
    if (wanted && !found?.isIt) say('icon', iconNote(wanted, found), 'hint');
    // (An outline of the person's own stays as long as it is called the same.)
    if (found && found.icon.name !== base?.icon?.name) about.icon = found.icon;
  }
  for (const site of [network].flat().filter((v) => typeof v === 'string')) say('network', t('It wants to use {site}. You can allow that under Details, Websites.', { site }), 'hint');
  if (base) return about;
  // (It is written in one of those that were asked for, whatever it says itself.)
  const own = languageIn(language ?? '');
  const first = (languages || LANGUAGES).includes(own) ? own : (languages?.[0] ?? 'en');
  return { ...about, language: first, languages: (languages || []).filter((one) => one !== first) };
}
