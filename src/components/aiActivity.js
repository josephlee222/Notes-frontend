// What an AI app did, in words: the log behind Settings › AI apps has the names of the server's tools, ids and numbers.
import { aside, commas, msg, num, serverText, t, tn } from '../i18n';
import { moduleManifest } from '../modules/state';
import { SCOPE_TEXT } from './aiApps';

/** By tool. ai_tools.json lists the server's tools: a new one goes there and here (aiActivity.test.js compares). */
export const TOOL_TEXT = {
  search_notes: msg('Searched notes'),
  list_notes: msg('Listed notes'),
  get_note: msg('Read a note'),
  get_notes: msg('Read notes'),
  find_note: msg('Looked up a note'),
  read_resource: msg('Read notes'),
  list_labels: msg('Listed labels'),
  get_backlinks: msg('Looked up backlinks'),
  note_links: msg("Looked at a note's links"),
  graph_overview: msg('Looked at the graph'),
  agenda: msg('Looked at the agenda'),
  list_tasks: msg('Listed tasks'),
  list_reminders: msg('Checked reminders'),
  list_versions: msg('Looked at history'),
  get_version: msg('Read an old version'),
  list_comments: msg('Read comments'),
  list_templates: msg('Listed templates'),
  list_trash: msg('Looked in the trash'),
  list_notebooks: msg('Listed public notebooks'),
  browse_marketplace: msg('Looked in the marketplace'),
  get_marketplace_template: msg('Read a marketplace template'),
  create_note: msg('Created a note'),
  append_to_note: msg('Added to a note'),
  replace_in_note: msg('Edited a note'),
  update_note: msg('Rewrote a note'),
  update_task: msg('Changed a task'),
  set_note_properties: msg('Changed note properties'),
  update_notes_matching: msg('Changed several notes'),
  set_reminder: msg('Set a reminder'),
  rename_label: msg('Renamed a label'),
  add_comment: msg('Commented on a note'),
  resolve_comment: msg('Resolved a comment'),
  delete_comment: msg('Deleted a comment'),
  restore_version: msg('Restored an old version'),
  restore_from_trash: msg('Restored a note from the trash'),
  upload_image: msg('Uploaded an image'),
  install_template: msg('Added a marketplace template'),
  trash_note: msg('Moved notes to the trash'),
  share_note: msg('Shared a note'),
  unshare_note: msg('Stopped sharing a note'),
  publish_notebook: msg('Published a notebook'),
  update_notebook: msg('Changed a public notebook'),
  unpublish_notebook: msg('Unpublished a notebook'),
  publish_template: msg('Shared a template on the marketplace'),
  // Things done from an interactive card in the app.
  ui_open_note: msg('Opened a note'),
  ui_list_notes: msg('Showed more notes'),
  ui_toggle_task: msg('Ticked a checklist item'),
  ui_set_task_due: msg('Changed a due date'),
  ui_add_task: msg('Added a task'),
  ui_agenda: msg('Looked at another week'),
  ui_set_reminder: msg('Changed a reminder'),
};
// For a tool newer than this copy of the web app.
const KIND_TEXT = { read: msg('Read something'), write: msg('Changed something'), trash: msg('Moved something to the trash'), share: msg('Shared something') };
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
  [/^edit conflict$/, () => t('The note had changed since the app read it')],
  [/^internal error$/, () => t('Something went wrong on the server')],
  [/^This note is locked/, () => t('The note is locked')],
  [/^(That note|Note \S+) is in the trash/, () => t('The note is in the trash')],
  [/^This connection can only use/, () => t('Outside the labels this app may use')],
  [/^label limit unreadable$/, () => t('Sees no notes until you choose its labels again')],
  [/^Every label it can use is/, () => t('Every label it can use is a public notebook')],
  [/^No such /, () => t("It asked for something that isn't there")],
  [/^confirm_token /, () => t('The confirmation had run out')],
  [/^That confirm_token was used/, () => t('The change was made already')],
];

/** Why a call was refused or failed, or ''. */
export function activityReason(r) {
  if (!r.summary || !['denied', 'limited', 'error'].includes(r.outcome)) return '';
  for (const [re, text] of REASONS) {
    const m = re.exec(r.summary);
    if (m) return text(m[1]) || r.summary;
  }
  return serverText(r.summary);
}

const SHOWN = 3;
/** The notes a call was about, as far as they are on this device: "Trip, Packing list". The log has only their ids. */
export function activityNotes(r, byId) {
  const titles = r.note_ids.map((id) => byId.get(id)).filter(Boolean).map((n) => (n.encrypted || n.locked ? t('Locked note') : n.title?.trim() || t('Untitled')));
  const rest = titles.length - SHOWN;
  return rest > 0 ? tn(rest, '{names} and {n} more', '{names} and {n} more', { names: commas(titles.slice(0, SHOWN)) }) : commas(titles);
}
