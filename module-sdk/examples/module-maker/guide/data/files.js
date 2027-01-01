// Pictures, files and packages (notes-sdk.js).
import { gives, inside, need, no, p } from './tools.js';

const CLICK = no('no_click', 'The person didn\'t press anything shortly before.');
const OLD = no('unknown_method', 'This version of the app doesn\'t know it yet.');

export default [
  { id: 'uploads', kind: 'value', group: 'Pictures', code: 'uploads', text: 'Adds pictures to the person\'s files.', find: 'image photo file upload', example: "when.opens(() => {\n  const add = async (e) => (data.photo = (await uploads.add(e.target.files[0])).url);\n  part('area').node.append(el('input', { type: 'file', accept: 'image/*', onchange: add }));\n});", see: ['uploads.add', 'uploads.again', 'tip-pictures'] },
  {
    id: 'uploads.add', group: 'Pictures', code: 'await uploads.add(file, options)', permission: 'uploads', server: true, find: 'picture image photo upload file camera choose send save',
    text: 'Adds a picture to the person\'s files, as if it were in one of their notes.',
    params: [
      need('file', 'Blob', 'A PNG, JPEG, WebP or GIF picture of up to 25 MB: what a file field gave you, or what a canvas made.'),
      ...inside('options', p('name', 'text', 'What the file is called.', 'file.name'), p('id', 'text', 'A word of your own for it, up to 64 letters, to ask for it again when the page was left meanwhile. See `uploads.again`.')),
    ],
    gives: gives('object', '', [p('url', 'text', 'The address of the picture. Keep this.'), p('width', 'number', 'In pixels.'), p('height', 'number', 'In pixels.'), p('size', 'number', 'In bytes.'), p('mime_type', 'text', 'Such as `image/webp`.'), p('id', 'text', 'The id of the file.')]),
    body: [
      'Keep the `url` in your data or put it in a note. A file that nothing uses any more is deleted after a while, so there is nothing to clean up.',
      { list: [
        '`?w=320` or `?w=960` behind the address gives a small copy, which loads faster.',
        'A big photo is made smaller first, unless the person switched that off.',
        'It counts towards the person\'s storage.',
      ] },
    ],
    errors: [no('not_a_picture', 'It is something else than a PNG, JPEG, WebP or GIF picture.'), no('too_big', 'It is over 25 MB.'), no('quota_full', 'There is no room left for the person\'s files.'), OLD],
    example: "when.opens(() => {\n  const input = el('input', { type: 'file', accept: 'image/*', onchange: add });\n  part('area').node.append(input);\n});\nasync function add(e) {\n  const { url } = await uploads.add(e.target.files[0]);\n  data.photos.push({ url: `${url}?w=960` });\n}",
    see: ['uploads.again', 'parts.picture', 'tip-pictures'],
  },
  {
    id: 'uploads.again', group: 'Pictures', code: 'await uploads.again(id)', permission: 'uploads', find: 'resume continue upload interrupted left page',
    text: 'The answer to an upload that was still going when the page was left.',
    params: [need('id', 'text', 'The `id` that you gave to `uploads.add`.')],
    gives: gives('what uploads.add() gives', 'Once the upload is done.'),
    body: ['The app goes on with an upload when the person opens another page, but the answer then finds nobody. So keep the id in your data until you have the address.'],
    errors: [no('gone', 'The app doesn\'t know it: it was closed or reloaded meanwhile, or this is another device.'), OLD],
    example: "when.opens(async () => {\n  if (!data.sending) return;\n  const late = await uploads.again(data.sending).catch(() => null);\n  if (late) data.photos.push({ url: late.url });\n  data.sending = '';\n});",
    see: ['uploads.add'],
  },
  {
    id: 'ui.saveFile', group: 'Pictures', code: 'await ui.saveFile(blob, name)', find: 'download export image png canvas save share photo',
    text: 'Gives the person a picture that your module made, to keep on their device or to share.',
    params: [need('blob', 'Blob', 'A PNG, JPEG or WebP picture.'), need('name', 'text', 'What the file is called, such as `Board.png`. The ending is put right by itself.')],
    gives: gives('object', '', [p('saved', 'yes or no', '`false` when they chose nothing.'), p('shared', 'yes or no', '`true` when they chose where it goes, as on an iPhone. That may have been a chat, so don\'t say then that it was saved.')]),
    body: ['It needs no permission, but a press shortly before. One press saves one picture. Other files can\'t be saved from a module: put text in a note, or on the clipboard with `copyText()`.'],
    errors: [CLICK, no('-32600', 'It isn\'t a PNG, JPEG or WebP picture.')],
    example: "when.pressed('save', async () => {\n  const canvas = el('canvas', { width: 200, height: 200 });\n  const pen = canvas.getContext('2d');\n  pen.fillStyle = 'gold';\n  pen.fillRect(0, 0, 200, 200);\n  const picture = await new Promise((done) => canvas.toBlob(done));\n  await ui.saveFile(picture, 'Gold.png');\n});",
    see: ['copyText', 'notes.create'],
  },
  { id: 'packages', kind: 'value', group: 'Modules', code: 'packages', only: ['page'], text: 'For a module that makes modules, as this one does.', find: 'zip install module package', example: "when.pressed('share', async () => {\n  const { saved } = await packages.offer(await makeZip());\n  if (saved) toast('Saved');\n});", given: ['makeZip'], see: ['packages.offer'] },
  {
    id: 'packages.offer', group: 'Modules', code: 'await packages.offer(zip, options)', permission: 'packages', only: ['page'], server: true, find: 'zip install export save module share',
    text: 'Shows the person a module package, to save it, to install it or to ask an admin for it.',
    params: [need('zip', 'Blob', 'The package, up to 10 MB.'), ...inside('options', p('name', 'text', 'What the file is called, such as `water-1.3.0.zip`.', 'zip.name'))],
    gives: gives('object', 'Once they close the window.', [p('saved', 'yes or no', 'Whether they saved the zip.'), p('installed', 'text', 'The version that they installed as an admin, or `null`.'), p('asked', 'text', 'The version that they asked an admin for, or `null`. An older app leaves it out.')]),
    body: ['The app opens a window of its own, which says what the server found in the zip, or what is wrong with it. The module can\'t save or install anything itself.'],
    errors: [CLICK, no('not_here', 'Only a page can do this, and not in the preview.'), no('busy', 'The window for an earlier package is still open.'), no('-32600', 'It isn\'t a zip of up to 10 MB.'), OLD],
    example: "when.pressed('share', async () => {\n  const { saved, installed, asked } = await packages.offer(await makeZip(), { name: 'water-1.3.0.zip' });\n  if (installed) toast('Installed');\n  else if (asked) toast('Asked for');\n  else if (saved) toast('Saved');\n});",
    given: ['makeZip'],
    see: ['packages.asked', 'permission:packages'],
  },
  {
    id: 'packages.asked', group: 'Modules', code: 'await packages.asked()', permission: 'packages', server: true, find: 'admin install request answer waiting declined',
    text: 'What the person asked an admin to install through your module, and how that stands.',
    gives: gives('list', 'The newest first. Each is an object with:', [
      p('id', 'text', 'The `id` of the module.'),
      p('name', 'text', 'What it is called.'),
      p('version', 'text', 'The version that they asked for.'),
      p('state', 'text', '`waiting`, `installed` or `declined`.'),
      p('answer', 'text', 'What the admin wrote, or an empty text.'),
      p('asked_at', 'text', 'When they asked.'),
      p('decided_at', 'text', 'When the admin decided, or `null`.'),
    ]),
    body: ['Look when your page opens, not on a timer. In the preview nothing was asked for.'],
    errors: [OLD],
    example: "when.opens(async () => {\n  const list = await packages.asked().catch(() => []);\n  data.waiting = list.filter((one) => one.state === 'waiting').map((one) => one.name);\n});",
    see: ['packages.offer'],
  },
];
