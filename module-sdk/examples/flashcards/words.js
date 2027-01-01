// What this module writes in a way of its own. All else comes from the kit: t(), numbers and dates in the app's language.
import { intl, language, relativeText, t, trouble as reason } from 'notes-kit';

/** "a · b", without the parts that aren't there. */
export const list = (parts) => parts.filter(Boolean).join(' · ');

/** "French": a language's name in the app's language. */
export function languageName(code) {
  try {
    const name = intl('DisplayNames', { type: 'language' }).of(code);
    return name[0].toLocaleUpperCase(language()) + name.slice(1);
  } catch {
    return code;
  }
}

/** "in 10 minutes", "tomorrow", "in 3 days": when a card comes back, seen from now (both in seconds). In a minute at the soonest. */
export const relative = (at, now) => relativeText(Math.max(at, now + 31) * 1000, new Date(now * 1000));

/** Why there are no more new cards today, for `limit` a day. */
export const noneLeft = (limit) => (limit ? t('More new cards tomorrow') : `${t('New cards a day')}: ${t('None')}`);

/** What to tell people about an error from the app: what it means when we know, else `otherwise`. */
export const trouble = (e, otherwise) =>
  reason(e, otherwise, {
    storage_full: t("There is no room left to keep what you've learnt."),
    consent_needed: t('Allow Flashcards to use your notes first.'),
    locked: t("Locked notes can't have cards."),
  });
