// module.json, field by field (module-sdk/rules.mjs). The maker writes it; who looks into the package or writes one by hand needs to know what it says.
const field = (name, type, text, body, example, more) => ({ id: `field.${name}`, kind: 'field', code: name, type, text, body: [...[].concat(body || []), ...(example ? [{ code: example, kind: 'json' }] : [])], ...more, find: `module.json manifest ${more?.find || ''}` });

export default [
  {
    id: 'manifest', kind: 'topic', title: 'The file module.json', code: '', find: 'manifest metadata settings package',
    text: 'Says what the module is called, where it shows and what it may do. The maker writes it from what you set under Details.',
    body: [
      { code: '{\n  "id": "water",\n  "name": "Water",\n  "name_localized": { "ja": "水分補給" },\n  "version": "1.2.0",\n  "hostApi": 2,\n  "summary": "Counts your glasses",\n  "icon": "icon.svg",\n  "entry": "page.html",\n  "permissions": ["storage"],\n  "slots": [{ "type": "page", "entry": "page.html" }]\n}', kind: 'json' },
      'To see it for your module, look among the files in the package.',
    ],
    see: ['field.id', 'field.slots', 'field.permissions', 'try-and-pack'],
  },
  field('id', 'text', 'The name that the app knows the module by. Never change it: another id is another module, without the data of the first.', ['3 to 32 small letters, digits and dashes, beginning with a letter. Names of the app\'s own modules are taken, such as `tasks` and `calendar`.', 'In the app, its page is at `/m/<id>`.'], '"id": "water"', { find: 'identifier key unique' }),
  field('name', 'text', 'What people read in the menus and in Settings. Up to 60 letters.', ['For other languages see `name_localized`.'], '"name": "Water"', { find: 'title', see: ['field._localized'] }),
  field('summary', 'text', 'One line about it, up to 200 letters. It can be left out.', [], '"summary": "Counts your glasses"', { find: 'description about', see: ['field._localized'] }),
  field('version', 'text', 'Three numbers, such as `1.2.0`. A higher one is an update.', ['Raise the last one for something small, the middle one for something new, the first one when much is different. For the same version or a lower one the app asks first. An update can be taken back once.'], '"version": "1.2.0"', { find: 'update semver number' }),
  field('hostApi', 'number', 'Which version of the app\'s side it needs. The maker writes 2.', ['An app that is older doesn\'t install it. 2 is what `notes.updateMany`, `labels.rename`, `block.update`, `nested` and reminders need. Modules that say 1 keep working.'], '"hostApi": 2', { find: 'sdk version compatibility' }),
  field('author', 'text', 'Who made it. It can be left out, and only stands in the file.', [], '"author": "Ken"', { find: 'creator maker by' }),
  field('icon', 'file', 'An .svg, which is drawn in one colour like the icons of the app, or a .png, which is shown as it is.', [], '"icon": "icon.svg"', { find: 'picture logo' }),
  field('entry', 'file', 'The page that opens where a place doesn\'t name one of its own. Without it: `index.html`.', [], '"entry": "page.html"', { find: 'html start' }),
  field('permissions', 'list of texts', 'What it asks the person for.', ['`notes.read`, `notes.write`, `labels.read`, `storage`, `uploads`, `events`, `packages`, `gallery` and `webhooks`. See [what each allows](what-it-may).'], '"permissions": ["notes.read", "storage"]', { find: 'consent allow', see: ['permission-how'] }),
  field('optionalPermissions', 'list of texts', 'What it can do without, and asks for when somebody wants it.', ['All but `webhooks`, and none that is in `permissions` too. The module asks with `permissions.ask()`. The maker doesn\'t set this.'], '"optionalPermissions": ["notes.read", "labels.read"]', { find: 'consent allow later', see: ['permissions.ask'] }),
  field('slots', 'list of things', 'Where it shows, 1 to 20 places. Each may have a page of its own in `entry`.', [
    { table: { head: ['In it', 'What it is'], rows: [
      ['`type`', '`page`, `codeblock`, `panel` or `note_action`. `settings` and `command` are known, but don\'t show anywhere yet.'],
      ['`title`', 'What it is called in the menu, up to 40 letters. A panel and a menu action need one.'],
      ['`language`', 'For a block: the word behind the three backticks. Small letters, digits and dashes.'],
      ['`template`', 'For a block: the text that a new one begins with, up to 2,000 letters. Don\'t leave it empty: the app doesn\'t start a block that has no text.'],
      ['`entry`', 'The page that opens there.'],
    ] } },
  ], '"slots": [\n  { "type": "page", "entry": "page.html" },\n  { "type": "panel", "title": "Water", "entry": "panel.html" }\n]', { find: 'places page panel codeblock note_action', see: ['places.page', 'places.block', 'places.panel', 'places.action'] }),
  field('network', 'list of texts', 'The websites that it may connect to and show pictures from, 10 at most.', ['With https, and without a path. People are asked about each.'], '"network": ["https://api.example.com"]', { find: 'website host fetch api internet csp', see: ['permission:network'] }),
  field('webhook', 'object', 'A server of yours that is told when notes change. It needs the permission `webhooks`.', ['The maker can\'t set this.'], '"webhook": { "url": "https://hooks.example.com/notes", "include": "ids" }', { find: 'server', see: ['outside-webhooks'] }),
  field('_localized', 'object', 'The same text in other languages: `name_localized`, `summary_localized`, and `title_localized` and `template_localized` in a place.', ['By language: `ja`, `zh-Hans`, `zh-Hant`, `en` or any other. The text without it is for everyone else. The maker fills this in from the page Words.'], '"name_localized": { "ja": "水分補給", "zh-Hans": "喝水" }', { title: '…_localized', find: 'translation language i18n japanese chinese', see: ['tip-languages'] }),
];
