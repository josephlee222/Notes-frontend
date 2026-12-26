// The call log of a custom module (Admin › Features › Activity) in plain words: what each call did, how it
// ended, and runs of the same call folded into one line. Used by ModuleActivity.jsx, and hookStatus by
// ModuleWebhook.jsx.
import { dateTime, formatDate, timeOf } from '../format';

const METHOD_WORDS = {
  'notes.list': 'Listed notes',
  'notes.get': 'Opened a note',
  'notes.create': 'Created a note',
  'notes.update': 'Changed a note',
  'labels.list': 'Listed labels',
  'storage.get': 'Read its saved data',
  'storage.list': 'Listed its saved data',
  'storage.set': 'Saved its data',
  'storage.delete': 'Deleted some of its data',
  webhook: 'Sent a change to its server',
};
export const methodWord = (m) => METHOD_WORDS[m] || m;

const OUTCOME_WORDS = {
  denied: 'Refused, no permission',
  limited: 'Refused, too many calls',
  conflict: 'Not saved, the note had changed',
  error: 'Failed',
};
/** Why a call didn't go through, or '' when it did. */
export const outcomeWord = (o, method) => (o === 'ok' ? '' : method === 'webhook' ? 'Not received, given up' : OUTCOME_WORDS[o] || o);

/** The last 7 days: { total, writes, problems, methods: [{ method, count, problems }] }, busiest method first.
 *  writes: changes to notes. */
export function weekSummary(week = [], isWrite = (m) => /^notes\.(create|update)$/.test(m)) {
  const by = new Map();
  const out = { total: 0, writes: 0, problems: 0, methods: [] };
  for (const { method, outcome, count } of week) {
    if (!by.has(method)) by.set(method, { method, count: 0, problems: 0 });
    const m = by.get(method);
    m.count += count;
    out.total += count;
    if (outcome !== 'ok') {
      m.problems += count;
      out.problems += count;
    } else if (isWrite(method)) out.writes += count;
  }
  out.methods = [...by.values()].sort((a, b) => b.count - a.count || a.method.localeCompare(b.method));
  return out;
}

export const FILTERS = {
  all: () => true,
  changes: (c) => c.kind === 'write' && c.outcome === 'ok',
  problems: (c) => c.outcome !== 'ok',
};

const GAP = 5 * 60_000;
/**
 * Calls (newest first) as [{ day, rows }]. The same kind of call for the same person with the same result is
 * one row while no more than five minutes pass between them, also when other calls came in between:
 * { key, method, kind, outcome, user, version, times, from, to }, at the place of its newest call.
 */
export function groupCalls(calls, now = new Date()) {
  const days = [];
  let open = new Map(); // this day's rows by what they are, while they may still grow
  for (const c of calls) {
    const at = new Date(c.at);
    const day = dayName(at, now);
    if (days.at(-1)?.day !== day) {
      days.push({ day, rows: [] });
      open = new Map();
    }
    const what = [c.method, c.outcome, c.user, c.version].join('|');
    let row = open.get(what);
    if (row && row.from - at < GAP) {
      row.times++;
      row.from = at;
      continue;
    }
    row = { key: `${what}|${c.at}`, method: c.method, kind: c.kind, outcome: c.outcome, user: c.user, version: c.version, times: 1, from: at, to: at };
    open.set(what, row);
    days.at(-1).rows.push(row);
  }
  return days;
}

function dayName(d, now) {
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const ago = Math.round((start(now) - start(d)) / 86400000);
  if (ago <= 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  return formatDate(d, d.getFullYear() === now.getFullYear() ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "3:04 AM", or "3:01 to 3:04 AM" for a folded run that spans minutes. */
export function when(row) {
  const a = timeOf(row.from);
  const b = timeOf(row.to);
  return a === b ? b : `${a} to ${b}`;
}

/** How the webhook is doing, in one line: { ok: true | false | null (nothing sent yet), text, note }. */
export function hookStatus(hook) {
  const waiting = hook.waiting ? `${hook.waiting.toLocaleString()} ${hook.waiting === 1 ? 'message' : 'messages'} waiting` : '';
  if (hook.last_error) return { ok: false, text: hook.last_error, note: [dateTime(hook.last_error_at), waiting && `${waiting}, tried again for about 9 hours`].filter(Boolean).join('. ') };
  if (hook.last_ok_at) return { ok: true, text: 'Working', note: [`Last received ${dateTime(hook.last_ok_at)}`, waiting].filter(Boolean).join('. ') };
  return { ok: null, text: 'Nothing sent yet', note: waiting };
}
