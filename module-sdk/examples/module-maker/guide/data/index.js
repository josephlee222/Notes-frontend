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
  [{ id: 'start-here', title: 'Getting started', icon: 'FlagOutlined', about: 'Basics of modules and the module maker.' }, start],
  [{ id: 'parts', title: 'Components', icon: 'WidgetsOutlined', about: 'All components with their properties.' }, parts],
  [{ id: 'when-it-runs', title: 'Events', icon: 'BoltOutlined', about: 'Run code on a press, a change or a new day.' }, when],
  [{ id: 'parts-and-screens', title: 'Components and screens', icon: 'TouchAppOutlined', about: 'Change components, set the focus and open screens.' }, screens],
  [{ id: 'own-data', title: 'Variables', icon: 'DatasetOutlined', about: 'Data types, storage and access in code.' }, own],
  [{ id: 'messages', title: 'Messages and dialogs', icon: 'ChatBubbleOutlineOutlined', about: 'Show messages, ask for input, translate text.' }, talk],
  [{ id: 'sums', title: 'Functions', icon: 'FunctionsOutlined', about: 'Number, text, list and date functions for formulas and code.' }, functions],
  [{ id: 'the-notes', title: 'Notes and labels', icon: 'StickyNote2Outlined', about: 'Find, read, create and edit notes.' }, notes],
  [{ id: 'keeping', title: 'Storage', icon: 'SaveOutlined', about: 'Store values outside variables.' }, keep],
  [{ id: 'pictures-files', title: 'Images and files', icon: 'ImageOutlined', about: 'Upload images, save files and export modules.' }, files],
  [{ id: 'sharing', title: 'Sharing', icon: 'GroupsOutlined', about: 'Sharing between the users of a module.' }, gallery],
  [{ id: 'the-app', title: 'App integration', icon: 'WebAssetOutlined', about: 'App bar, navigation, theme and runtime environment.' }, app],
  [{ id: 'code-block', title: 'Note blocks', icon: 'ViewDayOutlined', about: 'Read and change the text of a note block in code.' }, block],
  [{ id: 'by-hand', title: 'Canvas elements', icon: 'BrushOutlined', about: 'Create and update elements on a canvas.' }, build],
  [{ id: 'windows', title: 'Dialogs, menus and fields', icon: 'PictureInPictureAltOutlined', about: 'Interface elements of the app, for your code.' }, show],
  [{ id: 'language-days', title: 'Language and dates', icon: 'TranslateOutlined', about: "Format values for the user's language." }, language],
  [{ id: 'keys-motion', title: 'Keys, animation and timing', icon: 'KeyboardOutlined', about: 'Shortcuts, animations and retries.' }, keys],
  [{ id: 'places', title: 'Placement', icon: 'DashboardOutlined', about: 'Features and limits of each placement.' }, places],
  [{ id: 'what-it-may', title: 'Permissions', icon: 'VerifiedUserOutlined', about: 'All permissions, with the text shown to users.' }, permissions],
  [{ id: 'errors', title: 'Errors', icon: 'ErrorOutlineOutlined', about: 'All error codes and solutions.' }, errors],
  [{ id: 'limits', title: 'Limits', icon: 'SpeedOutlined', about: 'Request and size limits, and unsupported features.' }, limits],
  [{ id: 'tips', title: 'Tips', icon: 'TipsAndUpdatesOutlined', about: 'Performance, accessibility, privacy and translation.' }, tips],
  [{ id: 'module-json', title: 'module.json', icon: 'DataObjectOutlined', about: 'All fields of the file that describes a module.' }, manifest],
  [{ id: 'outside', title: 'Manual development', icon: 'CodeOutlined', about: 'Work with package files, React and webhooks.' }, outside],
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
