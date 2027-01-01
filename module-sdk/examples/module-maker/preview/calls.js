// What the module asked of the app, as lines for the messages under the preview: { level, text, more? }, or nothing for what is only talk between the two.
import { t } from 'notes-kit/react';
import { KEY } from '../made/keys.js';
import { printed, textOf } from './values.js';

const TALK = new Set(['host.hello', 'bar.set', 'bar.search', 'ui.resize', 'ui.reveal', 'block.draft', 'ui.close', 'storage.get', 'storage.list', 'notes.get', 'labels.list']);

/** was: what was kept under this key before (for storage.set). */
export function callLine({ method, params = {}, error }, was) {
  if (error) return trouble(method, params, error);
  if (TALK.has(method)) return null;
  // (The data of a made module is one object under one key: only what is new in it says something.)
  if (method === 'storage.set') {
    const { key, value } = params;
    if (key !== KEY || !value || typeof value !== 'object') return { level: 'call', ...printed([`storage.set(${textOf(key)},`, value]) };
    const changed = Object.entries(value).filter(([name, v]) => !name.startsWith('$') && JSON.stringify(v) !== JSON.stringify(was?.[name]));
    if (!changed.length) return null;
    return { level: 'call', ...printed([t('Saved:'), ...changed.flatMap(([name, v], i) => [i ? `· ${name} =` : `${name} =`, v])]) };
  }
  if (method === 'block.update') return { level: 'call', text: t('The text of the block was changed'), more: params.code };
  if (method === 'notes.update') {
    const { id, updated_at: _at, ...fields } = params;
    return { level: 'call', ...printed([method, id, fields]) };
  }
  return { level: 'call', ...printed([method, ...(Object.keys(params).length ? [params] : [])]) };
}

function trouble(method, params, { message, data }) {
  const code = data?.code;
  // (Two devices, or the preview and itself: it is put together and sent again.)
  if (code === 'conflict' || method === 'bar.search') return null;
  if (code === 'consent_needed') return { level: 'warn', text: t('{call} isn\'t allowed: this module doesn\'t ask for “{permission}”. You can add that in Details.', { call: method, permission: data.permission }) };
  if (code === 'no_click') return { level: 'warn', text: t('{call} works only right after a press', { call: method }) };
  if (code === 'not_here') return { level: 'warn', text: t("{call}: the preview can't take a package. Once the module is installed, the app shows its window here.", { call: method }) };
  return { level: 'warn', text: `${method}: ${message}` };
}
