// The card of one day: how it was, in one tap, and a few words about it.
import { isLate, yearOf } from './days.js';
import { animate, el, icon, isComposing } from './dom.js';
import { plantPicture } from './garden.js';
import { MOODS, moodOf } from './moods.js';
import { MOST_WORDS } from './store.js';
import { dayName, t, together } from './words.js';

const SOON = 600; // ms after the last letter before words are sent

/** onMood(day, mood, button), onWords(day, words, soon in ms), onRemove(day). */
export function createDayCard({ onMood, onWords, onRemove }) {
  const title = el('h2', { tabindex: '-1' });
  const date = el('p', { class: 'when' });
  const remove = el('button', { class: 'icon-button', type: 'button', onclick: () => onRemove(day) }, icon('delete'));
  const buttons = MOODS.map((m) =>
    el('button', { class: 'mood', type: 'button', onclick: (e) => onMood(day, m.id, e.currentTarget) }, el('span', { class: 'pot' }, plantPicture(m.id, 'picker')), el('span', { class: 'name' })),
  );
  const moods = el('div', { class: 'moods', role: 'group' }, buttons);
  const words = el('textarea', { class: 'field', rows: '1', maxlength: String(MOST_WORDS), enterkeyhint: 'enter' });
  const about = el('div', { class: 'about' }, el('div', { class: 'about-inner' }, words));
  const hint = el('p', { class: 'hint' });
  const node = el('section', { class: 'card day-card' }, el('div', { class: 'card-head' }, el('div', null, title, date), remove), moods, about, hint);
  let day = null;
  let sent = ''; // the words as the store has them

  const fit = () => {
    words.style.height = 'auto';
    words.style.height = `${words.scrollHeight}px`;
  };
  const send = (soon) => {
    if (words.value === sent) return;
    sent = words.value;
    onWords(day, sent, soon);
  };
  words.addEventListener('input', () => {
    fit();
    send(SOON);
  });
  words.addEventListener('blur', () => onWords(day, words.value, 0));
  words.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !isComposing(e)) words.blur();
  });
  new ResizeObserver(fit).observe(about);

  return {
    node,
    get typing() {
      return document.activeElement === words;
    },
    focus: () => title.focus({ preventScroll: true }),
    /** Show a day: entry is { mood, words } or null; first: nothing was ever planted. */
    draw({ day: next, today, entry, ready, first }) {
      const other = next !== day;
      if (other && words.value !== sent) send(0);
      day = next;
      const isToday = day === today;
      const name = dayName(day, yearOf(today));
      title.textContent = entry ? t(moodOf(entry.mood).day) : isToday ? t('How was your day?') : t('How was this day?');
      date.textContent = together(isToday && !isLate(Date.now()) && t('Today'), name);
      remove.hidden = !entry;
      remove.title = t('Take the plant out');
      remove.setAttribute('aria-label', remove.title);
      moods.setAttribute('aria-label', title.textContent);
      buttons.forEach((b, i) => {
        const m = MOODS[i];
        b.disabled = !ready;
        b.setAttribute('aria-pressed', String(entry?.mood === m.id));
        b.lastChild.textContent = t(m.name);
      });
      moods.classList.toggle('chosen', !!entry);
      hint.textContent = t('One tap plants something for the day. Only you see your garden: it is never part of a note.');
      hint.hidden = !first || !!entry || !ready;
      words.placeholder = isToday ? t('A few words about today') : t('A few words about this day');
      words.setAttribute('aria-label', words.placeholder);
      // (Not while it is being typed in: what is there is newer.)
      const stored = entry?.words || '';
      if (other || (stored !== sent && document.activeElement !== words)) {
        words.value = sent = stored;
        fit();
      }
      about.classList.toggle('open', !!entry);
      about.inert = !entry;
      if (other) animate(node.firstChild, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
    },
  };
}
