// Tells somebody once that an admin answered what they asked for (see packageAsks.js), the next time that they look at the app. App.jsx fetches this
// when there is such an answer.
import { localized, t } from '../i18n';
import { navTransition } from '../motion';
import { customEntry, modulePath, pageSlot } from './custom/info';
import { Asks } from './packageAsks';

const FEATURES = '/settings?page=features';
const told = new Set(); // (the server hears of it a moment later, or can't be reached)

/** What to say about these answers: [text, the button's word, where that goes]. */
export function newsOf(news, user) {
  if (news.length > 1) return [t('Your requests were answered'), t('Look'), FEATURES];
  const [a] = news;
  const name = localized(a, 'name');
  if (a.state === 'declined') return [t('{name} was declined', { name }), t('Why?'), FEATURES];
  const m = customEntry(user, a.id);
  const said = t('{name} is installed', { name });
  if (m && !m.enabled) return m.locked ? [said] : [said, t('Turn on'), FEATURES]; // (locked: an admin has to do that first)
  return pageSlot(m?.custom) ? [said, t('Open'), modulePath(m.id)] : [said];
}

/** now(): the person and what Shell has, as it is by then: { user, updateUser, toast, navigate }. */
export function tellNews(now) {
  const tell = () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', tell);
    const { user, updateUser, toast, navigate } = now();
    const news = (user?.asked || []).filter((a) => a.state !== 'waiting' && !a.seen && !told.has(a.ask));
    if (!news.length) return;
    news.forEach((a) => told.add(a.ask));
    const [text, label, to] = newsOf(news, user);
    toast(text, to && { label, onClick: () => navTransition('fade', () => navigate(to)) });
    Asks.seen(news.map((a) => a.ask)).then((asked) => updateUser((u) => ({ ...u, asked })), () => {});
  };
  document.addEventListener('visibilitychange', tell);
  tell();
}
