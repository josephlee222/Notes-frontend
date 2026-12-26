// For tests: what the server makes of the settings in an edit (Notes-backend app/notes.py, changed_settings).
export const SETTINGS = ['pinned', 'archived', 'color', 'tags', 'reminder_at', 'is_template', 'deleted'];
const EMPTY = { color: null, reminder_at: null, tags: [] };
const of = (n, k) => n[k] ?? (k in EMPTY ? EMPTY[k] : false);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const has = (list, l) => list.some((x) => x.toLowerCase() === l.toLowerCase());

/** The settings a note (held) gets from an edit (sent) that says what it was made from (sent.base_settings). */
export function mergeSettings(held, sent, now = new Date().toISOString()) {
  const out = {};
  const at = [sent.settings_at || now, now].sort()[0];
  for (const k of SETTINGS.filter((x) => x in sent)) {
    const [is, was, to] = [of(held, k), of(sent.base_settings, k), of(sent, k)];
    if (same(to, was)) continue;
    if (k !== 'tags') {
      if (same(is, was) || at >= (held.settings_at || '')) out[k] = to;
    } else if (same(is, was)) out[k] = to;
    else {
      const spelled = (l) => to.find((x) => x.toLowerCase() === l.toLowerCase() && !was.includes(x)) || l;
      out[k] = [...is.filter((l) => !has(was, l) || has(to, l)).map(spelled), ...to.filter((l) => !has(was, l) && !has(is, l))];
    }
  }
  for (const k of Object.keys(out)) if (same(out[k], of(held, k))) delete out[k];
  if (!Object.keys(out).length) return {};
  return { ...out, ...('deleted' in out ? { deleted_at: out.deleted ? now : null } : {}), ...('color' in out || 'reminder_at' in out ? { settings_at: at } : {}), updated_at: [now, held.updated_at].sort()[1] };
}

/** POST /api/notes/settings on a Map of notes. allowed(note) gives an error's status, or nothing. */
export function putSettings(notes, items, allowed = () => 0) {
  const errors = [];
  const done = [];
  for (const item of items) {
    const note = notes.get(item.id);
    const status = note ? allowed(note, item) : 404;
    if (status) {
      errors.push({ id: item.id, status, error: 'No' });
      continue;
    }
    const now = { ...note, ...mergeSettings(note, item) };
    notes.set(item.id, now);
    done.push(Object.fromEntries(['id', 'updated_at', 'edited_at', 'deleted_at', 'reminder_sent', ...SETTINGS].map((k) => [k, SETTINGS.includes(k) ? of(now, k) : now[k]])));
  }
  return { notes: done, errors };
}
