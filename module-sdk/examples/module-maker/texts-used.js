// For the test of the translations only (texts.test.js); nothing of it is in the module. Most texts stand in the code as t('…'), and the kit's checkWords() finds them there.
// These are the others: they stand in lists, as plain English, and go through t() where they show.
import { blockWords } from './blocks/catalogue.js';
import { KEYWORDS, MEMBERS } from './code/language.js';
import { FUNCTION_HELP, SIGNS } from './layout/functionHelp.js';
import { sumWords } from './layout/sums.js';
import { catalogueWords } from './model/catalogue.js';
import { TEMPLATES } from './templates/index.js';
import { GROUPS, ICONS } from './ui/icons/icons.js';
import { iconText } from './ui/icons/name.js';

/** By where they are from: { parts: ['Heading', …], … } */
export const LISTED = {
  parts: catalogueWords(),
  blocks: blockWords(),
  sums: [...FUNCTION_HELP.map((fn) => fn.about), ...SIGNS.map((sign) => sign.about), ...sumWords()],
  code: [...Object.values(MEMBERS).flatMap((members) => members.map(([, , about]) => about)), ...KEYWORDS.map(([, about]) => about)].filter((text) => /\p{L}/u.test(text)),
  templates: TEMPLATES.flatMap(({ name, about }) => [name, about]),
  icons: [...GROUPS.map((group) => group.name), ...ICONS.map(([name]) => iconText(name))],
};
export const listed = () => Object.values(LISTED).flat();

/** How these stand in the code, t(prop.help) as 'prop.help', each with its list above. (Where it is cut off: that is enough to know it by.) */
export const WAYS = [
  ...['kind.name', 'tile.name', 'tileOf(part', 'kindOf(type', 'kindOf(part.type', 'kindOf(part.type).about', 'group', 'group.name', 'name', 'about', 'o.name', 'prop.name', 'prop.help', 'prop.start', 'prop.add', 'one.title', 'entry.title', 'entry.text', 'text'], // parts, and what can be set
  ...['k.name', 'k.about', 'keep.name', 'kindNamed(kind', 'kindNamed(k', 'kindNamed(field.kind', 'kindNamed(to.kind', 'KINDS.find((k'], // data
  ...['place.name', 'place.about', 'p.name', 'now.name', 'placeOf(id', 'placeOf(place', 'placeOf(TYPES[type]', 'PLACES.find((p'], // places
  ...['known.text', 'known.about', 'b.text', 'b.about', 'heading', 'label', 'hint', 'more', 'CATEGORIES.find((c', 'arg.options.find(([v]', '(arg.options.find(([v]', 'fields[field]'], // blocks
  ...['item.about', '...wrong', '...words'], // sums
  ...['template.name', 'template.about', 'g.name', 'iconText(name', 'first'], // templates, icons, and what a button in the bar or a new icon button is called at first
];
