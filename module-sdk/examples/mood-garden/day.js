// The card of one day: how it was, in one tap, and a few words about it.
import DELETE from 'notes-kit/icons/DeleteOutlined';
import { button, commas, el, enter, onKeys, t } from 'notes-kit';
import { dayName, isLate, yearOf } from './days.js';
import { plantPicture } from './garden.js';
import { MOODS, moodOf } from './moods.js';
import { MOST_WORDS } from './store.js';

const SOON = 600; // ms after a letter before words are sent
const BUSY = 10 * 60_000; // ms after the last letter until someone who left the cursor there isn't writing any more

/** onMood(day, mood, button), onWords(day, words, soon in ms), onLeave() when the words are done, onRemove(day, whether that
 *  was with the keyboard). */
export function createDayCard({ onMood, onWords, onLeave, onRemove }) {
  const title = el('h2', { tabindex: '-1' });
  const date = el('p', { class: 'when' });
  const remove = button(t('Take the plant out'), { icon: DELETE, round: true, onclick: (e) => onRemove(day, !e.detail) });
  const buttons = MOODS.map((m) =>
    el('button', { class: 'mood', type: 'button', onclick: (e) => onMood(day, m.id, e.currentTarget) }, el('span', { class: 'pot' }, plantPicture(m.id, 'picker')), el('span', { class: 'name' }, t(m.name))),
  );
  const moods = el('div', { class: 'moods', role: 'group' }, buttons);
  const words = el('textarea', { class: 'words', rows: '1', maxlength: String(MOST_WORDS), enterkeyhint: 'enter' });
  const about = el('div', { class: 'about' }, el('div', { class: 'about-inner field' }, words));
  const hint = el('p', { class: 'hint' }, t('One tap plants something for the day. Only you see your garden: it is never part of a note.'));
  const node = el('section', { class: 'card day-card' }, el('div', { class: 'card-head' }, el('div', null, title, date), remove), moods, about, hint);
  let day = null;
  let sent = ''; // the words as the store has them
  let letter = 0; // when the last one was typed

  // (Not the kit's grow(): it has to fit as well when other words come, and when the card gets wider.)
  const fit = () => {
    words.style.height = 'auto';
    words.style.height = `${words.scrollHeight + words.offsetHeight - words.clientHeight}px`;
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
  onKeys(words, { escape: () => words.blur() });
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
      return commas(title.textContent, date.textContent);
    },
    /** Show a day: entry is { mood, words } or null; first: nothing was ever planted. */
    draw({ day: next, today, entry, ready, first }) {
      const other = next !== day;
      if (other && words.value !== sent) send(0);
      day = next;
      const isToday = day === today;
      title.textContent = entry ? t(moodOf(entry.mood).day) : isToday ? t('How was your day?') : t('How was this day?');
      date.textContent = commas(isToday && !isLate() && t('Today'), dayName(day, yearOf(today)));
      remove.hidden = !entry;
      moods.setAttribute('aria-label', commas(title.textContent, date.textContent));
      buttons.forEach((b, i) => {
        b.disabled = !ready;
        b.setAttribute('aria-pressed', String(entry?.mood === MOODS[i].id));
      });
      moods.classList.toggle('chosen', !!entry);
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
      if (other) enter(node.firstChild);
    },
  };
}
