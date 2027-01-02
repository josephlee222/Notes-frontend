// module.json, field by field (module-sdk/rules.mjs). The maker writes it; who looks into the package or writes one by hand needs to know what it says.
const field = (name, type, text, body, example, more) => ({ id: `field.${name}`, kind: 'field', code: name, type, text, body: [...[].concat(body || []), ...(example ? [{ code: example, kind: 'json' }] : [])], ...more, find: `module.json manifest ${more?.find || ''}` });

export default [
  {
    id: 'manifest', kind: 'topic', title: 'module.json file', code: '', find: 'manifest metadata settings package pack file',
    text: 'Defines the name, placement and permissions of a module. The module maker generates it from "Details".',
    body: [
      { code: '{\n  "id": "water",\n  "name": "Water",\n  "name_localized": { "ja": "水分補給" },\n  "version": "1.2.0",\n  "hostApi": 2,\n  "summary": "Tracks daily water intake",\n  "icon": "icon.svg",\n  "entry": "page.html",\n  "permissions": ["storage"],\n  "slots": [{ "type": "page", "entry": "page.html" }]\n}', kind: 'json' },
      'To view this file, open the exported package.',
    ],
    see: ['field.id', 'field.slots', 'field.permissions', 'try-and-pack'],
  },
  field('id', 'text', "Identifies the module in the app. Don't change it: a new ID creates a new module without data.", ['3–32 lowercase letters, digits or hyphens, starting with a letter. IDs of built-in modules are reserved, such as `tasks` and `calendar`.', 'Page URL in the app: `/m/<id>`.'], '"id": "water"', { find: 'identifier key unique' }),
  field('name', 'text', 'Name shown in menus and "Settings", up to 60 characters.', ['Other languages: `name_localized`.'], '"name": "Water"', { find: 'title', see: ['field._localized'] }),
  field('summary', 'text', 'Description of the module, up to 200 characters. Optional.', [], '"summary": "Tracks daily water intake"', { find: 'description about', see: ['field._localized'] }),
  field('version', 'text', 'Three numbers, such as `1.2.0`. A higher version is an update.', ['Increase the last number for a bug fix, the middle one for a new feature, the first one for a major change. The app asks before installing the same or a lower version. An update can be undone once.'], '"version": "1.2.0"', { find: 'update semver number' }),
  field('hostApi', 'number', 'Required version of the module API. The module maker sets 2.', ["Older apps can't install the module. `notes.updateMany`, `labels.rename`, `block.update`, `nested` and reminders require 2. Modules with 1 still work."], '"hostApi": 2', { find: 'sdk version compatibility' }),
  field('author', 'text', 'Author of the module. Optional, only stored in this file.', [], '"author": "Ken"', { find: 'creator maker by' }),
  field('icon', 'file', "Icon as .svg (one colour, like the app's icons) or .png (unchanged).", [], '"icon": "icon.svg"', { find: 'picture logo' }),
  field('entry', 'file', 'Page for placements without their own page. Default: `index.html`.', [], '"entry": "page.html"', { find: 'html start' }),
  field('permissions', 'list of texts', 'Permissions requested from the user.', ['`notes.read`, `notes.write`, `labels.read`, `storage`, `uploads`, `events`, `packages`, `gallery` and `webhooks`. See [Permissions](what-it-may).'], '"permissions": ["notes.read", "storage"]', { find: 'consent allow', see: ['permission-how'] }),
  field('optionalPermissions', 'list of texts', 'Optional permissions, requested only when needed.', ['All except `webhooks` and those in `permissions`. Request them with `permissions.ask()`. Not available in the module maker.'], '"optionalPermissions": ["notes.read", "labels.read"]', { find: 'consent allow later', see: ['permissions.ask'] }),
  field('slots', 'list of objects', 'Placements of the module, 1 to 20. Each can have its own page in `entry`.', [
    { table: { head: ['Field', 'Description'], rows: [
      ['`type`', '`page`, `codeblock`, `panel` or `note_action`. `settings` and `command` are valid, but not shown yet.'],
      ['`title`', 'Menu title, up to 40 characters. Required for side panels and note menus.'],
      ['`language`', 'Note blocks only: block name after the three backticks. Lowercase letters, digits and hyphens.'],
      ['`template`', "Note blocks only: default content, up to 2,000 characters. Blocks without text don't start."],
      ['`entry`', 'Page to open'],
    ] } },
  ], '"slots": [\n  { "type": "page", "entry": "page.html" },\n  { "type": "panel", "title": "Water", "entry": "panel.html" }\n]', { find: 'places page panel codeblock note_action', see: ['places.page', 'places.block', 'places.panel', 'places.action'] }),
  field('network', 'list of texts', 'Websites that the module can connect to and load images from, up to 10.', ['URLs with https and without a path. Users are asked about each website.'], '"network": ["https://api.example.com"]', { find: 'website host fetch api internet csp', see: ['permission:network'] }),
  field('webhook', 'object', 'Your server, notified when notes change. Requires the permission `webhooks`.', ['Not available in the module maker.'], '"webhook": { "url": "https://hooks.example.com/notes", "include": "ids" }', { find: 'server', see: ['outside-webhooks'] }),
  field('_localized', 'object', 'Translations of a text: `name_localized`, `summary_localized`, and `title_localized` and `template_localized` in a placement.', ['By language: `ja`, `zh-Hans`, `zh-Hant`, `en` or any other. Other users see the original text. The module maker generates them from the "Translations" tab.'], '"name_localized": { "ja": "水分補給", "zh-Hans": "喝水" }', { title: '…_localized', find: 'translation language i18n japanese chinese words other languages', see: ['tip-languages'] }),
];
