// The card of one day: how it was, in one tap, and a few words about it.
import { isLate, yearOf } from './days.js';
import { animate, el, icon, isComposing } from './dom.js';
import { plantPicture } from './garden.js';
import { MOODS, moodOf } from './moods.js';
import { MOST_WORDS } from './store.js';
import { dayName, t, together } from './words.js';

const SOON = 600; // ms after a letter before words are sent
const BUSY = 10 * 60_000; // ms after the last letter until someone who left the cursor there isn't writing any more

/** onMood(day, mood, button), onWords(day, words, soon in ms), onLeave() when the words are done, onRemove(day, whether that
 *  was with the keyboard). */
export function createDayCard({ onMood, onWords, onLeave, onRemove }) {
  const title = el('h2', { tabindex: '-1' });
  const date = el('p', { class: 'when' });
  const remove = el('button', { class: 'icon-button', type: 'button', onclick: () => onRemove(day, remove.matches(':focus-visible')) }, icon('delete'));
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
  let letter = 0; // when the last one was typed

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
    letter = Date.now();
    fit();
    send(SOON);
  });
  words.addEventListener('blur', () => onLeave());
  words.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !isComposing(e)) words.blur();
  });
  new ResizeObserver(fit).observe(about);

  return {
    node,
    /** The cursor is in the words. */
    get typing() {
      return document.activeElement === words;
    },
    /** They are being written. */
    get busy() {
      return document.activeElement === words && Date.now() - letter < BUSY;
    },
    focus: () => title.focus({ preventScroll: true }),
    /** What it says of its day. */
    get about() {
      return together(title.textContent, date.textContent);
    },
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
      moods.setAttribute('aria-label', together(title.textContent, date.textContent));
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
      // (Every letter is in the store at once, so what differs came from another device, also when the cursor is here.)
      const stored = entry?.words || '';
      if (other || stored !== sent) {
        words.value = sent = stored;
        fit();
      }
      about.classList.toggle('open', !!entry);
      about.inert = !entry;
      if (other) animate(node.firstChild, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
    },
  };
}
