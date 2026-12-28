// What a note is made of, for sync and for lists: its text, its settings, and when each was last changed here.
//
// Settings go up as changes. While a note has some that the server hasn't answered yet it carries base_settings, what
// the server has of them, and the server applies only what differs from that: a pin set here and a label added on
// another device both stay. (A clean note is as the server has it, so it needs none. One that has unsent changes and
// no base was changed before the app kept it: its settings are sent as a whole.)

export const labelKey = (t) => (t || '').trim().toLowerCase();

/** When the note was last written in: what people see and lists sort by. updated_at is its version, for sync: that
 *  moves with every pin and label too. (Notes stored by earlier versions of the app only have that.) */
export const editedAt = (n) => n.edited_at || n.updated_at || '';
export const byEdited = (a, b) => editedAt(b).localeCompare(editedAt(a));

const SETTINGS = ['pinned', 'archived', 'color', 'tags', 'reminder_at', 'reminder_repeat', 'is_template', 'deleted'];
// One setting in two fields: when a reminder rings next, and the rule it repeats by (repeat.js), which it has only while
// it has a time. They always go up together.
const REMINDER = ['reminder_at', 'reminder_repeat'];
const OR_NULL = ['color', ...REMINDER];
const read = (n, k) => (k === 'tags' ? n.tags || [] : OR_NULL.includes(k) ? n[k] || null : !!n[k]);
export const settingsOf = (n) => Object.fromEntries(SETTINGS.map((k) => [k, read(n, k)]));

const comparable = (n, k) => (k === 'tags' ? [...read(n, k)].sort().join('\n') : k === 'reminder_at' ? Date.parse(n[k]) || 0 : read(n, k));
const same = (k, a, b) => comparable(a, k) === comparable(b, k);
/** The settings that differ between two notes (or a note and a base). */
export const changedSettings = (from, to) => SETTINGS.filter((k) => (REMINDER.includes(k) ? REMINDER : [k]).some((f) => !same(f, from, to)));

/** The labels that went from one list to the other, put in and taken out of a third. */
export function moveLabels(list, from, to) {
  const labels = new Map(list.map((l) => [labelKey(l), l]));
  const stay = new Set(to.map(labelKey));
  for (const l of from) if (!stay.has(labelKey(l))) labels.delete(labelKey(l));
  for (const l of to) if (!from.includes(l)) labels.set(labelKey(l), l); // (one written in another case keeps its place)
  return [...labels.values()];
}

/** What changed in the settings between two states of a note, as the fields to change in n: a later state of it, or
 *  the server's. (from, to) = (now, before) undoes a change. */
export function carry(n, from, to) {
  const fields = Object.fromEntries(changedSettings(from, to).map((k) => [k, read(to, k)]));
  if (fields.tags && !same('tags', n, from)) fields.tags = moveLabels(n.tags || [], from.tags || [], fields.tags);
  if ('deleted' in fields) fields.deleted_at = to.deleted_at || null;
  if ('reminder_at' in fields) fields.reminder_sent = !!to.reminder_sent; // (one that is put back doesn't ring again)
  return fields;
}

// What to call the server's settings after a change from was to now. A setting that is put back to what the server has
// goes up as a change all the same: the earlier one may have arrived there without its answer coming back.
function baseAfter(base, was, now) {
  const next = { ...base, tags: moveLabels(base.tags, now.tags || [], was.tags || []) };
  for (const k of changedSettings(was, now)) if (k !== 'tags' && same(k, now, base)) next[k] = read(was, k);
  return next;
}

// Whether someone wrote in the note: locking and unlocking only change how the text is kept. (Words typed while it was
// locked on another device were written when they were typed, not when they get in.)
function written(was, now) {
  if (was.unsent !== now.unsent) return !!now.unsent;
  if (!was.encrypted !== !now.encrypted) return false;
  return was.encrypted !== now.encrypted || (was.title || '') !== (now.title || '') || (was.content || '') !== (now.content || '');
}

/** The note n with fields changed on this device, still to be sent. */
export function edit(n, fields) {
  // Always later than the version it changes, also when this device's clock runs behind.
  const at = new Date(Math.max(Date.now(), (Date.parse(n.updated_at) || 0) + 1)).toISOString();
  const next = { ...n, edited_at: editedAt(n), ...fields, updated_at: at, dirty: true };
  if (!('edited_at' in fields) && written(n, next)) next.edited_at = at;
  if (!next.reminder_at) next.reminder_repeat = null;
  // (The server goes by it when a colour or reminder was changed on two devices. Another setting would make it look later.)
  if (changedSettings(n, next).some((k) => OR_NULL.includes(k))) next.settings_at = at;
  const base = n.dirty ? n.base_settings : settingsOf(n);
  if (base) next.base_settings = baseAfter(base, n, next);
  // (Stored by a version of the app that didn't keep it: what the server has of a locked note without edits.)
  if (n.encrypted && !n.dirty && !n.base_encrypted) next.base_encrypted = n.encrypted;
  return next;
}
