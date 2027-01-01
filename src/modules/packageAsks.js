// Modules that people ask an admin to install (app/modules/custom/asked.py in the backend): the calls, and what the window
// of a package says about it. Not in api.js, which is in the app's start-up code.
import { api } from '../api';
import { dateOnly } from '../format';
import { t } from '../i18n';

const sending = (fields) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  return { method: 'POST', form, retry: false };
};
const own = (ask) => `/api/module-asks/${encodeURIComponent(ask)}`;
const admins = (ask, what) => `/api/admin/module-asks/${encodeURIComponent(ask)}/${what}`;
const askedIn = (r) => r.asked;

/** How much somebody may write to the admin, and the admin to them. */
export const WORDS_MAX = 300;

/**
 * Whoever asked gets their own as { ask, id, name, name_localized?, version, state, answer, asked_at, decided_at, seen }: `ask`
 * is the request's id and `id` the module's, state is 'waiting', 'installed' or 'declined', and answer what the admin wrote. They
 * are in user.asked too. Admins get the ones that wait, with what is in the zip (see Api.offeredPackage), { by: { id, name }, words, file }.
 */
export const Asks = {
  // For this zip, which the module `via` made. It takes the place of what the person asked for of the same module before.
  ask: (via, file, words) => api(`/api/ext/${encodeURIComponent(via)}/packages/ask`, sending({ words, file })).then((r) => r.result.asked),
  // One that waits, or one that was decided and isn't to be read any more. Like the next one it gives what is left.
  takeBack: (ask) => api(own(ask), { method: 'DELETE' }).then(askedIn),
  seen: () => api('/api/module-asks/seen', { method: 'POST', body: {} }).then(askedIn),
  waiting: () => api('/api/admin/module-asks').then(askedIn),
  // { sure: the yes to a question, see installQuestions.js; on: switch it on for who asked } -> { installed, modules, asked }
  install: (ask, how) => api(admins(ask, 'install'), { method: 'POST', body: how }),
  decline: (ask, answer) => api(admins(ask, 'decline'), { method: 'POST', body: { answer } }).then(askedIn),
};

/** user.asked with one more in it: the newest first, and only one of each module. */
export const withAsk = (asked = [], ask) => [ask, ...asked.filter((a) => a.id !== ask.id)];

/**
 * How things stand with a package for somebody who can't install it, from what the server says about it (Api.offeredPackage):
 *   text   what was asked for before, or what runs already; nothing for most
 *   quote  what the admin wrote then
 *   main   the words of the button that asks; without it there is nothing to ask for
 *   back   it waits, and can be taken back
 * From a server that is too old to be asked only how it is done by hand.
 */
export function standing({ asked, code, version, installed }) {
  if (asked === undefined) return { text: t('An admin can install it in Admin › Features.') };
  if (code) return { text: code === 'older' ? t('This is older than {installed}, which is installed now.', { installed: installed.version }) : t('This version is installed already.') };
  if (!asked) return { main: t('Ask the admin') };
  const what = { version: asked.version, date: dateOnly(asked.state === 'waiting' ? asked.asked_at : asked.decided_at) };
  if (asked.state === 'installed') return { text: t('An admin installed version {version} on {date}.', what), main: t('Ask the admin') };
  if (asked.state === 'declined') return { text: t('An admin declined version {version}.', what), quote: asked.answer, main: t('Ask again') };
  if (asked.version === version) return { text: t('You asked for this on {date}. It waits for an admin.', what), back: true };
  return { text: t('You asked for version {version} on {date}. Asking again puts this one in its place.', what), main: t('Ask for this one') };
}
