// The Mood garden page: reads the person's days and shows a month (month.js) or a year (year.js) of them.
import { enter, hideSnack, isEscape, makeNotice, oncePerFrame, onNewDay, pageLife, say, start, t, today as dayNow, trouble } from 'notes-kit';
import { bar, storage } from 'notes-sdk';
import { DAY_ENDS, monthOf } from './days.js';
import { createMonthPage } from './month.js';
import { createStore } from './store.js';
import { TEXTS } from './texts.js';
import { createYearPage } from './year.js';

const root = document.getElementById('root');
const notice = makeNotice();
const drawSoon = oncePerFrame(draw, { hold: true });
const store = createStore({ storage, onChange: drawSoon, onState: drawSoon });
let day = dayNow({ endsAt: DAY_ENDS });
const today = () => day;
let month = null;
let year = null;
let page = null; // the one on screen
let failed = null; // why the days couldn't be read
let again = 0;
let tries = 0;
let wanted = []; // the months that were asked for last: read as soon as anything can be

/** What the pages need from here. */
const go = {
  /** Whether what the server has was seen: before that, an empty garden may only be one that isn't here yet. */
  loaded: false,
  bar() {
    const has = page.bar();
    page.node.setAttribute('aria-label', has.title);
    bar.set({ ...has, back: () => open(month, -1) });
  },
  /** Read these months, unless they are here. */
  read(names) {
    wanted = names;
    if (go.loaded) store.open(names).catch(retry);
  },
};

function open(next, way) {
  if (page === next) return;
  page?.leave();
  hideSnack();
  page = next;
  root.replaceChildren(notice.el, page.node);
  scrollTo(0, 0);
  draw();
  if (!way) return;
  enter(page.node);
  // What was pressed is gone; the keys go on from here. (Without the focus, as after a touch, a frame may not take it.)
  if (document.hasFocus()) page.node.focus({ preventScroll: true });
  else say(page.bar().title);
}

/** Why the days can't be read, or else why they aren't saved, in words. */
function wrong() {
  const own = { storage_full: t('There is no room left to keep your days.'), consent_needed: t('Allow Mood garden to keep its own data first.') };
  if (failed) return trouble(failed, t("Your garden can't be read right now. Trying again…"), own);
  return store.problem ? trouble(store.problem, t("Your last change isn't saved yet. Trying again…"), own) : '';
}
function draw() {
  if (notice.show(wrong())) document.body.style.setProperty('--notice', `${notice.el.offsetHeight}px`);
  page.draw();
}

// ---- Reading ---------------------------------------------------------------------------------------------------------
// (Not with the kit's retrying(), which waits for a reading that is on its way. After a phone slept that one may never get an answer, and whoever comes
// back wants to see what is there now.)

function retry(e) {
  failed = e;
  clearTimeout(again);
  again = setTimeout(load, e.code === 'rate_limited' ? 60_000 : Math.min(3_000 * 2 ** tries++, 60_000));
  drawSoon();
}
async function load() {
  clearTimeout(again);
  try {
    await store.refresh(month.month);
    go.loaded = true;
    await store.open([...new Set([monthOf(day), month.month, ...wanted])]);
    failed = null;
    tries = 0;
    drawSoon();
  } catch (e) {
    retry(e);
  }
}

// ---- Start -----------------------------------------------------------------------------------------------------------

start({
  title: 'Mood garden',
  texts: TEXTS,
  run() {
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
    // (Not under the hands of someone who is writing: it comes when they are done.)
    onNewDay(
      (now, before) => {
        day = now;
        if (go.loaded) store.open([monthOf(day)]).catch(retry);
        month.newDay(before);
        if (page !== month) page.draw();
      },
      { endsAt: DAY_ENDS, busy: () => page.busy },
    );
    pageLife({
      leave: store.flush,
      back: load,
      online() {
        store.flush();
        load();
      },
    });
    document.addEventListener('keydown', (e) => isEscape(e) && !e.repeat && open(month, -1));
    return load();
  },
});
