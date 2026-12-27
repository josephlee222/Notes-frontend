// Import: an export of this app, Markdown and text files, an Obsidian vault or another folder of them, and Google Keep.
//
// Nothing that is here already is changed or added twice, so the same file can be imported again: after it was
// cancelled, or when pictures couldn't be uploaded the first time (those are then put in their places).
import { Api, api } from '../api';
import { MAX_UPLOAD_MB } from '../config';
import { t } from '../i18n';
import { getLabelPrefs, isPinned, LABEL_COLORS, setLabelPrefs } from '../labels';
import { encryptNote, getDek, hasLock } from '../lock';
import { readText } from '../lockedText';
import { addLabel, allNotes, createNotes, labelKey, LABEL_MAX, LABELS_MAX, untouched, updateNote, writable } from '../notes';
import { editedAt } from '../noteFields';
import { accountChanged, sessionEpoch } from '../session';
import { markdownFor } from '../uploads/queue';
import { decodeNames, decodeText } from './decode';
import { fetchFile } from './exportNotes';
import { baseName, splitName } from './fileNames';
import { besideKeep, fromKeep } from './keep';
import { swapOthers, swapOwn, swapUploads } from './links';
import { APP, INFO, LEFT_OUT } from './info';
import { fromMarkdown } from './noteFile';
import { readZip } from './zip';

const NOTE_MAX = 2_000_000; // characters the server takes
const NOTE_FILE = /\.(md|markdown|txt)$/i;
const ZIP = /\.zip$/i;
// Folders and files that systems and apps keep for themselves. (A note can be called ".NET": its file is one.)
const HIDDEN = /(^|\/)((\.[^/]*|__MACOSX)\/|\._|\.(?![^/]*\.(md|markdown|txt)$)|(Thumbs\.db|desktop\.ini)$)/i;
const UPLOADED = /(^|\/)images\/[\da-f-]{36}\.\w+$/i;
const BATCH = 50; // notes stored at a time
const AT_ONCE = 3; // notes worked on at a time: most of the wait is for their pictures

