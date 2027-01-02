// What an AI app did, in words: the log behind Settings › AI apps has the names of the server's tools, ids and numbers.
import { aside, commas, msg, num, serverText, t, tn } from '../i18n';
import { moduleManifest } from '../modules/state';
import { SCOPE_TEXT } from './aiApps';

/** By tool. ai_tools.json lists the server's tools: a new one goes there and here (aiActivity.test.js compares). */
export const TOOL_TEXT = {
  search_notes: msg('Searched notes'),
  list_notes: msg('Listed notes'),
  get_note: msg('Read note'),
  get_notes: msg('Read notes', 'done'),
  find_note: msg('Looked up note'),
  read_resource: msg('Read notes', 'done'),
  list_labels: msg('Listed labels'),
  get_backlinks: msg('Looked up backlinks'),
  note_links: msg('Looked up note links'),
  graph_overview: msg('Viewed graph'),
  agenda: msg('Viewed agenda'),
  list_tasks: msg('Listed tasks'),
  list_reminders: msg('Listed reminders'),
  list_versions: msg('Viewed version history'),
  get_version: msg('Read old version'),
  list_comments: msg('Read comments'),
  list_templates: msg('Listed templates'),
  list_trash: msg('Viewed Trash'),
  list_notebooks: msg('Listed public notebooks'),
  browse_marketplace: msg('Browsed marketplace'),
  get_marketplace_template: msg('Read marketplace template'),
  create_note: msg('Created note'),
  append_to_note: msg('Added to note'),
  replace_in_note: msg('Edited note'),
  update_note: msg('Rewrote note'),
  update_task: msg('Changed task'),
  set_note_properties: msg('Changed note properties'),
  update_notes_matching: msg('Changed several notes'),
  set_reminder: msg('Set reminder'),
  rename_label: msg('Renamed label'),
  add_comment: msg('Commented on note'),
  resolve_comment: msg('Resolved comment'),
  delete_comment: msg('Deleted comment'),
  restore_version: msg('Restored old version'),
  restore_from_trash: msg('Restored note from Trash'),
  upload_image: msg('Uploaded image'),
  install_template: msg('Added marketplace template'),
  trash_note: msg('Moved notes to trash'),
  share_note: msg('Shared note', 'done'),
  unshare_note: msg('Stopped sharing note'),
  publish_notebook: msg('Published notebook'),
  update_notebook: msg('Changed public notebook'),
  unpublish_notebook: msg('Unpublished notebook'),
  publish_template: msg('Shared template on marketplace'),
  // Things done from an interactive card in the app.
  ui_open_note: msg('Opened note'),
  ui_list_notes: msg('Showed more notes'),
  ui_toggle_task: msg('Ticked checklist item'),
  ui_set_task_due: msg('Changed due date'),
  ui_add_task: msg('Added task'),
  ui_agenda: msg('Viewed another week'),
  ui_set_reminder: msg('Changed reminder'),
};
// For a tool newer than this copy of the web app.
const KIND_TEXT = { read: msg('Read content'), write: msg('Changed content'), trash: msg('Moved content to trash'), share: msg('Shared content') };
const OUTCOME = { denied: msg('not allowed'), limited: msg('rate limited'), error: msg('failed'), confirm: msg('asked to confirm') };

/** "Changed note properties (3) · failed" */
export function activityTitle(r) {
  const what = t(TOOL_TEXT[r.tool] || KIND_TEXT[r.kind] || KIND_TEXT.read);
  return [r.count > 1 && r.kind !== 'read' ? aside(what, num(r.count)) : what, r.from_card && t('from a card'), OUTCOME[r.outcome] && t(OUTCOME[r.outcome])]
    .filter(Boolean)
    .join(' · ');
}

// The server's reasons that are a word for itself, or advice for the AI app, told to people instead.
const REASONS = [
  [/^missing (\S+)$/, (scope) => SCOPE_TEXT[scope] && t('Missing permission: {name}', { name: t(SCOPE_TEXT[scope]) })],
  [/^module (\S+) is off$/, (id) => moduleManifest(id) && t('{name} is turned off', { name: t(moduleManifest(id).name) })],
  [/^cards are off$/, () => t('Interactive cards are turned off')],
  [/^edit conflict$/, () => t('Note changed since last read')],
  [/^internal error$/, () => t('Server error')],
  [/^This note is locked/, () => t('Note is locked')],
  [/^(That note|Note \S+) is in the trash/, () => t('Note is in Trash')],
  [/^This connection can only use/, () => t('Outside the allowed labels')],
  [/^label limit unreadable$/, () => t('No note access: choose labels again')],
  [/^Every label it can use is/, () => t('All allowed labels are public notebooks')],
  [/^No such /, () => t('Requested item not found')],
  [/^confirm_token /, () => t('Confirmation expired')],
  [/^That confirm_token was used/, () => t('Change already made')],
];

/** Why a call was refused or failed, or ''. */
export function activityReason(r) {
  if (!r.summary || !['denied', 'limited', 'error'].includes(r.outcome)) return '';
  for (const [re, text] of REASONS) {
    const m = re.exec(r.summary);
    if (m) return text(m[1]) || r.summary;
  }
  return serverText(r.summary.replace('to the trash', 'to trash')); // (the server's words until January 2027)
}

const SHOWN = 3;
/** The notes a call was about, as far as they are on this device: "Trip, Packing list". The log has only their ids. */
export function activityNotes(r, byId) {
  const titles = r.note_ids.map((id) => byId.get(id)).filter(Boolean).map((n) => (n.encrypted || n.locked ? t('Locked note') : n.title?.trim() || t('Untitled')));
  const rest = titles.length - SHOWN;
  return rest > 0 ? tn(rest, '{names} and {n} more', '{names} and {n} more', { names: commas(titles.slice(0, SHOWN)) }) : commas(titles);
}
