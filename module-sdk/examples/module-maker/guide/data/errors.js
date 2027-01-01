// The codes of errors: when each comes, and what to do. by: the methods that it can come from.
const fail = (code, text, what, more) => ({ id: `error:${code}`, kind: 'field', code, text, body: [what], group: 'Codes', ...more, find: `error failed wrong ${more?.find || ''}` });

const CODES = [
  fail('consent_needed', 'The person hasn\'t allowed this yet, or has taken it back.', 'They are asked before the module opens for the first time, and can change their mind in Settings. Say what it is needed for, and go on without it. `error.data.permission` says which one.', { find: 'permission denied allow' }),
  fail('not_declared', 'The module never asked for this permission.', 'In the maker, permissions are found by what your code does. If it hides that, as in `request()`, add the permission under Details. Else it has to stand in `module.json`.', { find: 'permission module.json' }),
  fail('no_click', 'This works only right after the person has pressed something.', 'Do it in `when.pressed()`, and early: what you wait for before it takes time. `ui.openNote()` and `ui.navigate()` have 20 seconds.', { find: 'press gesture activation', see: ['ui.openNote', 'ui.saveFile', 'packages.offer', 'permissions.ask'] }),
  fail('conflict', 'Someone else, or the person on another device, changed it at the same moment.', 'Take the newer one, which is in the error as `data`, and make the change again. `notes.change()`, `kept()`, `changesTo()` and your module\'s own data do that by themselves.', { find: 'changed meanwhile version', see: ['notes.change', 'kept', 'changesTo'] }),
  fail('locked', 'The note is locked. Modules can\'t read or change it.', 'There is no way in, so leave it out. `note.locked` tells before you ask.', { find: 'pin encrypted' }),
  fail('read_only', 'The note belongs to someone else, and may only be read here. Or the block can\'t be changed.', 'Look at `note.permission` or `context().editable` first, and don\'t show what can\'t be done.', { find: 'shared view only' }),
  fail('reminders_off', 'The person has switched reminders off in Settings.', 'It comes when you send `reminder_at`. Nothing else of that call was saved, so do it again without the reminder, and say that Reminders is off.', { find: 'feature' }),
  fail('rate_limited', 'That was too much in a short time.', 'Wait a minute and try again, as `retrying()` does. Better ask for less: see [the limits](limits-calls).', { find: 'too many requests often quota 429', see: ['limits-calls', 'retrying', 'atMost'] }),
  fail('storage_full', 'The module has used up its storage.', 'Keep less, or delete what is old. See [the limits](limits-storage).', { find: 'space room quota', see: ['limits-storage', 'storage.delete'] }),
  fail('not_a_picture', 'The file isn\'t a picture that can be used.', 'PNG, JPEG, WebP and GIF can be. Let the file chooser show only those.', { find: 'file type image', see: ['uploads.add'] }),
  fail('too_big', 'The file is over 25 MB, or what is to be shared over 300 KB.', 'Make the picture smaller first, on a canvas. Share only what others need.', { find: 'size large', see: ['uploads.add', 'tip-pictures', 'limits-gallery'] }),
  fail('quota_full', 'The person\'s own storage on this server is full.', 'Only they can make room, under Settings, Storage. Say so.', { find: 'space room disk', see: ['uploads.add'] }),
  fail('gone', 'What was asked for isn\'t there any more.', 'With `uploads.again()`: the upload isn\'t known, so send the picture again. With the gallery: it isn\'t shared any more.', { find: 'missing deleted', see: ['uploads.again', 'changesTo', 'gallery.get'] }),
  fail('not_here', 'This can\'t be done in this place.', '`packages.offer()`, `gallery.share()` and `gallery.report()` work on a page only.', { find: 'place page', see: ['packages.offer', 'gallery.share'] }),
  fail('not_yours', 'Somebody else shared this.', 'Only who shared something can take it out of the gallery. `mine` says whether it was this person.', { find: 'gallery owner others', see: ['gallery.remove'] }),
  fail('busy', 'A window of the app that you opened is still open.', 'Switch your button off until the first one is answered.', { find: 'open already twice', see: ['packages.offer', 'gallery.share', 'permissions.ask'] }),
  fail('no_bar', 'There is no app bar here. Only a page has one.', 'You see this only when you ask for the bar with `request()`. `bar.set()` and the others do nothing where there is none, and `bar.here` tells.', { find: 'title toolbar', see: ['bar.set'] }),
  fail('unknown_method', 'The app doesn\'t know this command. It may be an older version.', 'Say that the app has to be reloaded or brought up to date. For a command that you wrote by hand in `request()`, look at its name.', { find: 'old version not supported', see: ['request'] }),
  fail('not_found', 'A note isn\'t there, or this person can\'t open it.', 'Only `notes.updateMany()` says this, in `failed`. Other commands say `http_404`.', { find: 'missing deleted 404', see: ['notes.updateMany'] }),
  fail('http_404', 'The note isn\'t there any more, or this person can\'t open it.', 'Take it off your list. When you keep ids of notes, expect this.', { find: 'not found missing deleted gone' }),
  fail('http_400', 'Something that you gave isn\'t right, such as a number that is too big.', '`error.message` says what, in English. It is a mistake in the code, so nothing to show to people.', { find: 'invalid parameter bad request' }),
  fail('-32600', 'The app itself found that what you gave isn\'t right.', 'As with `http_400`: read `error.message`, and put the code right. Like all codes it is a text: `error.code === \'-32600\'`.', { find: 'invalid parameter number' }),
  fail('http_…', 'The server answered with another problem. The number says which.', '`http_500` and up is trouble on the server: try again later, as `retrying()` does.', { find: 'server status 500 502 503', see: ['retrying'] }),
  fail('network', 'The server can\'t be reached.', 'Say that there is no connection, and try again later. The module\'s own data waits and is sent by itself.', { find: 'offline connection internet', see: ['retrying', 'pageLife'] }),
  fail('timeout', 'There was no answer in time: 30 seconds, or 10 minutes for a file.', 'It may have worked all the same. Look before you do it again.', { find: 'slow no answer waiting', see: ['request', 'uploads.again'] }),
  fail('no_module', 'The module was removed from the server.', 'The app closes it. There is nothing for you to do.', { find: 'uninstalled removed' }),
  fail('module_disabled', 'The module was switched off, by the person or for everyone.', 'The app closes it. There is nothing for you to do.', { find: 'turned off' }),
  fail('bad_package', 'The zip isn\'t a module that can be installed.', 'The window of the app says what is wrong, so your code never sees this.', { find: 'zip install invalid', see: ['packages.offer'] }),
  fail('consent_changed', 'There is a new version that asks for more than the person was shown.', 'The app reloads and asks again. Your code never sees this.', { find: 'permission update' }),
];

export default [
  {
    id: 'error-codes', kind: 'topic', title: 'All error codes', code: '', find: 'error failed exception list reasons problem',
    text: 'When a command fails, it throws a `NotesError`. Its `code` says why.',
    body: [
      'You need this only to do something about it. An error that you don\'t catch in something of `when` is told to the person by itself, and stands in the messages of the preview.',
      { code: "when.pressed('save', async () => {\n  try {\n    await notes.update(data.noteId, { content: data.text });\n  } catch (error) {\n    if (error.code === 'locked') toast('Unlock the note first');\n    else toast(trouble(error));\n  }\n});" },
      { table: { head: ['Codes', 'Means'], rows: CODES.map(({ code, id, text }) => [`[${code}](${id})`, text]) } },
    ],
    see: ['tip-errors', 'NotesError', 'trouble'],
  },
  ...CODES.map((one) => ({ see: ['error-codes'], ...one })),
];
