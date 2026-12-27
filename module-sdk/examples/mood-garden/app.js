// The Mood garden page: reads the person's days and shows a month (month.js) or a year (year.js) of them.
import { monthOf, today as dayAt } from './days.js';
import { el, oncePerFrame, rise } from './dom.js';
import { createMonthPage } from './month.js';
import { bar, connect, storage } from './notes-sdk.js';
import { hideSnack } from './snack.js';
import { createStore } from './store.js';
import { setLanguage, t, trouble } from './words.js';
import { createYearPage } from './year.js';

const root = document.getElementById('root');
const notice = el('div', { class: 'notice', role: 'status' });
const drawSoon = oncePerFrame(() => draw());
const store = createStore({ storage, onChange: drawSoon, onState: drawSoon });
let day = dayAt(Date.now());
const today = () => day;
let page = null; // the one on screen
let failed = null; // why the days couldn't be read
let again = 0;
let tries = 0;

/** What the pages need from here. */
const go = {
  /** Whether what the server has was seen: before that, an empty garden may only be one that isn't here yet. */
  loaded: false,
  bar: () => bar.set({ ...page.bar(), back: () => open(month, -1) }),
  /** Read these months, unless they are here. */
  read(names) {
    if (go.loaded) store.open(names).catch(retry);
  },
};
let month = null;
let year = null;

function open(next, way) {
  if (page === next) return;
  page?.leave();
  hideSnack();
  page = next;
  root.replaceChildren(notice, page.node);
  scrollTo(0, 0);
  draw();
  if (way) rise(page.node);
}

function draw() {
  if (!page) return;
  const text = failed ? trouble(failed, t("Your garden can't be read right now. Trying again…")) : store.problem ? trouble(store.problem, t("Your last change isn't saved yet. Trying again…")) : '';
  if (notice.textContent !== text) notice.replaceChildren(...(text ? [el('p', null, text)] : []));
  page.draw();
}

// ---- Reading ---------------------------------------------------------------------------------------------------------

function retry(e) {
  failed = e;
  clearTimeout(again);
  again = setTimeout(load, e.code === 'rate_limited' ? 60_000 : Math.min(3_000 * 2 ** tries++, 60_000));
  drawSoon();
}
async function load() {
  clearTimeout(again);
  try {
    await store.refresh();
    go.loaded = true;
    await store.open([...new Set([monthOf(day), month.month])]);
    failed = null;
    tries = 0;
    drawSoon();
  } catch (e) {
    retry(e);
  }
}

// ---- Start -----------------------------------------------------------------------------------------------------------

connect()
  .then(({ language }) => {
    setLanguage(language);
    document.title = t('Mood garden');
    month = createMonthPage({
      store,
      go,
      today,
      openYear(which) {
        year.show(which);
        open(year, 1);
      },
    });
    year = createYearPage({
      store,
      go,
      today,
      openMonth(which) {
        month.show(which, 0);
        open(month, -1);
      },
    });
    open(month);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') store.flush();
      else {
        newDay();
        load();
      }
    });
    addEventListener('pagehide', () => store.flush());
    addEventListener('online', load);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !e.repeat && page === year) open(month, -1);
    });
    setInterval(newDay, 30_000);
    return load();
  })
  .catch(() => root.replaceChildren(el('div', { class: 'message' }, el('h2', null, 'Mood garden'), el('p', null, 'Open this page from the Notes app.'))));

/** It got four in the morning. */
function newDay() {
  const now = dayAt(Date.now());
  // (Not under the hands of someone who is writing: it comes when they are done.)
  if (now === day || month.typing) return;
  const before = day;
  day = now;
  if (go.loaded) store.open([monthOf(day)]).catch(retry);
  month.newDay(before);
  if (page === year) year.draw();
}
