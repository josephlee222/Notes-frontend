import { useEffect, useRef } from 'react';
import { composing } from '../../composition';
import { MAX_UPLOAD_MB } from '../../config';
import { listOf, num, t, tn } from '../../i18n';
import { allowedUploads } from '../../modules/content';
import { moduleManifest } from '../../modules/state';
import { addUploads, registerInserter } from '../../uploads/queue';
import { canShrinkType } from '../../uploads/shrinkCore';
import { rebase } from '../../merge';
import { useLatest } from '../../useLatest';

const TYPING = 1000; // a pause this long after a key means that no word is being written

/**
 * Files added to the open note. They go to the upload manager (src/uploads/queue.js), which keeps them on this device,
 * sends them and goes on when the note is closed; finished files come back here and go in at the caret.
 *
 *   doc        the note's text (useNoteDoc)
 *   ready      whether the page has the note's text and may change it
 *   insert     puts Markdown in at the caret and takes the person there
 *   contentOn  which content modules are on
 *
 * add(files) takes what was picked, pasted or dropped. takeOut(name, remove) runs remove(), which takes a file out of the
 * text, and offers to undo it.
 */
export function useNoteFiles({ id, doc, ready, insert, richEd, textRef, listRef, selRef, contentOn, toast }) {
  const { latest, change, put, flush } = doc;

  // The title, a comment or the search box: letters would go from there into the text.
  const writingElsewhere = () => document.activeElement !== textRef.current && !!document.activeElement?.matches('textarea, input:not([type=checkbox], [type=file])');
  // Without a jump or the keyboard coming up, unless the text is being written in: long after the file was added, or while
  // something else is written.
  const quietly = (md) => {
    const r = richEd();
    if (r) return r.insertMarkdown(`\n${md}\n`, { focus: r.hasFocus() });
    if (textRef.current && document.activeElement === textRef.current) return insert(`\n${md}\n`);
    const { content } = latest.current;
    const at = Math.min(selRef.current?.[1] ?? content.length, content.length);
    return change({ content: `${content.slice(0, at)}\n${md}\n${content.slice(at)}` });
  };
  // With a file below it a checklist is a text like any other, shown in another editor. Whoever is writing in an item goes
  // on there: put() keeps the caret (useShowText).
  const belowList = (md) => {
    const { content } = latest.current;
    put({ content: `${content}${content.endsWith('\n') ? '' : '\n'}\n${md}\n` });
  };
  const placed = useRef(new Set());
  const placedAt = useRef(0);
  const take = useLatest(async (md, url, late) => {
    const l = latest.current;
    if (!l.loaded || l.deleted) return false;
    if (!l.content.includes(url)) {
      if (placed.current.has(url)) return true; // taken out again before it was stored
      const typing = l.typedAt > placedAt.current && Date.now() - l.typedAt < TYPING;
      if (typing || composing()) return null; // it would break the word off
      if (listRef.current) belowList(md);
      else if (late || writingElsewhere()) quietly(md);
      else insert(`\n${md}\n`);
      if (!l.content.includes(url)) return false; // the editor couldn't write it
      placed.current.add(url);
      placedAt.current = Date.now(); // (what was "typed" just now was the file)
    }
    await flush();
    return l.seen?.content.includes(url) ? true : null;
  });
  useEffect(() => (ready ? registerInserter(id, (...file) => take.current(...file)) : undefined), [id, ready, take]);

  const add = (files) => {
    const { ok: allowed, off } = allowedUploads([...files], contentOn);
    if (off.length) {
      const names = listOf(off.map((m) => t(moduleManifest(m)?.name || m)));
      toast(tn(off.length, '{names} is turned off in Settings › Features', '{names} are turned off in Settings › Features', { names }));
    }
    const big = allowed.filter((f) => f.size > MAX_UPLOAD_MB * 1024 * 1024 && !canShrinkType(f.type));
    const max = num(MAX_UPLOAD_MB);
    if (big.length === 1) toast(t('{name} is too big. Files can be up to {max} MB.', { name: big[0].name, max }));
    else if (big.length) toast(tn(big.length, '{n} file is too big. Files can be up to {max} MB.', '{n} files are too big. Files can be up to {max} MB.', { max }));
    const ok = allowed.filter((f) => !big.includes(f));
    if (ok.length) addUploads(id, ok, { notify: toast });
  };
  const takeOut = (name, remove) => {
    if (!latest.current.loaded || latest.current.deleted) return;
    const before = latest.current.content;
    remove();
    const after = latest.current.content;
    // By the text, not by a step back: so it also works after typing on, or in the other editor.
    toast(t('Removed {name}', { name }), { label: t('Undo'), onClick: () => put({ content: rebase(after, before, latest.current.content) }) });
  };
  return { add, takeOut };
}
