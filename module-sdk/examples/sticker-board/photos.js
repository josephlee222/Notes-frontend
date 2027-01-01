// Photos: chosen, pasted or dropped on the board. One is on the board at once, from the device, and is uploaded meanwhile; until then it
// `waits`, which keeps it out of what is saved (store.js).
//
// When the page is left before that, the app goes on with the uploads. What was on its way is noted down under 'late':
// { <id>: { at, boards: { <board>: { <thing>: item } } } }, and is put on its board when the page is opened again (find).
import { el, snack, t, tn } from 'notes-kit';
import { storage, uploads } from 'notes-sdk';
import { PHOTO } from './kinds.js';
import { shrink } from './shrink.js';
import { newId } from './store.js';
import { trouble } from './trouble.js';

const AT_ONCE = 12;
const RETRY = [3_000, 10_000, 30_000];
/** Trying again doesn't help with these. */
const LASTING = ['quota_full', 'not_a_picture', 'too_big', 'unknown_method', 'consent_needed', 'not_declared', 'module_disabled', 'no_module'];
/** An upload that takes longer than this is worth a word. */
const LONG = 1_500;
/** A photo without what is only so on this device. */
function bare(item) {
  const out = { ...item };
  delete out.url;
  delete out.waits;
  return out;
}
/** For so long another device may still come back for its own. */
const DAY = 86_400_000;

/**
 * place(item, at, board): put this new thing on a board, at a point of it or where there is room; gives its id. board(): the open one
 * (board.js). onState(): how many wait changed.
 */
export function createPhotos({ place, board, onState }) {
  const waiting = new Map(); // the address on this device -> { id, file, boards, since, going, tries, timer }
  const became = new Map(); // that address -> the one from the server, or null: it couldn't be uploaded
  const late = new Map(); // id -> { at, boards }: from the last time, not found yet
  let looking = 0; // since when the app is asked for those
  const field = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  document.body.append(field);
  field.addEventListener('change', () => {
    add([...field.files]);
    field.value = '';
  });

  /** at: a point of the board, or where there is room. */
  async function add(files, at = null) {
    const on = board(); // (another may be open by the time they are all there)
    const pictures = files.filter((f) => !f.type || f.type.startsWith('image/'));
    let wrong = files.length - pictures.length;
    // (One after the other: a phone has no memory for ten at once.)
    for (const file of pictures.slice(0, AT_ONCE)) {
      try {
        const { file: small, url, w, h, cut } = await shrink(file);
        const by = PHOTO / Math.max(w, h);
        waiting.set(url, { id: newId(), file: small, boards: new Set([on]), since: Date.now(), going: false, tries: 0, timer: 0 });
        place({ kind: 'photo', url, w: Math.round(w * by), h: Math.round(h * by), frame: cut ? 'bare' : 'print', ...(cut && { cut: true }), waits: true }, at, on);
        setTimeout(onState, LONG + 50);
        upload(url);
      } catch {
        wrong++;
      }
    }
    const said = [];
    if (pictures.length > AT_ONCE) said.push(t('At most {n} pictures can be added at once.', { n: AT_ONCE }));
    if (wrong) said.push(files.length === 1 ? t('This file is not a picture that can be used here.') : tn(wrong, "{n} file wasn't added: it is not a picture that can be used here.", "{n} files weren't added: they are not pictures that can be used here."));
    if (said.length) snack(said.join(' '));
  }

  async function upload(from) {
    const it = waiting.get(from);
    if (!it) return;
    it.going = true;
    const is = (item) => item.url === from;
    try {
      const { url } = await uploads.add(it.file, { id: it.id });
      waiting.delete(from);
      became.set(from, url);
      for (const b of it.boards) b.learn(is, { url }, ['waits']);
      setTimeout(() => URL.revokeObjectURL(from), 60_000);
    } catch (e) {
      it.going = false;
      if (LASTING.includes(e.code)) {
        waiting.delete(from);
        became.set(from, null);
        for (const b of it.boards) b.drop(is);
        snack(trouble(e, t('The photo could not be added.')));
      } else {
        it.timer = setTimeout(() => upload(from), RETRY[Math.min(it.tries++, RETRY.length - 1)]);
      }
    }
    onState();
  }

  return {
    choose: () => field.click(),
    add,
    /** Something keeps one from getting there. */
    get stuck() {
      return [...waiting.values()].some((it) => it.tries > 1);
    },
    /** One has been on its way for a while. */
    get slow() {
      const from = Date.now() - LONG;
      return (looking && looking < from) || [...waiting.values()].some((it) => it.since < from);
    },
    /** The connection is back. */
    again() {
      for (const [url, it] of waiting) {
        if (it.going) continue;
        clearTimeout(it.timer);
        upload(url);
      }
    },
    /** A photo that was copied or taken away while it was on its way, now that it is put on this board: with its address, when that is
     *  known by now; null when it never got there. */
    settled(item, on) {
      waiting.get(item.url)?.boards.add(on);
      if (!became.has(item.url)) return item;
      const url = became.get(item.url);
      return url && { ...bare(item), url };
    },
    /** This board was deleted. */
    leftAlone(on) {
      for (const it of waiting.values()) it.boards.delete(on);
    },
    /** The page is being left. (Only what the app already has can still arrive.) */
    leave() {
      for (const [url, it] of waiting) {
        if (!it.going) continue;
        const boards = {};
        for (const b of it.boards) {
          const things = b.items.filter(([, item]) => item.url === url).map(([id, item]) => [id, bare(item)]);
          if (things.length) boards[b.id] = Object.fromEntries(things);
        }
        if (Object.keys(boards).length) late.set(it.id, { at: Date.now(), boards });
      }
      if (late.size) storage.set('late', Object.fromEntries(late)).catch(() => {});
    },
    /** See what became of those that were on their way when the page was left. bring(board, things): put them there. */
    async find(bring) {
      const kept = Object.entries((await storage.get('late')) || {}).filter(([, it]) => it?.boards);
      if (!kept.length) return;
      for (const [id, it] of kept) late.set(id, it);
      looking = Date.now();
      setTimeout(onState, LONG + 50);
      const find = async ([id, { at, boards }]) => {
        try {
          const { url } = await uploads.again(id);
          for (const [where, things] of Object.entries(boards)) await bring(where, Object.fromEntries(Object.entries(things).map(([key, item]) => [key, { ...item, url }])), at);
          late.delete(id);
        } catch (e) {
          // (One that this app doesn't know may be another device's.)
          const lasting = LASTING.includes(e.code);
          if (lasting) snack(trouble(e, t('The photo could not be added.')));
          if (lasting || !(Date.now() - at < DAY)) late.delete(id);
        }
      };
      await Promise.all(kept.map(find));
      looking = 0;
      onState();
      if (!late.size) await storage.delete('late');
      else if (late.size < kept.length) await storage.set('late', Object.fromEntries(late));
    },
  };
}

/** The pictures in what was pasted or dropped. */
export const picturesIn = (data) => [...(data?.files || [])].filter((f) => f.type.startsWith('image/'));
