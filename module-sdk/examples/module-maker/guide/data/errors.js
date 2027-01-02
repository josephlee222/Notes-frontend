// The codes of errors: when each comes, and what to do. by: the methods that it can come from.
const fail = (code, text, what, more) => ({ id: `error:${code}`, kind: 'field', code, text, body: [what], group: 'Error codes', ...more, find: `error failed wrong ${more?.find || ''}` });

const CODES = [
  fail('consent_needed', "The user hasn't granted this permission, or has revoked it.", 'Users are asked before the module first opens, and can change this in "Settings". Explain what the permission is for, and continue without it. `error.data.permission` is its name.', { find: 'permission denied allow' }),
  fail('not_declared', "The module doesn't declare this permission.", 'The module maker detects permissions from your code. If it can\'t, as with `request()`, add the permission in "Details". Without the module maker, add it to `module.json`.', { find: 'permission module.json' }),
  fail('no_click', 'Works only right after a user press.', 'Call it early in `when.pressed()`: waiting before the call uses up the allowed time. `ui.openNote()` and `ui.navigate()` allow 20 seconds.', { find: 'press gesture activation click', see: ['ui.openNote', 'ui.saveFile', 'packages.offer', 'permissions.ask'] }),
  fail('conflict', 'Another user or device changed it at the same time.', 'Repeat the change on the newer version, which is in `data` of the error. `notes.change()`, `kept()`, `changesTo()` and the variables of the module do this automatically.', { find: 'changed meanwhile version', see: ['notes.change', 'kept', 'changesTo'] }),
  fail('locked', "The note is locked. Modules can't read or edit it.", "Modules can't unlock notes, so skip this note. Check `note.locked` before the call.", { find: 'pin encrypted' }),
  fail('read_only', "The note is view only, or the note block can't be edited.", "Check `note.permission` or `context().editable` first, and hide actions that aren't available.", { find: 'shared view only' }),
  fail('reminders_off', 'The user has turned off "Reminders" in "Settings".', 'Occurs when `reminder_at` is sent. Nothing from the call was saved: repeat it without the reminder, and tell the user that "Reminders" is off.', { find: 'feature' }),
  fail('rate_limited', 'Too many requests in a short time.', 'Wait a minute and try again, as `retrying()` does. To send fewer requests, see [Request limits](limits-calls).', { find: 'too many requests often quota 429', see: ['limits-calls', 'retrying', 'atMost'] }),
  fail('storage_full', "The module's storage is full.", 'Store less, or delete old data. See [Storage limits](limits-storage).', { find: 'space room quota kept', see: ['limits-storage', 'storage.delete'] }),
  fail('not_a_picture', "The file isn't a supported image.", 'PNG, JPEG, WebP and GIF are supported. Limit the file chooser to these types.', { find: 'file type image', see: ['uploads.add'] }),
  fail('too_big', 'The file is over 25 MB, or the shared content over 300 KB.', 'Resize the image with a canvas element first. Share only what others need.', { find: 'size large', see: ['uploads.add', 'tip-pictures', 'limits-gallery'] }),
  fail('quota_full', "The user's storage on this server is full.", 'Tell the user to free up space in "Settings › Storage". Modules can\'t do this.', { find: 'space room disk', see: ['uploads.add'] }),
  fail('gone', 'The requested item no longer exists.', 'With `uploads.again()`: upload the image again. In the gallery: the item is no longer shared.', { find: 'missing deleted', see: ['uploads.again', 'changesTo', 'gallery.get'] }),
  fail('not_here', 'Not available in this placement.', '`packages.offer()`, `gallery.share()` and `gallery.report()` work only on a page.', { find: 'place page', see: ['packages.offer', 'gallery.share'] }),
  fail('not_yours', 'Another user shared this item.', 'Only the user who shared an item can remove it. `mine` shows whether that is the current user.', { find: 'gallery owner others', see: ['gallery.remove'] }),
  fail('busy', 'An app dialog that the module opened is still open.', 'Disable the button until the first dialog is answered.', { find: 'open already twice', see: ['packages.offer', 'gallery.share', 'permissions.ask'] }),
  fail('no_bar', 'There is no app bar here. Only pages have one.', 'Occurs only with `request()`. Without an app bar, `bar.set()` and the other methods do nothing. Check `bar.here`.', { find: 'title toolbar', see: ['bar.set'] }),
  fail('unknown_method', "The app doesn't support this method. It may be an older version.", 'Tell the user to reload or update the app. With `request()`, check the method name.', { find: 'old version not supported', see: ['request'] }),
  fail('not_found', "The note doesn't exist, or the user can't open it.", 'Returned only by `notes.updateMany()`, in `failed`. Other methods fail with `http_404`.', { find: 'missing deleted 404', see: ['notes.updateMany'] }),
  fail('http_404', "The note no longer exists, or the user can't open it.", 'Remove the note from your list. Expect this error if you store note IDs.', { find: 'not found missing deleted gone' }),
  fail('http_400', 'Invalid value, such as a number that is too large.', "`error.message` is the reason in English. This is an error in the code, so don't show it to users.", { find: 'invalid parameter bad request' }),
  fail('-32600', 'Invalid value, rejected by the app itself.', "As with `http_400`, read `error.message` and fix the code. Like all error codes, it is text: `error.code === '-32600'`.", { find: 'invalid parameter number' }),
  fail('http_…', 'Another server error. The number is the HTTP status.', '`http_500` and above are server problems. Try again later, as `retrying()` does.', { find: 'server status 500 502 503', see: ['retrying'] }),
  fail('network', 'The server can\'t be reached.', 'Tell the user that there is no connection, and try again later. The variables of the module are sent automatically.', { find: 'offline connection internet', see: ['retrying', 'pageLife'] }),
  fail('timeout', 'No response within 30 seconds, or 10 minutes for a file.', 'The call may have succeeded anyway. Check before you repeat it.', { find: 'slow no answer waiting', see: ['request', 'uploads.again'] }),
  fail('no_module', 'The module was removed from the server.', 'The app closes the module. No action needed.', { find: 'uninstalled removed' }),
  fail('module_disabled', 'The module was turned off, by the user or for all users.', 'The app closes the module. No action needed.', { find: 'turned off' }),
  fail('bad_package', "The package isn't a valid module.", "The app's dialog shows the reason. Your code never receives this error.", { find: 'zip install invalid', see: ['packages.offer'] }),
  fail('consent_changed', 'A new version needs more permissions than the user was shown.', 'The app reloads and asks again. Your code never receives this error.', { find: 'permission update' }),
];

export default [
  {
    id: 'error-codes', kind: 'topic', title: 'All error codes', code: '', find: 'error failed exception list reasons problem',
    text: 'When a call fails, it throws a `NotesError`. Its `code` is the reason.',
    body: [
      'Catch an error only to handle it. Other errors in `when` are shown to the user automatically and logged to the console of the preview.',
      { code: "when.pressed('save', async () => {\n  try {\n    await notes.update(data.noteId, { content: data.text });\n  } catch (error) {\n    if (error.code === 'locked') toast('Unlock the note first');\n    else toast(trouble(error));\n  }\n});" },
      { table: { head: ['Error codes', 'Meaning'], rows: CODES.map(({ code, id, text }) => [`[${code}](${id})`, text]) } },
    ],
    see: ['tip-errors', 'NotesError', 'trouble'],
  },
  ...CODES.map((one) => ({ see: ['error-codes'], ...one })),
];
