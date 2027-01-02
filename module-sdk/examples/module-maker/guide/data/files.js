// Pictures, files and packages (notes-sdk.js).
import { gives, inside, need, no, p } from './tools.js';

const CLICK = no('no_click', "The method wasn't called right after a user press.");
const OLD = no('unknown_method', "This version of the app doesn't support this method.");

export default [
  { id: 'uploads', kind: 'value', group: 'Images', code: 'uploads', text: "Uploads images to the user's files.", find: 'image photo file upload picture', example: "when.opens(() => {\n  const add = async (e) => (data.photo = (await uploads.add(e.target.files[0])).url);\n  part('area').node.append(el('input', { type: 'file', accept: 'image/*', onchange: add }));\n});", see: ['uploads.add', 'uploads.again', 'tip-pictures'] },
  {
    id: 'uploads.add', group: 'Images', code: 'await uploads.add(file, options)', permission: 'uploads', server: true, find: 'picture image photo upload file camera choose send save',
    text: "Uploads an image to the user's files, like the images in their notes.",
    params: [
      need('file', 'Blob', 'PNG, JPEG, WebP or GIF image from a file input or canvas element, up to 25 MB'),
      ...inside('options', p('name', 'text', 'File name', 'file.name'), p('id', 'text', 'Custom ID for `uploads.again`, in case the user leaves the page. Up to 64 characters.')),
    ],
    gives: gives('object', '', [p('url', 'text', 'Image URL'), p('width', 'number', 'In pixels'), p('height', 'number', 'In pixels'), p('size', 'number', 'In bytes'), p('mime_type', 'text', 'MIME type, such as `image/webp`'), p('id', 'text', 'File ID')]),
    body: [
      'Store the `url` in a variable or a note. Unused files are deleted after a while.',
      { list: [
        'Add `?w=320` or `?w=960` to the URL for a smaller version that loads faster.',
        'Large photos are compressed first, unless the user turned off "Compress photos".',
        "Images count towards the user's storage.",
      ] },
    ],
    errors: [no('not_a_picture', "The file isn't a PNG, JPEG, WebP or GIF image."), no('too_big', 'The file is over 25 MB.'), no('quota_full', "The user's storage is full."), OLD],
    example: "when.opens(() => {\n  const input = el('input', { type: 'file', accept: 'image/*', onchange: add });\n  part('area').node.append(input);\n});\nasync function add(e) {\n  const { url } = await uploads.add(e.target.files[0]);\n  data.photos.push({ url: `${url}?w=960` });\n}",
    see: ['uploads.again', 'parts.picture', 'tip-pictures'],
  },
  {
    id: 'uploads.again', group: 'Images', code: 'await uploads.again(id)', permission: 'uploads', find: 'resume continue upload interrupted left page',
    text: 'Returns the result of an upload that was running when the user left the page.',
    params: [need('id', 'text', '`id` passed to `uploads.add`')],
    gives: gives('object', 'Same as `uploads.add()`, once the upload is complete'),
    body: ["Uploads continue when the user leaves the page, but the result isn't delivered. Store the ID in a variable until you have the URL."],
    errors: [no('gone', 'The upload no longer exists: the app was closed or reloaded, or this is another device.'), OLD],
    example: "when.opens(async () => {\n  if (!data.sending) return;\n  const late = await uploads.again(data.sending).catch(() => null);\n  if (late) data.photos.push({ url: late.url });\n  data.sending = '';\n});",
    see: ['uploads.add'],
  },
  {
    id: 'ui.saveFile', group: 'Images', code: 'await ui.saveFile(blob, name)', find: 'download export image png canvas save share photo picture keep',
    text: 'Lets the user save or share an image.',
    params: [need('blob', 'Blob', 'PNG, JPEG or WebP image'), need('name', 'text', 'File name, such as `Board.png`. The extension is corrected automatically.')],
    gives: gives('object', '', [p('saved', 'yes/no', '`false` if cancelled'), p('shared', 'yes/no', '`true` if the user chose where to send it, such as on iPhone. This may be a chat, so don\'t show "Saved".')]),
    body: ["No permission needed. Only works right after a press, one image per press. Other files can't be saved: add text to a note, or copy it with `copyText()`."],
    errors: [CLICK, no('-32600', "The file isn't a PNG, JPEG or WebP image.")],
    example: "when.pressed('save', async () => {\n  const canvas = el('canvas', { width: 200, height: 200 });\n  const pen = canvas.getContext('2d');\n  pen.fillStyle = 'gold';\n  pen.fillRect(0, 0, 200, 200);\n  const picture = await new Promise((done) => canvas.toBlob(done));\n  await ui.saveFile(picture, 'Gold.png');\n});",
    see: ['copyText', 'notes.create'],
  },
  { id: 'packages', kind: 'value', group: 'Modules', code: 'packages', only: ['page'], text: 'Exports modules created by your module.', find: 'zip install module package pack export', example: "when.pressed('share', async () => {\n  const { saved } = await packages.offer(await makeZip());\n  if (saved) toast('Saved');\n});", given: ['makeZip'], see: ['packages.offer'] },
  {
    id: 'packages.offer', group: 'Modules', code: 'await packages.offer(zip, options)', permission: 'packages', only: ['page'], server: true, find: 'zip install export save module share pack ask admin request',
    text: 'Opens a dialog to save or install a module package, or request it from an admin.',
    params: [need('zip', 'Blob', 'Module package, up to 10 MB'), ...inside('options', p('name', 'text', 'File name, such as `water-1.3.0.zip`', 'zip.name'))],
    gives: gives('object', 'Returned once the dialog is closed.', [p('saved', 'yes/no', 'Whether the package was saved'), p('installed', 'text', 'Version the user installed as an admin, or `null`'), p('asked', 'text', 'Version requested from an admin, or `null`. Missing in older app versions.')]),
    body: ["The app's dialog shows the contents of the package and any errors. The module itself can't save or install anything."],
    errors: [CLICK, no('not_here', 'Works only on a page, and not in the preview.'), no('busy', 'The dialog for another package is still open.'), no('-32600', "The file isn't a zip file, or is over 10 MB."), OLD],
    example: "when.pressed('share', async () => {\n  const { saved, installed, asked } = await packages.offer(await makeZip(), { name: 'water-1.3.0.zip' });\n  if (installed) toast('Installed');\n  else if (asked) toast('Requested');\n  else if (saved) toast('Saved');\n});",
    given: ['makeZip'],
    see: ['packages.asked', 'permission:packages'],
  },
  {
    id: 'packages.asked', group: 'Modules', code: 'await packages.asked()', permission: 'packages', server: true, find: 'admin install request answer waiting declined',
    text: "Returns the user's install requests from your module, with their status.",
    gives: gives('list', 'Newest first. Each item has:', [
      p('id', 'text', 'Module `id`'),
      p('name', 'text', 'Module name'),
      p('version', 'text', 'Requested version'),
      p('state', 'text', '`waiting`, `installed` or `declined`'),
      p('answer', 'text', "Admin's reply, or empty text"),
      p('asked_at', 'text', 'Time of the request'),
      p('decided_at', 'text', 'Time of the decision, or `null`'),
    ]),
    body: ['Call it when the page opens, not on a timer. Always empty in the preview.'],
    errors: [OLD],
    example: "when.opens(async () => {\n  const list = await packages.asked().catch(() => []);\n  data.waiting = list.filter((one) => one.state === 'waiting').map((one) => one.name);\n});",
    see: ['packages.offer'],
  },
];
