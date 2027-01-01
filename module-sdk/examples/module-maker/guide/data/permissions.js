// What a module may be allowed to do: by permission, what it is for and what people read before they agree (src/modules/custom/words.js in the app).
// says: the words of the app's own window; they are in its language there, so the page shows them as a quote.
import { gives, need, no } from './tools.js';

const allow = (name, icon, title, text, says, body, more) => ({ id: `permission:${name}`, kind: 'field', code: name, title, icon, says, text, body, ...more, find: `permission allow consent ${more?.find || ''}` });

export default [
  {
    id: 'permission-how', kind: 'topic', title: 'How permissions work', code: '', find: 'consent allow ask security privacy trust',
    text: 'Before a module opens for the first time, the person reads what it wants to do, and agrees or not.',
    body: [
      'In the maker you don\'t have to think about it: permissions are found by what your parts and your code do. Under Details you see which, and why.',
      { list: [
        'Ask for as little as you can. Each one is a reason to say no.',
        'When a new version wants more than the one before, people are asked again.',
        'They can take it all back in Settings. Then calls fail with `consent_needed`.',
        'Nobody can allow a module to open locked notes.',
      ] },
      { heading: 'What needs none' },
      'The data while the module is open, the block\'s own text, `note().id`, messages, the app bar, and going to another page after a press.',
      { heading: 'When it isn\'t found' },
      'Code that goes round about, such as `request(\'notes.list\')` or `const { list } = notes`, isn\'t noticed. Add the permission under Details then.',
    ],
    see: ['error:consent_needed', 'error:not_declared', 'field.permissions', 'tip-privacy'],
  },
  allow('notes.read', 'VisibilityOutlined', 'Read notes', 'See notes: their titles, texts and labels, and the notes that others share with the person.', ['Read notes', 'See your notes and the notes shared with you, except locked ones'], ['For `notes.list()`, `notes.get()`, `note()`, `when.noteChange()` and the part Notes.', 'In a panel or a note\'s menu, `context().note` has the id of the note without it.'], { find: 'see list get', see: ['notes.list', 'notes.get', 'note', 'parts.notes'] }),
  allow('notes.write', 'EditOutlined', 'Change notes', 'Make notes and change them. Blocks need it to write their data into the note.', ['Change notes', 'Create notes, and change their text, labels, colour, pins and reminders or archive them. Text changes are kept in History'], ['For `notes.create()`, `notes.update()`, `notes.change()`, `notes.updateMany()`, `labels.rename()` and `block.update()`, and for data that is kept in the note.', 'Deleting isn\'t possible for modules. They can archive.'], { find: 'edit create update delete', see: ['notes.create', 'notes.change', 'block.update'] }),
  allow('labels.read', 'LabelOutlined', 'See labels', 'See which labels there are.', ['See labels', 'See the names of your labels'], ['For `labels.list()`. The labels of a note come with the note, and need only [notes.read](permission:notes.read).'], { find: 'tags', see: ['labels.list'] }),
  allow('storage', 'Inventory2Outlined', 'Keep its own data', 'Keep data on the server, for each person.', ['Keep its own data', 'Keep its own settings and data on this server'], ['For data that is kept for each person, which is nearly all of it, for `storage` and `kept()`, and for `when.newDay()`.', 'Only the module sees it, and only that of the same person.'], { find: 'save settings', see: ['data-places', 'storage', 'when.newDay'] }),
  allow('uploads', 'AddPhotoAlternateOutlined', 'Add pictures', 'Put pictures on the server.', ['Add pictures', 'Add pictures to your files on this server. They count towards your storage'], ['For `uploads.add()`.'], { find: 'photo image file', see: ['uploads.add'] }),
  allow('events', 'NotificationsNoneOutlined', 'Know when notes change', 'Hear about it when notes change, while the module is open.', ['Know when notes change', 'Be told which notes are created, changed or deleted while it is open'], ['For `when.notesChange()` and `notes.onChange()`, and for the part Notes. It says which note, not what is in it.'], { find: 'notify listen', see: ['when.notesChange'] }),
  allow('packages', 'ExtensionOutlined', 'Hand over modules', 'Offer a module that it made, as this maker does.', ['Hand over modules', 'Offer module packages that it made. You decide each time whether to save or install one'], ['For `packages.offer()`.'], { find: 'zip install', see: ['packages.offer'] }),
  allow('gallery', 'GroupsOutlined', 'Use the gallery', 'Show what others shared in this module, and let people share too.', ['Use the gallery', 'Show what others on this server shared, and let you share too. You decide each time whether something is shared'], ['For everything of [gallery](sharing).'], { find: 'share publish others', see: ['gallery', 'gallery.share'] }),
  allow('network', 'PublicOutlined', 'Connect to a website', 'Exchange data with a website, such as one that knows the weather. Each has to be named.', ['Connect to {host}', 'Exchange data with {host}. What it can read, it can send there'], ['For `fetch()` to another website, and for pictures from there. It isn\'t in the list of permissions but in [network](field.network). In the maker you add websites under Details.', 'People are asked about each website, so name only those that you need. The other side has to allow requests from everywhere, which is called CORS.'], { find: 'internet website fetch api host', see: ['field.network', 'sandbox'] }),
  allow('webhooks', 'WebhookOutlined', 'Tell a server about notes', 'Lets Notes tell a server of yours when notes change, also while nobody has the app open.', ['Tell {host} about changes', 'Tell {host} which notes are created, changed or deleted, also while the app is closed. Not what they say'], ['The maker has no page for this. Modules that are written by hand can have it: see [webhooks](outside-webhooks).'], { find: 'server hook', see: ['outside-webhooks', 'field.webhook'] }),
  { id: 'permissions', kind: 'value', group: 'Asking later', code: 'permissions', text: 'What the person allows, and a way to ask for more while the module is open.', find: 'optional consent allow granted', body: ['For modules that are written by hand, with [optionalPermissions](field.optionalPermissions) in `module.json`. A module made here asks for all that it needs when it is opened, so there is nothing left to ask for.'], example: "when.opens(() => {\n  if (permissions.has('notes.read')) part('notes').show();\n});", see: ['permissions.has', 'permissions.canAsk', 'permissions.ask', 'permissions.onChange'] },
  {
    id: 'permissions.has', group: 'Asking later', code: 'permissions.has(name)', find: 'allowed granted check',
    text: 'Says whether something is allowed now.', params: [need('name', 'text', 'Such as `notes.read`.')], gives: gives('yes or no'),
    example: "if (permissions.has('events')) notes.onChange(() => toast('Something has changed'));", see: ['permissions.canAsk'],
  },
  {
    id: 'permissions.canAsk', group: 'Asking later', code: 'permissions.canAsk(name)', find: 'optional possible',
    text: 'Says whether you can ask for it: it is optional, isn\'t allowed yet, and the app knows how to ask.', params: [need('name', 'text', 'Such as `notes.read`.')], gives: gives('yes or no'),
    body: ['Show the button only then, or when it is allowed already.'],
    example: "when.opens(() => {\n  if (!permissions.canAsk('notes.read')) part('useNotes').hide();\n});", see: ['permissions.ask'],
  },
  {
    id: 'permissions.ask', group: 'Asking later', code: 'await permissions.ask(…names)', find: 'optional question allow request consent',
    text: 'Asks the person for one or several things that the module can do without.', params: [need('…names', 'text', 'What it asks for. Several come in one window.')], gives: gives('yes or no', 'Whether all of them are allowed now.'),
    body: ['The app asks in a window of its own, with its own words. Say what it is good for on your page, before. When all are allowed already, nobody is asked.'],
    errors: [no('no_click', 'The person didn\'t press anything shortly before.'), no('not_declared', 'It isn\'t in `optionalPermissions`. In a module made here nothing is.'), no('busy', 'A window of the app that you opened is still open.'), no('unknown_method', 'This version of the app doesn\'t know it yet.')],
    example: "when.pressed('useNotes', async () => {\n  if (await permissions.ask('notes.read', 'labels.read')) data.found = (await notes.list()).total;\n});", see: ['permissions.canAsk', 'permission-how'],
  },
  {
    id: 'permissions.onChange', group: 'Asking later', code: 'permissions.onChange(fn)', find: 'taken back changed listen',
    text: 'Runs a function when something was allowed or taken back while the module is open.', params: [need('fn', 'function', 'Gets the names of all that is allowed now.')], gives: gives('function', 'Call it to stop.'),
    example: "permissions.onChange((allowed) => {\n  if (!allowed.includes('notes.read')) part('notes').hide();\n});", see: ['permissions.has'],
  },
];
