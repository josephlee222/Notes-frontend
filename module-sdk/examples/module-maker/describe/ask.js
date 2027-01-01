// The request for an AI app: what is wanted, how the files of a module are written, and all that can stand in them. The parts come out of the catalogue and the commands out of the guide, so what
// is new there is in here by itself. It is in English whatever the app speaks, as the one for translations is: it is for everybody, and understood best.
import { ENTRIES } from '../guide/data/index.js';
import { briefOf, unlinked } from '../guide/entry.js';
import { CATALOGUE, COMMON, EVENTS, KINDS, PLACES } from '../model/catalogue.js';
import { COLORS, LANGUAGES, RESERVED, TAKEN } from '../model/names.js';
import { NAMES, STYLE } from '../words/exchange.js';
import { AT, BRIEFS, LONGER, MORE, NOTED, STAND } from './briefs.js';
import { EXAMPLE, EXAMPLE_WISH } from './example.js';
import { END, HEAD, LAST, mark, SHARED, WORDS, written } from './format.js';
import { isAboutWords } from './translating.js';

/** The first sentence of a text of the guide or the catalogue, without signs and a full stop. */
const first = (text = '') => unlinked(briefOf(text)).replaceAll('`', '').replace(/\.$/, '');
/** What the maker shows is often too short for a model. */
const told = (text) => LONGER[text] ?? text;
const fenced = (text) => `\`\`\`\n${text}\n\`\`\``;

// ---- Parts ----

/** What stands in a property of a kind, where the name of the kind doesn't say it. */
const STANDS = { text: 'words', yesSum: 'sum', options: '["words", …]', label: 'name of a label', picture: '"{photo}" (out of the data, such as what a photo keeps)' };
/** Those that are said by their name alone: "text", "icon". */
const ALONE = ['text', 'icon', 'field'];
/** Kinds of which the name of the property says too little. */
const TOLD = ['sum', 'yesSum', 'list', 'field'];
/** What helps with several properties, once: help -> the property that says it. */
const HELPS = new Map(CATALOGUE.flatMap(({ props }) => props).map((prop) => [prop.help, prop]).toReversed());
/** 'most: number=7'. What comes first, or stands after =, is meant when it is left out. */
function propLine(prop, type) {
  const { key, kind, name, help, start, options, of } = prop;
  if (kind === 'choice') return `${key}: ${[start, ...options.map(({ value }) => value).filter((value) => value !== start)].join('|')}`;
  if (kind === 'yesno') return `${key}: ${start ? 'true|false' : 'true'}`;
  const stands = kind === 'data' ? of.join('|') : STAND[`${type}.${key}`] || STANDS[kind] || kind;
  const noted = NOTED[`${type}.${key}`];
  const isFor = noted || (TOLD.includes(kind) || (kind === 'data' && help) ? `${told(name)}${help && (HELPS.get(help) || prop) === prop ? `: ${first(told(help))}` : ''}` : '');
  return `${key}${key === kind && ALONE.includes(kind) ? '' : `: ${stands}`}${['sum', 'number'].includes(kind) && start ? `=${start}` : ''}${isFor && ` (${isFor})`}`;
}
/** '- button [pressed]: Does something when it is pressed. { text, icon, … }' */
export function partLine({ type, about, props, holds, only, inside, does = [], ...part }) {
  const marks = [inside && `only in ${inside}`, holds && (only ? `parts: only ${only.join(', ')}` : 'parts'), ...Object.keys(EVENTS).filter((event) => part[event]), ...does.map((what) => `.${what}()`)].filter(Boolean);
  return `- ${type}${marks.length ? ` [${marks.join(', ')}]` : ''}: ${first(told(about))}.${props.length ? ` { ${props.map((prop) => propLine(prop, type)).join(', ')} }` : ''}`;
}

// ---- Commands and functions ----

