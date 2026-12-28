// A note as a Markdown file, and back.
import { editedAt } from '../noteFields';
import { addLabel, dedupeLabels, fitTitle, aboveText, NOTE_COLORS, owns } from '../notes';
import { parseRule } from '../repeat';
import { isNo, isYes, readFrontMatter, writeFrontMatter } from './frontMatter';
import { splitName } from './fileNames';

/** The Markdown file of a note. content: its text, with the links to files as they are in the export. */
export function toMarkdown(n, content = n.content || '') {
  const settings = writeFrontMatter({
    title: n.title || '',
    tags: n.tags || [],
    pinned: !!n.pinned,
    archived: n.archived || null,
    color: n.color || null,
    is_template: n.is_template || null,
    locked: n.encrypted ? true : null,
    shared_by: owns(n) ? null : n.owner_name || null,
    reminder_at: n.reminder_at || null,
    reminder_repeat: n.reminder_repeat || null,
    created_at: n.created_at,
    edited_at: editedAt(n),
    updated_at: n.updated_at,
    id: n.id,
  });
  // A note from another app may have settings of its own at the top. They go in with ours, so that app finds them again,
  // when an import gives back exactly this text.
  const own = readFrontMatter(content) && settings.replace(/---\n$/, '') + content.replace(/^---[ \t]*\r?\n/, '');
  return own && fromMarkdown(own).note.content === content ? own : settings + content;
}

/** A date written in a file, in the form notes keep them, or null: 2024-03-05, 2024/3/5 10:00, 2024-03-05T10:00:00+08:00.
 *  Only dates that exist, in the years the server takes. */
export function isoDate(text) {
  const m = /^(\d{4})([-/.])(\d\d?)\2(\d\d?)(?:(?:T|\s+)(\d\d?):(\d\d)(?::(\d\d)(?:[.,](\d{1,9}))?)?\s*(Z|[+-]\d\d(?::?\d\d)?)?)?$/i.exec(text ?? '');
  if (!m) return null;
  const [year, month, day, hour, minute, second] = [m[1], m[3], m[4], m[5], m[6], m[7]].map((x) => Number(x || 0));
  if (year < 1900 || year > 9000 || hour > 23 || minute > 59 || second > 59) return null;
  const ms = Number((m[8] || '').slice(0, 3).padEnd(3, '0'));
  const utc = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));
  if (utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) return null; // 31 February
  if (!m[9]) return new Date(year, month - 1, day, hour, minute, second, ms).toISOString();
  const [, sign, h, min] = /^([+-])(\d\d):?(\d\d)?$/.exec(m[9]) || [0, '+', 0, 0];
  return new Date(utc.getTime() - Number(`${sign}1`) * (Number(h) * 60 + Number(min || 0)) * 60000).toISOString();
}

