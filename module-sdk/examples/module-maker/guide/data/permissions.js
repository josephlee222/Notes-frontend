// What a module may be allowed to do: by permission, what it is for and what people read before they agree (src/modules/custom/words.js in the app).
// says: the words of the app's own window; they are in its language there, so the page shows them as a quote.
import { gives, need, no } from './tools.js';

const allow = (name, icon, title, text, says, body, more) => ({ id: `permission:${name}`, kind: 'field', code: name, title, icon, says, text, body, ...more, find: `permission allow consent ${more?.find || ''}` });

export default [
  {
    id: 'permission-how', kind: 'topic', title: 'Permission overview', code: '', find: 'consent allow ask security privacy trust',
    text: 'Before a module opens for the first time, the user sees its permissions and allows or denies them.',
    body: [
      'The module maker detects permissions from your components and code. "Details" shows which ones and why.',
      { list: [
        'Request only the permissions you need. Each one is a reason to deny access.',
        'If a new version needs more permissions, users are asked again.',
        'Users can revoke access in "Settings". Calls then fail with `consent_needed`.',
        'No permission lets a module open locked notes.',
      ] },
      { heading: 'No permission needed' },
      'Temporary variables, the text of the note block, `note().id`, messages, the app bar, and opening another page after a press.',
      { heading: 'Undetected permissions' },
      'Indirect calls, such as `request(\'notes.list\')` or `const { list } = notes`, aren\'t detected. Add the permission in "Details".',
    ],
    see: ['error:consent_needed', 'error:not_declared', 'field.permissions', 'tip-privacy'],
  },
  allow('notes.read', 'VisibilityOutlined', 'Read notes', "Reads the titles, text and labels of the user's notes and of notes shared with the user.", ['Read notes', 'See your notes and the notes shared with you, except locked ones'], ['Required for `notes.list()`, `notes.get()`, `note()`, `when.noteChange()` and the "Notes" component.', 'In a side panel or note menu, `context().note` contains the note ID without this permission.'], { find: 'see list get', see: ['notes.list', 'notes.get', 'note', 'parts.notes'] }),
  allow('notes.write', 'EditOutlined', 'Edit notes', 'Creates and edits notes. Note blocks need it to store variables in the note.', ['Edit notes', 'Create, edit and archive notes, and change labels, colour, pins and reminders. Text changes are saved in Version history'], ['Required for `notes.create()`, `notes.update()`, `notes.change()`, `notes.updateMany()`, `labels.rename()` and `block.update()`, and for variables stored per note.', "Modules can't delete notes. They can only archive them."], { find: 'edit create update delete change make archive', see: ['notes.create', 'notes.change', 'block.update'] }),
  allow('labels.read', 'LabelOutlined', 'Read labels', 'Reads the names of all labels.', ['Read labels', 'See the names of your labels'], ['Required for `labels.list()`. The labels of a note only need [notes.read](permission:notes.read).'], { find: 'tags see', see: ['labels.list'] }),
  allow('storage', 'Inventory2Outlined', 'Store data', 'Stores data on the server for each user.', ['Store data', 'Store its own settings and data on this server'], ['Required for variables stored per user (the default), `storage`, `kept()` and `when.newDay()`.', 'Only this module can read it, and only for the current user.'], { find: 'save settings keep', see: ['data-places', 'storage', 'when.newDay'] }),
  allow('uploads', 'AddPhotoAlternateOutlined', 'Upload images', 'Uploads images to the server.', ['Upload images', 'Add images to your files on this server. They count towards your storage'], ['Required for `uploads.add()`.'], { find: 'photo image file picture add', see: ['uploads.add'] }),
  allow('events', 'NotificationsNoneOutlined', 'Detect note changes', 'Detects note changes while the module is open.', ['Detect note changes', 'See which notes are created, changed or deleted while it is open'], ['Required for `when.notesChange()` and `notes.onChange()`, and for the "Notes" component. It reports which note changed, not its content.'], { find: 'notify listen know told change', see: ['when.notesChange'] }),
  allow('packages', 'ExtensionOutlined', 'Export modules', 'Exports modules that the module creates, as the module maker does.', ['Export modules', 'Export created modules. Asks before saving or installing'], ['Required for `packages.offer()`.'], { find: 'zip install hand over offer', see: ['packages.offer'] }),
  allow('gallery', 'GroupsOutlined', 'Use the gallery', 'Shows items that others shared in this module, and lets users share their own.', ['Use the gallery', 'Show items others share. Asks before sharing yours'], ['Required for all methods of [gallery](sharing).'], { find: 'share publish others', see: ['gallery', 'gallery.share'] }),
  allow('network', 'PublicOutlined', 'Connect to website', 'Exchanges data with a website, such as a weather service. Each website must be listed.', ['Connect to {host}', 'Exchange data with {host}, including anything the module can read'], ['Required for `fetch()` to another website and for images from there. Listed in [network](field.network), not with the other permissions. In the module maker, add websites in "Details › Websites".', 'Users are asked about each website, so add only those you need. The website must allow requests from any origin (CORS).'], { find: 'internet website fetch api host', see: ['field.network', 'sandbox'] }),
  allow('webhooks', 'WebhookOutlined', 'Notify server of changes', 'Notifies your server of note changes, even while nobody has the app open.', ['Notify {host} of changes', "Notify {host} of created, changed or deleted notes, even while the app is closed. Note content isn't sent"], ['Not available in the module maker. For modules built without it: see [Webhooks](outside-webhooks).'], { find: 'server hook tell notify change', see: ['outside-webhooks', 'field.webhook'] }),
  { id: 'permissions', kind: 'value', group: 'Optional permissions', code: 'permissions', text: 'Methods to check permissions and to request more later.', find: 'optional consent allow granted', body: ['For modules built without the module maker, with [optionalPermissions](field.optionalPermissions) in `module.json`. Module maker modules request all permissions when they open.'], example: "when.opens(() => {\n  if (permissions.has('notes.read')) part('notes').show();\n});", see: ['permissions.has', 'permissions.canAsk', 'permissions.ask', 'permissions.onChange'] },
  {
    id: 'permissions.has', group: 'Optional permissions', code: 'permissions.has(name)', find: 'allowed granted check',
    text: 'Returns whether a permission is granted.', params: [need('name', 'text', 'Permission name, such as `notes.read`')], gives: gives('yes/no'),
    example: "if (permissions.has('events')) notes.onChange(() => toast('Notes changed'));", see: ['permissions.canAsk'],
  },
  {
    id: 'permissions.canAsk', group: 'Optional permissions', code: 'permissions.canAsk(name)', find: 'optional possible',
    text: 'Returns whether a permission can be requested: it is optional, not granted yet, and the app supports requests.', params: [need('name', 'text', 'Permission name, such as `notes.read`')], gives: gives('yes/no'),
    body: ['Show the button only in this case, or if the permission is already granted.'],
    example: "when.opens(() => {\n  if (!permissions.canAsk('notes.read')) part('useNotes').hide();\n});", see: ['permissions.ask'],
  },
  {
    id: 'permissions.ask', group: 'Optional permissions', code: 'await permissions.ask(…names)', find: 'optional question allow request consent',
    text: 'Asks the user for optional permissions.', params: [need('…names', 'text', 'Permissions to request. Several are shown in one dialog.')], gives: gives('yes/no', 'Whether all of them are granted now'),
    body: ['The app asks in its own dialog. Explain on your page first what the permissions are for. If all are already granted, no dialog is shown.'],
    errors: [no('no_click', "The method wasn't called right after a user press."), no('not_declared', 'Not listed in `optionalPermissions`. Module maker modules have none.'), no('busy', 'An app dialog that the module opened is still open.'), no('unknown_method', "This version of the app doesn't support this method.")],
    example: "when.pressed('useNotes', async () => {\n  if (await permissions.ask('notes.read', 'labels.read')) data.found = (await notes.list()).total;\n});", see: ['permissions.canAsk', 'permission-how'],
  },
  {
    id: 'permissions.onChange', group: 'Optional permissions', code: 'permissions.onChange(fn)', find: 'taken back changed listen',
    text: 'Runs a function when a permission is granted or revoked.', params: [need('fn', 'function', 'Receives the names of all granted permissions.')], gives: gives('function', 'Removes the listener.'),
    example: "permissions.onChange((allowed) => {\n  if (!allowed.includes('notes.read')) part('notes').hide();\n});", see: ['permissions.has'],
  },
];