/** What only some parts can do stands there. */
const AT_PARTS = new Set(CATALOGUE.flatMap(({ does = [] }) => does.map((what) => `part.${what}`)));
/** 'when.moved(part, fn)' with what the function gets, where the guide says it: "It gets `(item, column, before)`". */
function codeOf({ code, params = [] }) {
  const gets = params.map(({ text }) => /\([^()`]*\)(?=`)/.exec(text || '')?.[0]).find(Boolean);
  return unlinked(code).replace(/\bpart(?=,)/, "'name'").replace(/\bfn\b/, `${gets || '()'} => …`);
}
const inPlaces = (places) => ({ only }) => !only || only.some((id) => places.includes(id));
const commands = (entries, places) =>
  entries.filter(inPlaces(places)).flatMap((entry) => {
    const own = AT_PARTS.has(entry.id) ? null : BRIEFS[entry.id];
    return own === null ? [] : [`- ${own ?? `${codeOf(entry)}: ${first(entry.text)}.`}`];
  });
const CHAPTERS = ['when-it-runs', 'parts-and-screens', 'own-data', 'messages'];
const isCommand = ({ kind }) => ['command', 'value'].includes(kind);
const codeLines = (places) => commands(ENTRIES.filter((entry) => CHAPTERS.includes(entry.chapter) && isCommand(entry)), places);
const moreLines = (places) => commands(MORE.map((id) => ENTRIES.find((entry) => entry.id === id)), places);

/** '- Numbers: round(2.345, 1) = 2.3; …' */
function functionLines() {
  const groups = new Map();
  for (const entry of ENTRIES.filter(({ chapter }) => chapter === 'sums').filter(isCommand)) {
    const own = BRIEFS[entry.id];
    if (own === null) continue;
    const tried = entry.tries?.find(([, out]) => out != null);
    const line = own || (tried ? `${tried[0]} = ${JSON.stringify(tried[1])}` : `${unlinked(entry.code)}: ${first(entry.text)}`);
    groups.set(entry.group, [...(groups.get(entry.group) || []), entry.onlyCode ? `${line} (only in code)` : line]);
  }
  return [...groups].map(([group, lines]) => `- ${group}: ${lines.join('; ')}`);
}

// ---- The request ----

const placeLine = ({ id, about }) => `  - ${id}: ${AT[id] || about}`;

/** The file with the translations. Somebody may want to have some, where there are none yet. */
function translations([own, ...others], isNew, wish) {
  const wanted = others.length ? others : LANGUAGES.filter((language) => language !== own);
  const line = (what, languages) => [`- ${WORDS}: ${what}: { ${languages.map((language) => `"${language}": { "Add a glass": "…" }`).join(', ')} }. Data in {…} keeps its name; {plural(n, 'glass', 'glasses')} can be added or left out.`];
  if (others.length) return line(isNew || isAboutWords(wish) ? 'every text that people read, translated' : 'translations of new texts only, as all others have theirs', wanted);
  return isNew ? [] : line(`only when translations are wanted. Every text that people read, in ${wanted.join(', ')}`, wanted.slice(0, 1));
}

/** How the files are written, and all that can stand in them. isNew: a whole module, and not a change of one; wish: what is to change. */
const rules = ({ places, languages, isNew, wish }) => [
  `Answer with exactly one code block and nothing in it but ${isNew ? 'the files' : 'the files that change, each of them whole'}, each after a line with its name, like ${isNew ? 'in the example below' : 'above'}:`,
  `- ${HEAD}${isNew ? ' first' : ''}: name, summary, icon, color, language, places, data.`,
  `- NAME.json for each screen, and its code in NAME.js: book.json, book.js. ${SHARED} runs everywhere: for functions that several screens use, and for when.newDay in several places.`,
  ...translations(languages, isNew, wish),
  ...(isNew ? [] : [`- To delete a screen: ${mark('delete NAME.json')}`]),
  `- The last line is ${END}`,
  '',
  HEAD,
  '- icon: the name of a Material icon, such as WaterDrop or MenuBook. The same for icons of parts.',
  `- color: one of ${COLORS.join(' ')}`,
  '- places: where it shows, with its screens, the first one opens first: { "page": ["main", "book"] }. Each screen is in one place.',
  ...PLACES.filter(({ id }) => places.includes(id)).map(placeLine),
  '- data: all that the module remembers, by name: { "glasses": { "kind": "number", "start": 0 } }. It is saved by itself.',
  `  - kind: ${KINDS.map(({ kind }) => kind).join(', ')}. A date is "2026-12-30" or "". A list has numbers or texts in it. Records are things with fields, and each gets an id: { "kind": "records", "fields": { "title": "text", "pages": "number", "done": "yesno" } }.`,
  '  - "daily": true starts it again each day.',
  '  - keep: "person" (for each person, on all their devices; when left out), "block" (in the note, for all who read it), "open" (only while it is open, such as what is typed for a new thing).',
  '',
  'Screens: { "title": "Books", "parts": [ … ], "bar": [{ "name": "settings", "icon": "Settings", "label": "Settings", "opens": "settings" }] }. Up to three buttons in the bar, only on a page. "search": "wanted" puts a search there, too: what is typed is in the data "wanted".',
  `Each part has a type and a name. Names of parts, data, fields, screens and functions are letters and digits, begin with a small letter, and are different in the whole module. These can't be names: ${TAKEN.join(' ')}; nor those of screens: ${RESERVED.join(' ')}.`,
  'The parts, with what can be set. In [ ]: whether other parts can be in it ("parts": [ … ]), what can happen to it, as in when.pressed(\'name\', …), and what only it can do, as in part(\'name\').start(). Of several words the first is meant when none is given, else what stands after =.',
  ...CATALOGUE.map(partLine),
  `Every part can have ${COMMON.map((prop) => `${propLine(prop)}${prop.inRow ? ` (in a row: ${first(told(prop.name)).toLowerCase()})` : ''}`).join(' and ')}. "data" is the name of data of that kind, or item.done for a field in a list.`,
  '',
  `Sums stand where it says sum or list, and in {…} in words: "{glasses} of {goal} glasses". They know data, item, its fields in a list ({title} is {item.title}), index (from 0), given, numbers, 'texts', true, false, + - * / %, = != < <= > >=, contains, and, or, not, yes ? this : that, and these functions, as the code does:`,
  ...functionLines(),
  '',
  'Code is JavaScript, in a sandbox without network. No import: everything here is there by itself. At the top of a file stand only when.… and functions. Data is read and written like a variable: data.glasses += 1, data.books.push({ title, done: false }), data.books = data.books.filter((one) => one.id !== book.id). The screen follows, and it is saved.',
  'A thing in a list is changed where it is: book.pages += 5, find(data.books, \'id\', id).done = true, for (const one of data.books) one.done = false. For Undo keep its old value: a list that was kept changes along.',
  ...codeLines(places),
  'The notes of the person, only when the module needs them:',
  ...moreLines(places),
  '',
  'Make it good:',
  '- Small and finished: all that was asked for works, nothing is there for nothing.',
  '- Prefer parts, data, sums and "opens" to code. Code is short and plain, one thing after the other, with the functions above: where(), find(), count(), lastOf(). What two handlers share is a function.',
  '- Cards hold what belongs together. One filled button on a screen, the others tonal or text. "empty" of a list says what to do first. Deleting has Undo.',
  '- It is used on phones, 360 px wide: a row in a list has room for a text and two icon buttons. For more there is choose(), or a screen of its own.',
  '- What is there already is picked and not typed again, such as a group: a choice with from.',
  `- Texts are short, and right for one thing, too: {plural(count(books), 'book', 'books')}. ${languages.map((language) => STYLE[language]).join(' ')}`,
  '- No HTML, CSS, alert, fetch, localStorage or setInterval. No part, function or field that isn\'t listed here.',
];
const where = ({ places, languages: [own, ...others] }) => `Where it shows: ${places.join(', ')}. Language: ${NAMES[own]} (${own})${others.length ? `, with translations into ${others.map((language) => `${NAMES[language]} (${language})`).join(', ')}` : ''}.`;

/** For a new module. wish: what it should do, in any language; places: ['page']; languages: the first is the one that it is written in. */
export const askNew = ({ wish, places = ['page'], languages = ['en'] }) =>
  [
    'Make a small app for me: a module of Notes, an app for notes. This is what it should do:', '',
    wish.trim(), '',
    where({ places, languages }), '',
    ...rules({ places, languages, isNew: true }), '',
    `An example of an answer, for "${EXAMPLE_WISH}":`, '', fenced(written(EXAMPLE)), '',
    `Now make the one that is described at the top. Ask nothing first: decide what most people would want. ${LAST}`, '',
  ].join('\n');

/** For a change of one. files: as filesOf() has them; problems: what is wrong with it now, when that is to be put right, as toldOf() of wrong.js has it. */
export const askChange = ({ wish, files, places = ['page'], languages = ['en'], problems = [] }) =>
  [
    'This is a small app, a module of Notes (an app for notes). Change it for me:', '',
    wish.trim(), '',
    ...(problems.length ? ['These things are wrong in it now. Put them right, too:', ...problems, ''] : []),
    'It is like this now:', '', fenced(written(files)), '',
    where({ places, languages }), '',
    ...rules({ places, languages, isNew: false, wish }),
    '- Leave everything else as it is: names, texts, looks, comments.',
    '- People have data in it already. Data and fields keep their names, or what is in them no longer shows.', '',
    `Now make the change that is described at the top. Ask nothing first. ${LAST}`, '',
  ].join('\n');