// A list, "a, b" or "#a #b". Only other apps put a # before a label.
function labels(v, ours) {
  if (ours || !v) return Array.isArray(v) ? v : undefined;
  const list = Array.isArray(v) ? v : v.split(/^#[^,，、]*$/.test(v) ? /\s+(?=#)/ : /[,，、]/);
  return list.map((l) => l.trim().replace(/^#(?=\S)/, '')).filter(Boolean);
}
const date = (v) => isoDate(v) ?? undefined;
const flag = (v) => (isYes(v) ? true : isNo(v) ? false : undefined);
const text = (v) => (typeof v === 'string' ? v : undefined);

// What a setting is called in files, the first one that is there counts, and how its value is read: undefined when it isn't one.
const SETTINGS = {
  title: [['title'], text],
  tags: [['tags', 'tag', 'labels', 'label', 'categories', 'category'], labels],
  folder: [['folder'], text], // from exports of before labels
  pinned: [['pinned'], flag],
  archived: [['archived'], flag],
  color: [['color'], (v) => (Object.hasOwn(NOTE_COLORS, v) ? v : undefined)],
  is_template: [['is_template'], flag],
  locked: [['locked'], flag],
  reminder_at: [['reminder_at'], date],
  reminder_repeat: [['reminder_repeat'], (v) => (parseRule(v) ? v : undefined)],
  created_at: [['created_at', 'created', 'date created', 'creation date', 'date'], date],
  edited_at: [['edited_at', 'updated_at', 'updated', 'modified', 'date modified', 'last modified', 'lastmod', 'edited'], date],
};

// The names this app uses itself. In its own files, any others are the note's text.
const WRITTEN = new Set([...Object.keys(SETTINGS), 'updated_at', 'shared_by', 'id']);

const nfc = (s) => s.normalize('NFC');
const HEADING = /^(?:[ \t]*\r?\n)*# +(.+?)(?: +#+)?[ \t]*(?:\r?\n|$)/;

/**
 * The note in a Markdown or text file. file: its path, of which folders become labels, and `date`, when it was last
 * changed. byName: call it what the file is called, whatever its first heading says.
 * Gives { note, id, ours, content }: ours, when this app wrote the file; id, the note it was made from; content, the text.
 */
export function fromMarkdown(raw, { path = '', date: changed = null, byName = false } = {}) {
  const head = readFrontMatter(raw);
  const has = (key) => head?.keys.some((k) => k.key === key);
  const ours = has('created_at') && has('updated_at');
  const found = {};
  const used = new Set((ours && head.keys.filter((k) => WRITTEN.has(k.key))) || []);
  for (const [setting, [names, read]] of Object.entries(SETTINGS)) {
    for (const name of names) {
      const at = head?.keys.find((k) => k.key.toLowerCase() === name && (ours ? WRITTEN.has(name) : !used.has(k)));
      const value = at?.value && read(at.value, ours);
      if (!at || value === undefined) continue; // something else: it stays in the text
      used.add(at);
      if (setting === 'tags') found.tags = [...(found.tags || []), ...(value || [])];
      else if (value !== null) {
        found[setting] = value;
        break;
      }
    }
  }
  // Settings this app doesn't have stay where they were.
  const others = head?.keys.filter((k) => !used.has(k)).flatMap((k) => k.lines) || [];
  const above = others.length ? `---\n${others.join('\n')}\n---\n${ours ? '' : '\n'}` : '';
  let content = head ? head.body : raw;
  if (!ours) content = content.replace(/\r\n?/g, '\n');
  // Most apps put empty lines under the settings, and this app's server one until 2027 (it wrote the folder too).
  if (head && !ours) content = content.replace(/^(?:[ \t]*\n)+/, '');
  else if (ours && has('folder')) content = content.replace(/^\r?\n/, '');

  // (Notion puts an id of 32 signs after every name.)
  const parts = path.split('/').filter(Boolean).map((p) => p.replace(/(.) [\da-f]{32}(?=\.|$)/, '$1'));
  const name = splitName(parts.pop() || '')[0];
  let { title } = found;
  if (title == null) {
    const heading = HEADING.exec(content);
    title = heading && (!byName || nfc(heading[1]) === nfc(name)) ? heading[1] : name;
    if (heading && title === heading[1]) content = content.slice(heading[0].length).replace(/^(?:[ \t]*\n)+/, '');
  }
  const [short, rest] = fitTitle(nfc(title));
  const tags = dedupeLabels((found.tags || []).map(nfc));
  const now = new Date().toISOString();
  const past = (d) => (d && d < now ? d : now); // (a date ahead of us isn't one it was made or edited on)
  const edited = found.edited_at || found.created_at || (changed && changed.toISOString());
  return {
    id: ours ? text(head.keys.find((k) => k.key === 'id')?.value) || null : null,
    ours,
    note: {
      title: short,
      content: above + aboveText(rest, content),
      tags: ours && has('tags') ? addLabel(tags, found.folder) : addLabel(addLabel(tags, found.folder), nfc(parts.join('/'))),
      pinned: !!found.pinned,
      archived: !!found.archived,
      color: found.color || null,
      is_template: !!found.is_template,
      locked: !!found.locked,
      reminder_at: found.reminder_at || null,
      reminder_repeat: (found.reminder_at && found.reminder_repeat) || null,
      // One from before the import has had its turn: it doesn't ring here, nor from the server (app/notes.py).
      reminder_sent: Date.parse(found.reminder_at) <= Date.now(),
      created_at: past(found.created_at || edited),
      edited_at: past(edited),
    },
  };
}
