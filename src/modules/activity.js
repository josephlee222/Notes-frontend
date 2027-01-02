// The call log of a custom module (Admin › Features › Activity) in plain words: what each call did, how it
// ended, and runs of the same call folded into one line. Used by ModuleActivity.jsx, and hookStatus by
// ModuleWebhook.jsx.
import { dateTime, formatDate, timeOf } from '../format';
import { msg, serverText, t, tn } from '../i18n';

const METHOD_WORDS = {
  __proto__: null, // a module can call anything, "constructor" too
  'notes.list': msg('Listed notes'),
  'notes.get': msg('Opened note'),
  'notes.create': msg('Created note'),
  'notes.update': msg('Edited note'),
  'notes.updateMany': msg('Changed note properties'),
  'labels.list': msg('Listed labels'),
  'labels.rename': msg('Renamed label'),
  'storage.get': msg('Read stored data'),
  'storage.list': msg('Listed stored data'),
  'storage.set': msg('Saved data'),
  'storage.delete': msg('Deleted stored data'),
  'uploads.add': msg('Uploaded image'),
  'packages.offer': msg('Exported module'),
  'packages.ask': msg('Requested module'),
  'packages.asked': msg('Checked request'),
  'gallery.list': msg('Browsed gallery'),
  'gallery.get': msg('Opened gallery item'),
  'gallery.take': msg('Copied gallery item'),
  'gallery.share': msg('Shared in gallery'),
  'gallery.remove': msg('Removed gallery item'),
  'gallery.report': msg('Reported gallery item'),
  webhook: msg('Sent webhook'),
};
export const methodWord = (m) => t(METHOD_WORDS[m] || m);

const OUTCOME_WORDS = {
  denied: msg('Not allowed'),
  limited: msg('Rate limited'),
  conflict: msg('Not saved: edit conflict'),
  error: msg('Failed'),
};
/** A save that another device was faster with. The module puts both together and saves again, so nothing is wrong. */
const isMeanwhile = (o, method) => o === 'conflict' && method === 'storage.set';
export const isProblem = (o, method) => o !== 'ok' && !isMeanwhile(o, method);
/** Why a call didn't go through, or '' when it did. */
export function outcomeWord(o, method) {
  if (o === 'ok') return '';
  if (isMeanwhile(o, method)) return t('Another device saved first');
  return method === 'webhook' ? t('Delivery failed') : t(OUTCOME_WORDS[o] || o);
}

/** The last 7 days: { total, writes, problems, methods: [{ method, count, problems }] }, busiest method first.
 *  writes: changes to notes. */
export function weekSummary(week = [], isWrite = (m) => /^(notes\.(create|update|updateMany)|labels\.rename)$/.test(m)) {
  const by = new Map();
  const out = { total: 0, writes: 0, problems: 0, methods: [] };
  for (const { method, outcome, count } of week) {
    if (!by.has(method)) by.set(method, { method, count: 0, problems: 0 });
    const m = by.get(method);
    m.count += count;
    out.total += count;
    if (isProblem(outcome, method)) {
      m.problems += count;
      out.problems += count;
    } else if (outcome === 'ok' && isWrite(method)) out.writes += count;
  }
  out.methods = [...by.values()].sort((a, b) => b.count - a.count || a.method.localeCompare(b.method));
  return out;
}

export const FILTERS = {
  all: () => true,
  changes: (c) => c.kind === 'write' && c.outcome === 'ok',
  problems: (c) => isProblem(c.outcome, c.method),
};

const GAP = 5 * 60_000;
/**
 * Calls (newest first) as [{ ago, day, rows }]: how many days ago, and the day in words. The same kind of call for
 * the same person with the same result is one row while no more than five minutes pass between them, also when
 * other calls came in between:
 * { key, method, kind, outcome, user, version, times, from, to }, at the place of its newest call.
 */
export function groupCalls(calls, now = new Date()) {
  const days = [];
  let open = new Map(); // this day's rows by what they are, while they may still grow
  for (const c of calls) {
    const at = new Date(c.at);
    const ago = daysAgo(at, now);
    if (days.at(-1)?.ago !== ago) {
      days.push({ ago, day: dayName(at, ago, now), rows: [] });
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

function daysAgo(d, now) {
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  return Math.max(0, Math.round((start(now) - start(d)) / 86400000));
}

function dayName(d, ago, now) {
  if (ago === 0) return t('Today');
  if (ago === 1) return t('Yesterday');
  return formatDate(d, d.getFullYear() === now.getFullYear() ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "3:04 AM", or "3:01 to 3:04 AM" for a folded run that spans minutes. */
export function when(row) {
  const a = timeOf(row.from);
  const b = timeOf(row.to);
  return a === b ? b : t('{from} to {to}', { from: a, to: b });
}

/** How the webhook is doing, in one line: { ok: true | false | null (nothing sent yet), text, note }. */
export function hookStatus(hook) {
  const n = hook.waiting;
  if (hook.last_error) {
    const date = dateTime(hook.last_error_at);
    const note = n ? tn(n, '{date} · {n} message pending, retried for about 9 hours', '{date} · {n} messages pending, retried for about 9 hours', { date }) : date;
    return { ok: false, text: serverText(hook.last_error), note };
  }
  if (hook.last_ok_at) {
    const date = dateTime(hook.last_ok_at);
    const note = n ? tn(n, 'Last delivery: {date} · {n} message pending', 'Last delivery: {date} · {n} messages pending', { date }) : t('Last delivery: {date}', { date });
    return { ok: true, text: t('Working'), note };
  }
  return { ok: null, text: t('No messages sent'), note: n ? tn(n, '{n} message pending', '{n} messages pending') : '' };
}