const PICTURE = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' };
const SOUND = { webm: 'audio/webm', ogg: 'audio/ogg', oga: 'audio/ogg', m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav' };
const VIDEO = /V_(VP|AV1|MPEG|THEORA)/; // a video in a WebM file, which can also be a recording (Notes-backend app/uploads.py)

const push = (map, key, value) => (map.get(key)?.push(value) ?? map.set(key, [value]));
const folderOf = (path) => path.slice(0, path.lastIndexOf('/') + 1);
const lower = (s) => s.normalize('NFC').toLowerCase();

// ---- What was picked ----

/** One zip file, or all the other files together: its files, and what they are to each other. info: what this app's
 *  export says in the folder `root`. */
function sourceOf(all, info, root) {
  const entries = all.filter((e) => !HIDDEN.test(e.name));
  const byPath = new Map(entries.map((e) => [lower(e.name), e]));
  const byBase = new Map([...entries].reverse().map((e) => [lower(baseName(e.name)), e]));
  const roots = [...new Set(entries.filter((e) => /(^|\/)files\/[^/]+$/.test(e.name)).map((e) => folderOf(e.name).replace(/files\/$/, '')))];
  const own = new Map(roots.map((root) => [root, new Map(entries.filter((e) => folderOf(e.name) === `${root}files/`).map((e) => [e.name.slice(root.length), e]))]));
  return {
    entries,
    vault: all.some((e) => /(^|\/)\.obsidian\//.test(e.name)),
    /** The files next to a note of an export of this app, by the paths its links have. */
    filesOf: (path) => own.get(folderOf(path)) || own.get(folderOf(path).replace(/[^/]+\/$/, '')) || new Map(),
    /** Whether it is a file from a note, whatever its ending: in the web app's exports, and in the server's. */
    isUpload: (path) => (info && folderOf(path) === `${root}files/`) || UPLOADED.test(path),
    /** Where an export says that a file was before. */
    before: (entry) => info?.files?.[entry.name.slice(entry.name.search(/files\/[^/]+$/))],
    /** The file a link in the note at `path` leads to. nearest: Obsidian also finds it anywhere, by its name. */
    find(path, link, nearest) {
      const steps = [];
      for (const step of `${link[0] === '/' ? '' : folderOf(path)}${link}`.split('/')) {
        if (step === '..') steps.pop();
        else if (step && step !== '.') steps.push(step);
      }
      const entry = byPath.get(lower(steps.join('/'))) || byPath.get(lower(link)) || (nearest && !link.includes('/') && byBase.get(lower(link)));
      return entry && !NOTE_FILE.test(entry.name) ? entry : null;
    },
    image: (name) => byPath.get(`images/${lower(name)}`), // the server's own export
  };
}

const readInfo = async (entry) => {
  try {
    const info = JSON.parse(decodeText(await entry.bytes()));
    return info?.app === APP ? info : null;
  } catch {
    return null;
  }
};

// The files in a zip file. One that holds only other zip files stands for what is in those: Notion's exports are that way.
async function unzip(file, report, inside = false) {
  try {
    const entries = await readZip(file, decodeNames);
    if (entries.damaged) report.unreadable.push(file.name);
    entries.forEach((e) => (e.name = e.name.normalize('NFC')));
    if (inside || !entries.length || !entries.every((e) => ZIP.test(e.name))) return entries;
    let all = [];
    for (const e of entries) all = all.concat(await unzip(new File([await e.bytes()], e.name), report, true));
    return all;
  } catch {
    report.unreadable.push(file.name);
    return [];
  }
}

async function open(files, report) {
  const sources = [];
  const loose = [];
  for (const f of files) {
    const name = (f.webkitRelativePath || f.name).normalize('NFC');
    // (A zip file in a folder belongs to one of the notes there.)
    if (ZIP.test(name) && !f.webkitRelativePath) sources.push(await unzip(f, report));
    else loose.push({ name, size: f.size, date: new Date(f.lastModified), bytes: async () => new Uint8Array(await f.arrayBuffer()) });
  }
  if (loose.length) sources.push(loose);
  return Promise.all(
    sources.map(async (entries) => {
      // (The one at the top: a note can have a file of that name.)
      const [at] = entries.filter((e) => baseName(e.name) === INFO).sort((a, b) => a.name.length - b.name.length);
      const info = at && (await readInfo(at));
      if (!info) return { ...sourceOf(entries), info };
      const root = folderOf(at.name);
      return { ...sourceOf(entries.filter((e) => ![root + INFO, root + LEFT_OUT].includes(e.name)), info, root), info };
    }),
  );
}

// ---- Their notes ----

// The notes in a source: { path, id, note, text(swap) }. swap(entry) gives what an upload answered for a file, or null;
// text() is the note's text with that in its links.
async function notesIn(source, report, signal) {
  const read = [];
  for (const entry of source.entries) {
    if (signal.aborted) break;
    const keep = /\.json$/i.test(entry.name);
    const large = entry.size > NOTE_MAX * 4; // more than the longest note takes in any encoding
    if (!(keep ? !large : NOTE_FILE.test(entry.name)) || source.isUpload(entry.name) || besideKeep(entry.name)) continue;
    entry.used = !keep;
    try {
      const text = large || decodeText(await entry.bytes());
      if (large) report.tooLong.push(entry.name);
      else if (keep) {
        const note = fromKeep(text);
        if (note) read.push({ entry, keep: note });
      } else if (text.includes('\0')) report.unreadable.push(entry.name);
      else read.push({ entry, raw: text });
    } catch {
      report.unreadable.push(entry.name);
    }
  }
  // Obsidian names notes by their files, and so do the links between them.
  const linked = new Set(read.flatMap(({ raw }) => (raw ? [...raw.matchAll(/\[\[([^\]\n|#]+)/g)].map((m) => lower(baseName(m[1].trim()))) : [])));
  return read.flatMap(({ entry, raw, keep }) => {
    entry.used = true; // (JSON files that aren't Keep's are left out)
    const path = entry.name;
    if (keep) {
      report.trashed += keep.trashed;
      const files = keep.files.map((f) => source.find(path, f) || source.entries.find((e) => splitName(e.name)[0] === folderOf(path) + splitName(f)[0] && !/\.(json|html)$/.test(e.name))).filter(Boolean);
      const text = (swap) => [keep.note.content, ...files.map((e) => ((res) => res && markdownFor(res, { name: baseName(e.name) }))(swap(e)))].filter(Boolean).join('\n\n');
      return keep.trashed ? [] : [{ path, id: null, note: keep.note, text }];
    }
    const { note, id, ours } = fromMarkdown(raw, { path, date: entry.date, byName: source.vault || linked.has(lower(splitName(baseName(path))[0])) });
    if (note.content.length > NOTE_MAX) {
      report.tooLong.push(path);
      return [];
    }
    if (note.tags.length > LABELS_MAX || note.tags.some((l) => l.length > LABEL_MAX)) {
      report.labels.push(note.title || path);
      note.tags = note.tags.filter((l) => l.length <= LABEL_MAX).slice(0, LABELS_MAX);
    }
    const files = ours ? source.filesOf(path) : null;
    const text = (swap) => {
      let out = ours ? swapOwn(note.content, files, (f) => swap(files.get(f))?.url) : note.content;
      out = swapUploads(out, (name) => (source.image(name) ? swap(source.image(name))?.url : null));
      return swapOthers(out, (link) => {
        const file = source.find(path, link, !ours);
        return file && swap(file);
      });
    };
    return [{ path, id, note, text }];
  });
}

// ---- What is here already ----

const textKey = (title, content) => `${(title || '').normalize('NFC')}\n${content || ''}`;
// mask(text): with what its files are called instead of their addresses, as in the texts that take() gets.
async function notesHere(mask) {
  const byId = new Map();
  const byText = new Map();
  for (const n of await allNotes()) {
    if (n.deleted || untouched(n)) continue;
    const text = await readText(n);
    byId.set(n.id, !!text);
    if (text) push(byText, textKey(text.title, mask(text.content)), n);
  }
  return {
    /** A locked note that can't be compared now. */
    closed: (id) => byId.get(id) === false,
    /** The note here with this title and one of these (masked) texts, preferably the one with this id. Each is found once: two
     *  notes that are the same are two notes. */
    take(id, title, contents) {
      for (const content of contents) {
        const list = byText.get(textKey(title, content));
        if (list?.length) return { content, note: list.splice(Math.max(0, list.findIndex((n) => n.id === id)), 1)[0] };
      }
      return null;
    },
  };
}

// ---- Their files ----

async function uploader(report, signal) {
  const list = (navigator.onLine && (await api('/api/uploads').catch(() => null))?.images) || [];
  const mine = new Map(list.map((u) => [u.filename, u]));
  const like = (size, name) => `${size} ${(name || '').normalize('NFC')}`;
  const alike = new Map(list.map((u) => [like(u.size, u.original_name), u]));
  const sent = new Map();
  let refused = null; // why no other file will get through either
  const upload = async (entry) => {
    const name = baseName(entry.name);
    const end = splitName(name)[1].slice(1).toLowerCase();
    try {
      if (refused) throw refused;
      if (entry.size > MAX_UPLOAD_MB * 1024 * 1024) throw new Error(t('Files can be up to {size} MB', { size: MAX_UPLOAD_MB }));
      const data = await entry.bytes().catch(() => null);
      if (!data) return void report.unreadable.push(entry.name);
      const media = PICTURE[end] || (end === 'webm' && VIDEO.test(String.fromCharCode(...data.subarray(0, 4096))) ? null : SOUND[end]);
      const res = await Api.upload(new File([data], name, { type: media || '' }), media ? undefined : 'file', null, signal);
      report.files++;
      return res;
    } catch (e) {
      if (signal.aborted) throw e;
      if (e.status === 0 || e.message === t('Your storage is full')) refused = e;
      report.noFile.push(entry.name);
      report.noFileWhy ||= e.message;
      return null;
    }
  };
  // Two files can have the same name and size: before a new note gets the one that is there, they are compared.
  const there = async (entry) => {
    const file = alike.get(like(entry.size, baseName(entry.name)));
    if (!file) return null;
    const a = new Uint8Array(await (await fetchFile(file.url, signal)).arrayBuffer());
    const b = await entry.bytes();
    return a.length === b.length && a.every((byte, i) => byte === b[i]) ? file : null;
  };
  const exported = (before) => mine.get(baseName(before || ''));
  const masked = (file) => `<${like(file.size, file.original_name)}>`;
  return {
    mask: (text) => swapUploads(text || '', (name) => (mine.has(name) ? masked(mine.get(name)) : null)),
    /** The file as it seems to be on the server already: this account's, from where it was exported or an earlier import.
     *  Its address is masked: there can be several of the same name and size, copies in two folders for one. */
    known(entry, before) {
      const file = exported(before) || alike.get(like(entry.size, baseName(entry.name)));
      return file ? { ...file, url: masked(file) } : null;
    },
    async get(entry, before) {
      if (!sent.has(entry)) sent.set(entry, exported(before) || there(entry).catch(() => null).then((file) => file || upload(entry)));
      return sent.get(entry);
    },
  };
}

// ---- All of it ----

/** Imports these files. Resolves to what became of them, also when it was cancelled (signal) or something went wrong.
 *  unlock(): asks for the PIN, when there are locked notes among them and this account has a lock. Without it those stay
 *  out: they may be here already, which can't be seen, and a readable copy of one would go to the server. */
export async function importNotes(files, { signal, onProgress = () => {}, unlock = () => {} }) {
  const report = { notes: 0, files: 0, here: 0, closed: 0, locked: 0, opened: 0, trashed: 0, unreadable: [], tooLong: [], labels: [], noFile: [], noFileWhy: '', other: [], left: 0, cancelled: false, error: '' };
  const epoch = sessionEpoch();
  const sources = [];
  const items = [];
  let waiting = [];
  const store = async () => {
    const batch = waiting;
    waiting = [];
    if (!batch.length || epoch !== sessionEpoch() || accountChanged()) return;
    await createNotes(batch);
    report.notes += batch.length;
  };
  try {
    for (const source of await open(files, report)) {
      if (signal.aborted) break;
      sources.push(source);
      for (const item of await notesIn(source, report, signal)) items.push({ ...item, source });
    }
    const shut = () => hasLock() && !getDek();
    if (shut() && !signal.aborted && items.some((i) => i.note.locked)) {
      const stopped = new Promise((done) => signal.addEventListener('abort', done));
      await Promise.race([unlock(), stopped]);
    }
    const uploads = await uploader(report, signal);
    const here = await notesHere(uploads.mask);

    let done = 0;
    onProgress({ done, total: items.length });
    const bring = async ({ id, note, text, source }) => {
      const before = (entry) => source.before(entry);
      const wanted = new Set();
      const plain = text((entry) => void wanted.add(entry));
      for (const entry of wanted) entry.used = true;
      const known = (entry) => uploads.known(entry, before(entry));
      const found = here.take(id, note.title, [text(known), text((e) => (before(e) ? { url: before(e) } : null)), plain]);
      if (!found && (here.closed(id) || (note.locked && shut()))) {
        report[here.closed(id) ? 'closed' : 'locked']++;
        return;
      }
      if (found) report.here++;
      // One that was imported without its files gets them now.
      if (found && (found.content !== plain || !wanted.size || found.note.encrypted || !writable(found.note))) return;
      const got = new Map();
      for (const entry of wanted) got.set(entry, await uploads.get(entry, before(entry)));
      const content = text((entry) => got.get(entry));
      if (found) {
        await updateNote(found.note.id, (n) => (n.content === plain && content !== plain ? { content, edited_at: editedAt(n) } : null));
        return;
      }
      const { locked, ...rest } = note;
      if (locked && !getDek()) report.opened++;
      const kept = locked && getDek() ? { title: '', content: '', locked: true, encrypted: await encryptNote({ title: note.title, content }) } : { content };
      waiting.push({ ...rest, ...kept });
      if (waiting.length >= BATCH) await store();
    };
    let next = 0;
    let failed = null;
    const work = async () => {
      while (next < items.length && !failed && !signal.aborted) {
        try {
          await bring(items[next++]);
          onProgress({ done: ++done, total: items.length });
        } catch (e) {
          if (!signal.aborted) failed = e;
        }
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    await store();
    if (failed) throw failed;
    if (!signal.aborted) {
      sources.forEach((s) => s.info && addLabelPrefs(s.info.labels));
      report.other = sources.flatMap((s) => s.entries.filter((e) => !e.used && !besideKeep(e.name)).map((e) => e.name));
    }
  } catch (e) {
    report.error = e?.name === 'QuotaExceededError' ? t("There's no room left on this device") : e?.message || String(e);
  }
  report.noFile.sort(new Intl.Collator(undefined, { numeric: true }).compare);
  report.left = items.length - report.notes - report.here - report.closed - report.locked;
  report.cancelled = signal.aborted;
  return report;
}

// Colours of labels that have none here, pinned labels, and labels that aren't on a note.
function addLabelPrefs(labels) {
  const now = getLabelPrefs();
  const strings = (list) => (Array.isArray(list) ? list.filter((l) => typeof l === 'string') : []);
  const colors = Object.entries(labels?.colors || {}).filter(([, c]) => Object.hasOwn(LABEL_COLORS, c)).map(([l, c]) => [labelKey(l), c]);
  setLabelPrefs({
    colors: { ...Object.fromEntries(colors), ...now.colors },
    pinned: [...now.pinned, ...strings(labels?.pinned).filter((l) => !isPinned(l))],
    extra: strings(labels?.extra).reduce(addLabel, now.extra),
  });
}
