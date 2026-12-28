// For tests: what the server makes of the settings in an edit (Notes-backend app/notes.py, changed_settings).
import { nextTime, parseRule, ringsAt } from './repeat';

export const SETTINGS = ['pinned', 'archived', 'color', 'tags', 'reminder_at', 'reminder_repeat', 'is_template', 'deleted'];
const REMINDER = ['reminder_at', 'reminder_repeat'];
const EMPTY = { color: null, reminder_at: null, reminder_repeat: null, tags: [] };
const of = (n, k) => n[k] ?? (k in EMPTY ? EMPTY[k] : false);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const has = (list, l) => list.some((x) => x.toLowerCase() === l.toLowerCase());

/** The settings a note (held) gets from an edit (sent) that says what it was made from (sent.base_settings). */
export function mergeSettings(held, sent, now = new Date().toISOString()) {
  const out = {};
  const at = [sent.settings_at || now, now].sort()[0];
  for (const k of SETTINGS.filter((x) => x in sent && !REMINDER.includes(x))) {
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
  if (REMINDER.some((k) => k in sent)) Object.assign(out, mergeReminder(held, sent, at, now));
  for (const k of Object.keys(out)) if (same(out[k], of(held, k))) delete out[k];
  if (!Object.keys(out).length) return {};
  return { ...out, ...('deleted' in out ? { deleted_at: out.deleted ? now : null } : {}), ...(['color', ...REMINDER].some((k) => k in out) ? { settings_at: at } : {}), updated_at: [now, held.updated_at].sort()[1] };
}

// Whether a repeating reminder is still the same one, and only rang since.
const wentOn = (was, is) => !!(was[0] && is[0] && was[1]) && was[1] === is[1] && was[0] < is[0] && ringsAt(parseRule(is[1]), Date.parse(is[0]));

function mergeReminder(held, sent, at, now) {
  const from = (n) => {
    const [when, rule] = REMINDER.map((k) => (n && k in n ? n[k] : of(held, k)));
    return [when, when ? rule : null];
  };
  // (A note changed before the web app knew rules: there was none then.)
  const none = 'reminder_repeat' in sent && 'reminder_at' in (sent.base_settings || {}) && { reminder_repeat: null };
  const base = none ? { ...none, ...sent.base_settings } : sent.base_settings;
  const [is, was, to] = [from(held), from(base), from(sent)];
  if (same(to, was)) return {};
  const rule = parseRule(is[1]);
  // (Sent before, or its rule rang since. A snooze that arrives late still rings.)
  if (to[0] && to[0] <= now && wentOn(to, is) && (at <= (held.settings_at || '') || nextTime(rule, Date.parse(to[0])) !== Date.parse(is[0]))) return {};
  if (!same(is, was)) {
    if (!wentOn(was, is) && !(is[0] && is[0] <= now && wentOn(is, was)) && at < (held.settings_at || '')) return {};
  }
  // (A repeating one that has had its turn goes on to its next time; so does Undo of a snooze, back to a time that is over.)
  const past = to[0] && to[1] && (Date.parse(to[0]) < Date.parse(at) - 300e3 || (is[0] && to[0] < is[0] && to[0] <= at)
    || (to[0] <= now && wentOn([to[0], is[1]], is) && ringsAt(rule, Date.parse(to[0]))));
  return { reminder_at: past ? new Date(nextTime(parseRule(to[1]), Date.parse(now))).toISOString() : to[0], reminder_repeat: to[1] };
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
