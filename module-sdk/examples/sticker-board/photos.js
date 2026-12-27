// Photos: chosen, pasted or dropped on the board. One is on the board at once, from the device, and is uploaded meanwhile; until then it
// `waits`, which keeps it out of what is saved (store.js).
import { el } from './dom.js';
import { t, trouble } from './i18n.js';
import { PHOTO } from './kinds.js';
import { uploads } from './notes-sdk.js';
import { shrink } from './shrink.js';
import { snack } from './snack.js';

const AT_ONCE = 12;
const RETRY = [3_000, 10_000, 30_000];

/**
 * place(item, at): put this new thing at a point of the board, or where there is room; gives its id. board(): the open board (board.js); a
 * photo stays with the one it was put on. onState(): how many wait changed.
 */
export function createPhotos({ place, board, onState }) {
  const waiting = new Map(); // id -> { file, url, board, tries, timer }
  const field = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  document.body.append(field);
  field.addEventListener('change', () => {
    add([...field.files]);
    field.value = '';
  });

  /** at: a point of the board, or where there is room. */
  async function add(files, at = null) {
    const pictures = files.filter((f) => !f.type || f.type.startsWith('image/'));
    if (!pictures.length) return files.length ? snack(t('Only pictures can be put on the board.')) : undefined;
    let wrong = 0;
    // (One after the other: a phone has no memory for ten at once.)
    for (const file of pictures.slice(0, AT_ONCE)) {
      try {
        const { file: small, url, w, h, cut } = await shrink(file);
        const by = PHOTO / Math.max(w, h);
        const id = place({ kind: 'photo', url, w: Math.round(w * by), h: Math.round(h * by), frame: cut ? 'bare' : 'print', ...(cut && { cut: true }), waits: true }, at);
        waiting.set(id, { file: small, url, board: board(), tries: 0, timer: 0 });
        onState();
        upload(id);
      } catch {
        wrong++;
      }
    }
    if (pictures.length > AT_ONCE) snack(t('The first {n} pictures were added.', { n: AT_ONCE }));
    else if (wrong) snack(t('This file is not a picture that can be used here.'));
  }

  async function upload(id) {
    const it = waiting.get(id);
    if (!it) return;
    try {
      const { url } = await uploads.add(it.file);
      waiting.delete(id);
      // (Also for copies that were made of it meanwhile.)
      it.board.learn((item) => item.url === it.url, { url }, ['waits']);
      setTimeout(() => URL.revokeObjectURL(it.url), 60_000);
    } catch (e) {
      const lasting = ['quota_full', 'not_a_picture', 'unknown_method', 'consent_needed', 'forbidden'].includes(e.code);
      if (lasting) {
        waiting.delete(id);
        it.board.drop((item) => item.url === it.url);
        snack(trouble(e, t('The photo could not be added.')));
      } else {
        it.timer = setTimeout(() => upload(id), RETRY[Math.min(it.tries++, RETRY.length - 1)]);
      }
    }
    onState();
  }

  return {
    choose: () => field.click(),
    add,
    /** How many are still on their way, and whether something keeps them from getting there. */
    get waiting() {
      return waiting.size;
    },
    get stuck() {
      return [...waiting.values()].some((it) => it.tries > 1);
    },
    /** The connection is back. */
    again() {
      for (const [id, it] of waiting) {
        if (!it.timer) continue;
        clearTimeout(it.timer);
        it.timer = 0;
        upload(id);
      }
    },
  };
}

/** The pictures in what was pasted or dropped. */
export const picturesIn = (data) => [...(data?.files || [])].filter((f) => f.type.startsWith('image/'));
