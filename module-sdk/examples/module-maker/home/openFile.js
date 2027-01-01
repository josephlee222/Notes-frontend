// Opening a file again that was packed here. The project is in it as maker.json (sourceFile in model/generate.js), and its pictures as files beside that.
import { readZip } from '../../../zip.mjs';
import { FORMAT, tidy } from '../model/project.js';

const TYPES = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml' };
/** why: 'unreadable' (no zip and no JSON), 'foreign' (a module that wasn't made here, or without its project; `called` is its name), 'empty' (no module at all) or 'newer'. */
const wrong = (why, more) => Object.assign(new Error(`This file can't be opened: ${why}`), { why, ...more });

const text = (bytes) => new TextDecoder().decode(bytes);
function read(json, otherwise) {
  try {
    return JSON.parse(json);
  } catch {
    throw wrong(otherwise);
  }
}
function pictureOf(name, bytes) {
  const type = TYPES[name.split('.').pop().toLowerCase()];
  if (!type) return null;
  let all = '';
  for (let i = 0; i < bytes.length; i += 8192) all += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `data:${type};base64,${btoa(all)}`;
}

/** Something that could be a project: it says which format it has, and it has screens. */
const isProject = (raw) => typeof raw?.format === 'number' && !!raw.screens && typeof raw.screens === 'object';

/** The project in a file (Uint8Array), a zip or its maker.json alone: { project, missing: [names of pictures that aren't in it], packed: whether it was packed as the version it has }. Throws with `why`. */
export async function openFile(bytes) {
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  let files = new Map();
  if (isZip) {
    files = await readZip(bytes).catch(() => {
      throw wrong('unreadable');
    });
    // (Some put all of it in a folder when they zip a module again by hand.)
    const top = [...files.keys()].find((path) => /^[^/]+\/maker\.json$/.test(path))?.replace('maker.json', '');
    if (top && !files.has('maker.json')) files = new Map([...files].filter(([path]) => path.startsWith(top)).map(([path, body]) => [path.slice(top.length), body]));
  } else files.set('maker.json', bytes);

  const source = files.get('maker.json');
  if (!source) {
    const manifest = files.get('module.json');
    if (!manifest) throw wrong('empty');
    let name = '';
    try {
      name = String(JSON.parse(text(manifest)).name || '');
    } catch {
      // (Then it has no name to speak of.)
    }
    throw wrong('foreign', { called: name });
  }
  const raw = read(text(source), 'unreadable');
  if (typeof raw?.format === 'number' && raw.format > FORMAT) throw wrong('newer');
  if (!isProject(raw)) throw wrong(raw?.hostApi ? 'foreign' : 'empty', { called: typeof raw?.name === 'string' ? raw.name : '' });

  // maker.json has only the names of the pictures. (A project that was written down whole has them itself.)
  const missing = [];
  const pictures = Array.isArray(raw.pictures)
    ? Object.fromEntries(
        raw.pictures.filter((name) => typeof name === 'string').flatMap((name) => {
          const body = files.get(`pictures/${name}`);
          const url = body && pictureOf(name, body);
          if (!url) missing.push(name);
          return url ? [[name, url]] : [];
        }),
      )
    : raw.pictures;
  try {
    const project = tidy({ ...raw, pictures });
    structuredClone(project.logic); // (Thousands of blocks in each other can't be drawn nor kept: nobody put those there by hand.)
    return { project, missing, packed: files.has('module.json') };
  } catch {
    throw wrong('unreadable');
  }
}
