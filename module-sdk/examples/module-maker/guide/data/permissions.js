// What a module may be allowed to do: by permission, what it is for and what people read before they agree (src/modules/custom/words.js in the app).
// says: the words of the app's own window; they are in its language there, so the page shows them as a quote.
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
  allow('network', 'PublicOutlined', 'Connect to a website', 'Exchange data with a website, such as one that knows the weather. Each has to be named.', ['Connect to {host}', 'Exchange data with {host}. What it can read, it can send there'], ['For `fetch()` to another website, and for pictures from there. It isn\'t in the list of permissions but in [network](field.network). In the maker you add websites under Details.', 'People are asked about each website, so name only those that you need. The other side has to allow requests from everywhere, which is called CORS.'], { find: 'internet website fetch api host', see: ['field.network', 'sandbox'] }),
  allow('webhooks', 'WebhookOutlined', 'Tell a server about notes', 'Lets Notes tell a server of yours when notes change, also while nobody has the app open.', ['Tell {host} about changes', 'Tell {host} which notes are created, changed or deleted, also while the app is closed. Not what they say'], ['The maker has no page for this. Modules that are written by hand can have it: see [webhooks](outside-webhooks).'], { find: 'server hook', see: ['outside-webhooks', 'field.webhook'] }),
];
