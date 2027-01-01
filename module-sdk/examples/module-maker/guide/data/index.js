// All of the guide, as plain data: the code editor completes names with it, blocks link to it, GuideBody.jsx shows it, guide.test.js compares it with what there really is.
//
// An entry: { id, chapter, kind, code, text, … }
//   kind      'command' (the maker's own), 'method', 'value' (not called), 'field' (of module.json, of a part…), 'topic' (to read; it has title and body)
//   title     what it is called when that isn't its code. group: the heading over it in the index
//   code      how it is written: await notes.get(id)
//   text      one plain string, which begins with a sentence that says what it does
//   params    [{ name, type, text, needed, start, of }]. start: what it is when left out. of: the param whose field it is
//   gives     { type, text, fields: [the same as params] }
//   fields    for topics about a thing, such as a note: what is in it
//   permission, errors: [{ code, text }], server: true when the call goes to the server
//   only      the places where it works, when it isn't all of them: ['page', 'panel', 'action', 'block']
//   body      more to read, in order: a string, { heading }, { list: […] }, { steps: […] }, { tip }, { code, kind }, { table: { head, rows } }, { params: [… as above] }
//   example   code that works in a module made here. given: names in it that aren't there by themselves, which the reader has to bring
//   tries     for functions: [[code, what comes out]]
//   see       ids of other entries. find: more words to find it by
// In texts, `code` is code (and a link, when it is the name of something here) and [words](id) is a link to an entry or a chapter.
import app from './app.js';
import block from './block.js';
import build from './build.js';
import errors from './errors.js';
import files from './files.js';
import functions from './functions.js';
import gallery from './gallery.js';
import keep from './keep.js';
import keys from './keys.js';
import language from './language.js';
import limits from './limits.js';
import manifest from './manifest.js';
import notes from './notes.js';
import outside from './outside.js';
import own from './own.js';
import parts from './parts.js';
import permissions from './permissions.js';
import places from './places.js';
import screens from './screens.js';
import show from './show.js';
import start from './start.js';
import talk from './talk.js';
import tips from './tips.js';
import when from './when.js';

// Beginners first: what to read, then the maker's own commands, then the SDK, then what to look up.
const BOOK = [
  [{ id: 'start-here', title: 'Start here', icon: 'FlagOutlined', about: 'How a module works, and your first one step by step.' }, start],
  [{ id: 'parts', title: 'The parts', icon: 'WidgetsOutlined', about: 'Everything that can be on a screen, with what can be set.' }, parts],
  [{ id: 'when-it-runs', title: 'When something happens', icon: 'BoltOutlined', about: 'Run something on a press, a change, a new day.' }, when],
  [{ id: 'parts-and-screens', title: 'Parts and screens in code', icon: 'TouchAppOutlined', about: 'Hide, fill in and focus parts. Go to other screens.' }, screens],
  [{ id: 'own-data', title: 'Data', icon: 'DatasetOutlined', about: 'What the module remembers, and where.' }, own],
  [{ id: 'messages', title: 'Messages and questions', icon: 'ChatBubbleOutlineOutlined', about: 'Tell the person something, or ask.' }, talk],
  [{ id: 'sums', title: 'Functions', icon: 'FunctionsOutlined', about: 'Numbers, texts, lists and days. For sums and for code.' }, functions],
  [{ id: 'the-notes', title: 'Notes and labels', icon: 'StickyNote2Outlined', about: 'Find, read, make and change notes.' }, notes],
  [{ id: 'keeping', title: 'Storage', icon: 'SaveOutlined', about: 'Keep more than the data of the module.' }, keep],
  [{ id: 'pictures-files', title: 'Pictures and files', icon: 'ImageOutlined', about: 'Add pictures, save them, hand over modules.' }, files],
  [{ id: 'sharing', title: 'Sharing with others', icon: 'GroupsOutlined', about: 'What people make in your module, for others to take.' }, gallery],
  [{ id: 'the-app', title: 'The app around it', icon: 'WebAssetOutlined', about: 'The app bar, other pages, colours, where it runs.' }, app],
  [{ id: 'code-block', title: 'A block in a note', icon: 'ViewDayOutlined', about: 'Read and change the text of a block by hand.' }, block],
  [{ id: 'by-hand', title: 'Drawing by hand', icon: 'BrushOutlined', about: 'Make elements for a free area.' }, build],
  [{ id: 'windows', title: 'Windows, menus, fields', icon: 'PictureInPictureAltOutlined', about: 'The same that the app has, for your own.' }, show],
  [{ id: 'language-days', title: 'Language and days', icon: 'TranslateOutlined', about: 'Write things the way the language does.' }, language],
  [{ id: 'keys-motion', title: 'Keys, movement, timing', icon: 'KeyboardOutlined', about: 'Shortcuts, animation, trying again.' }, keys],
  [{ id: 'places', title: 'Places', icon: 'DashboardOutlined', about: 'Page, block, panel and menu: what each can do.' }, places],
  [{ id: 'what-it-may', title: 'Permissions', icon: 'VerifiedUserOutlined', about: 'What a module asks for, and what people read.' }, permissions],
  [{ id: 'errors', title: 'Errors', icon: 'ErrorOutlineOutlined', about: 'All codes, and what to do.' }, errors],
  [{ id: 'limits', title: 'Limits', icon: 'SpeedOutlined', about: 'How much, how often, and what doesn\'t work at all.' }, limits],
  [{ id: 'tips', title: 'Tips', icon: 'TipsAndUpdatesOutlined', about: 'Quick, friendly, private, in every language.' }, tips],
  [{ id: 'module-json', title: 'module.json', icon: 'DataObjectOutlined', about: 'The file that describes a module, field by field.' }, manifest],
  [{ id: 'outside', title: 'Without the maker', icon: 'CodeOutlined', about: 'Go on by hand, with React, or with a server.' }, outside],
];

export const CHAPTERS = BOOK.map(([chapter]) => chapter);

/** An example made of tries: each says what comes out. */
const triedExample = (tries) => tries.map(([code, out]) => `console.log(${code});${out == null ? '' : ` // ${JSON.stringify(out)}`}`).join('\n');

export const ENTRIES = BOOK.flatMap(([chapter, entries]) =>
  entries.map((entry) => ({ chapter: chapter.id, kind: 'method', ...entry, ...(!entry.example && !entry.onlySums && entry.tries && { example: triedExample(entry.tries) }) }))
);

const BY_ID = new Map(ENTRIES.map((entry) => [entry.id, entry]));
export const entryOf = (id) => BY_ID.get(id) || null;
export const chapterOf = (id) => CHAPTERS.find((chapter) => chapter.id === id) || null;
