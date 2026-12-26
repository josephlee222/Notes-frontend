// The zip library is only needed when exporting or importing, so it is loaded then.
const loadZip = () => import('jszip').then((m) => m.default);
import { addLabel, allNotes, createNote, dedupeLabels } from './notes';
import { editedAt } from './noteFields';
import { getDek } from './lock';
import { readText, textOf } from './lockedText';
import { t } from './i18n';

const q = (s) => JSON.stringify(String(s ?? ''));

function toMarkdown(n) {
  const fm = [
    '---',
    `title: ${q(n.title)}`,
    `tags: [${(n.tags || []).map(q).join(', ')}]`,
    `pinned: ${!!n.pinned}`,
    n.reminder_at ? `reminder_at: ${q(n.reminder_at)}` : null,
    `created_at: ${q(n.created_at)}`,
    `edited_at: ${q(editedAt(n))}`,
    `updated_at: ${q(n.updated_at)}`,
    '---',
    '',
  ]
    .filter((l) => l !== null)
    .join('\n');
  return fm + (n.content || '');
}

function safeName(s) {
  return (s || t('Untitled')).replace(/[\\/:*?"<>|\n\r]+/g, ' ').trim().slice(0, 80) || t('Untitled');
}

export async function exportNotes() {
  const notes = [];
  for (const n of (await allNotes()).filter((x) => !x.deleted && x.permission !== 'view')) {
    if (n.encrypted) {
      const text = getDek() && (await readText(n)); // locked notes are exported only while unlocked
      if (text) notes.push({ ...n, ...textOf(text) });
    } else notes.push(n);
  }
  const JSZip = await loadZip();
  const zip = new JSZip();
  const used = new Set();
  for (const n of notes) {
    let base = safeName(n.title);
    let name = `${base}.md`;
    for (let i = 2; used.has(name); i++) name = `${base} (${i}).md`;
    used.add(name);
    zip.file(name, toMarkdown(n), { date: new Date(isoDate(editedAt(n)) || Date.now()) });
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `notes-${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return notes.length;
}

function parseValue(v) {
  v = v.trim();
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v.startsWith('[')) {
    try {
      return JSON.parse(v);
    } catch {
      return v
        .slice(1, -1)
        .split(',')
        .map((x) => x.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
    }
  }
  if (v.startsWith('"')) {
    try {
      return JSON.parse(v);
    } catch {
      /* fall through */
    }
  }
  return v.replace(/^'|'$/g, '');
}

// A date from a file: only ones that are written like 2026-03-05 and exist, in the form notes keep them.
function isoDate(v) {
  const d = new Date(/^\d{4}-\d\d-\d\d/.test(v) ? v : NaN);
  const year = d.getUTCFullYear();
  return year >= 1900 && year <= 9000 ? d.toISOString() : null; // the years the server takes
}

export function parseMarkdown(text, filename = '', folderFromPath = null) {
  const meta = Object.create(null); // the file's own words are its keys
  let body = text.replace(/^﻿/, '');
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(body);
  if (m) {
    body = body.slice(m[0].length);
    for (const line of m[1].split(/\r?\n/)) {
      const i = line.indexOf(':');
      if (i > 0) meta[line.slice(0, i).trim()] = parseValue(line.slice(i + 1));
    }
  }
  let title = typeof meta.title === 'string' ? meta.title : '';
  if (!m && !title) {
    const h = /^#\s+(.+)\r?\n?/.exec(body);
    if (h) {
      title = h[1].trim();
      body = body.slice(h[0].length).replace(/^\r?\n/, '');
    } else title = filename.replace(/\.(md|markdown|txt)$/i, '');
  }
  const now = new Date().toISOString();
  return {
    title,
    content: body,
    // Folders from older exports (front matter or zip sub-folders) become labels.
    tags: [meta.folder, folderFromPath].reduce(
      (acc, f) => (typeof f === 'string' && f ? addLabel(acc, f) : acc),
      dedupeLabels(Array.isArray(meta.tags) ? meta.tags.map(String) : []),
    ),
    pinned: meta.pinned === true,
    reminder_at: isoDate(meta.reminder_at),
    // One from before the import has had its turn: it doesn't ring here, nor from the server (app/notes.py).
    reminder_sent: Date.parse(isoDate(meta.reminder_at)) <= Date.now(),
    created_at: isoDate(meta.created_at) || now,
    // (Exports from before Dec 2026 only have updated_at. A date ahead of us isn't one it was edited on.)
    edited_at: [isoDate(meta.edited_at) || isoDate(meta.updated_at) || now, now].sort()[0],
  };
}

export async function importFiles(files) {
  let count = 0;
  for (const f of files) {
    if (/\.zip$/i.test(f.name)) {
      const zip = await (await loadZip()).loadAsync(f);
      for (const entry of Object.values(zip.files)) {
        if (entry.dir || !/\.(md|markdown|txt)$/i.test(entry.name) || entry.name.startsWith('__MACOSX')) continue;
        const parts = entry.name.split('/');
        const fname = parts.pop();
        const folder = parts.filter(Boolean).join('/') || null;
        await createNote(parseMarkdown(await entry.async('string'), fname, folder));
        count++;
      }
    } else if (/\.(md|markdown|txt)$/i.test(f.name)) {
      await createNote(parseMarkdown(await f.text(), f.name));
      count++;
    }
  }
  return count;
}
