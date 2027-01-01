import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Box, Button, ButtonBase, Collapse, Divider } from '@mui/material';
import Add from '@mui/icons-material/Add';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { composing } from '../composition';
import { isComposing, isEnter, letterOf } from '../keys';
import { changeEnd } from '../merge';
import { chevronTransition, Flip } from '../motion';
import { usePref } from '../prefs';
import { t, tn } from '../i18n';
import { plainText } from '../tasks';
import { useLatest, useWindowListener } from '../useLatest';
import { clicked } from './checklist/caret';
import { History } from './checklist/history';
import { listSx } from './checklist/listSx';
import { add, blank, dateOf, enter, join, moveBy, moveIn, moveOut, outline, paste, pasted, place, putBack, read, remove, setDate, setText, settle, shown, starts, tick, write } from './checklist/model';
import Row from './checklist/Row';
import RowMenu from './checklist/RowMenu';
import { reveal, useRowDrag } from './checklist/useRowDrag';
import { pickDate } from './pickDate';
import { useShell } from './shell';

const FOLD = 'notes.checklist.ticked'; // '0': the ticked items are folded away
const BREAKS = /\r\n?|[\n\u2028\u2029]/;

/**
 * A note that is only a checklist, edited row by row, with what can be done to it in checklist/model.js. It keeps the list
 * itself and tells the page its text (onChange), so a key press draws the row it is in and nothing else; text that
 * comes from outside is brought in without the rows losing who they are (read). The list hears everything that happens
 * in the rows: they are drawn anew, moved and removed all the time.
 *
 * ref: carets as offsets in the Markdown (see plainCaret in useShowText): selection() is { start, end }, or null when it
 * isn't in an item; select(start, end) puts it there. setMarkdown(text) shows a text from outside. Also undo(), redo(),
 * indent(), outdent(), focus().
 * autoFocus: true, or { start, end } to put the caret at. focusItem: the item to show and mark briefly (from Tasks).
 * live: a ref to the live session (see useLiveSession), whose undo is used while there is one.
 * onHistory({ undo, redo }): what can be taken back now. onLeave(): Backspace in the only, empty item.
 * textNow(): the note's text as the page has it. paper: the colour the page is drawn on.
 */
export default function ChecklistEditor({ paper, ...props }) {
  // (Apart from the list, so that these styles are not worked out for every key.)
  return (
    <Box data-checklist="" sx={listSx} style={{ '--paper': paper }}>
      <List {...props} />
    </Box>
  );
}

function List({ ref, content, onChange, readOnly, autoFocus, cursors, onCursor, focusItem, live, onHistory, onLeave, onNote, textNow }) {
  const [toBottom] = usePref('tickedToBottom');
  const { toast } = useShell();
  const [list, setList] = useState(() => read(content));
  // The row being typed in (key), and for a moment the one the caret is coming from (also).
  const [field, setField] = useState(() => {
    if (!autoFocus || readOnly) return null;
    const { open, ticked } = shown(list.items, outline(list.items), toBottom);
    const i = autoFocus.start === undefined ? (open[open.length - 1] ?? ticked[0]) : itemAt(list, autoFocus.start);
    return { key: list.items[i]?.key };
  });
  const [showTicked, setShowTicked] = useState(() => localStorage.getItem(FOLD) !== '0');
  const [flash, setFlash] = useState(null);
  const [said, setSaid] = useState('');
  const [menu, setMenu] = useState(null);

  const box = useRef(null);
  const now = useRef(list); // the list as it is, also between two renders
  const sent = useRef([]); // texts the page got from here: it hands them back late
  const past = useRef(null);
  const told = useRef('');
  const touch = useRef(false);
  const pressing = useRef(false);
  const passing = useRef(false); // Tab came into an item, and goes on out of it until something else is done there
  const alive = useRef(true);
  const caret = useRef(field && within(list, field.key, autoFocus)); // where it goes once its field is there
  const props = useLatest({ onChange, onCursor, onHistory, onLeave, onNote, textNow, live, readOnly });

  const itemOf = (key) => now.current.items.find((i) => i.key === key);
  const rowOf = (key) => box.current?.querySelector(`[data-item="${key}"]`);
  const keyOf = (el) => el.closest?.('[data-item]')?.dataset.item;
  /** The field that is being typed in, or null. */
  const typingIn = () => {
    const el = document.activeElement;
    return el?.tagName === 'TEXTAREA' && box.current?.contains(el) ? el : null;
  };
  const caretNow = () => {
    const el = typingIn();
    return el && { key: keyOf(el), start: el.selectionStart, end: el.selectionEnd };
  };
  // The places of the items in the part of the list `key` is in, as shown.
  const partOf = (key) => {
    const { items } = now.current;
    const { open, ticked } = shown(items, outline(items), toBottom);
    return ticked.some((i) => items[i].key === key) ? ticked : open;
  };

  // ---- The caret ----

  const placeCaret = () => {
    const to = caret.current;
    caret.current = null;
    const el = to && rowOf(to.key)?.querySelector('textarea');
    if (!el) return;
    if (document.activeElement !== el) el.focus({ preventScroll: !!to.still });
    const at = (o) => Math.max(0, Math.min(o ?? el.value.length, el.value.length));
    el.setSelectionRange(at(to.start), at(to.end ?? to.start));
  };
  // The caret has left an item: it shows as it reads, and a date typed at its end as one.
  const leave = (key) => {
    setField((f) => (f?.also === key ? { key: f.key } : f?.key === key ? null : f));
    const next = settle(now.current, key);
    if (next !== now.current) setList((now.current = next));
  };

  // (Before the page is painted, and within the tap that asked for it: only then does an iPhone bring up its keyboard.)
  useLayoutEffect(() => {
    placeCaret();
    // A field that went with its row to the ticked ones was not left as others are.
    if (field) queueMicrotask(() => [field.key, field.also].forEach((key) => key && caretNow()?.key !== key && leave(key)));
  });

  // Opens the field of an item and puts the caret there. still: without scrolling to it.
  const put = (key, start, end = start, still = false) => {
    caret.current = { key, start, end, still };
    flushSync(() => {
      if (!rowOf(key)) setShowTicked(true); // it is folded away
      setField((f) => (f?.key === key ? f : { key, also: f?.key }));
    });
    placeCaret();
  };

  // ---- The list ----

  // The buttons for undo and redo are the page's: it hears when they turn on or off.
  const tell = () => {
    const state = props.current.live?.current?.history?.() || past.current?.state || { undo: false, redo: false };
    if (told.current === `${state.undo}${state.redo}`) return;
    told.current = `${state.undo}${state.redo}`;
    props.current.onHistory?.(state);
  };
  const send = () => {
    const md = write(now.current);
    sent.current.push(md);
    if (sent.current.length > 64) sent.current.shift();
    props.current.onChange(md);
    tell(); // (a live note knows only now)
  };
  /** Makes a change of the list: one step to undo. to: { key, at } where the caret goes. typing: the item it was typed in
   *  (or true, when words were put in some other way). */
  const commit = (next, to, typing) => {
    const was = now.current;
    if (next !== was) (past.current ||= new History()).add(was, next, typing, typing ? undefined : caretNow(), to && { key: to.key, start: to.at, end: to.at });
    // A field that goes away with the caret in it would close a phone's keyboard: the caret leaves it first.
    if (to && was.items.some((i) => i.key === to.key) && keyOf(document.activeElement) !== to.key) put(to.key, to.at);
    now.current = next;
    if (to) {
      caret.current = { key: to.key, start: to.at, end: to.at };
      flushSync(() => {
        setList(next);
        setField((f) => (f?.key === to.key ? f : { key: to.key, also: f?.key }));
      });
      placeCaret();
    } else if (typing) setList(next);
    else flushSync(() => setList(next));
    if (next !== was) send();
  };
  const commitTo = (got) => got && commit(got.list, got);
  // A change of other items: the caret stays, also when it takes the item the caret is in to the other part of the list.
  const commitAside = (next) => {
    const mine = caretNow();
    commit(next);
    if (mine) put(itemOf(mine.key) ? mine.key : next.items[0].key, mine.start, mine.end, true);
  };

  // A text from outside.
  const take = useCallback((md) => {
    if (md === write(now.current)) return;
    const el = document.activeElement;
    now.current = read(md, now.current.items, el?.tagName === 'TEXTAREA' ? el.closest('[data-item]')?.dataset.item : undefined);
    setList(now.current);
  }, []);
  // Through `content` our own typing comes back too, late; what others typed comes through setMarkdown first.
  useLayoutEffect(() => {
    const i = sent.current.lastIndexOf(content);
    if (i >= 0) sent.current = sent.current.slice(i);
    else take(content);
  }, [content, take]);

  const say = (key) => {
    const { items } = now.current;
    const part = partOf(key);
    const n = part.findIndex((i) => items[i].key === key);
    setSaid(t('{name}, now {n} of {total}', { name: plainText(items[part[n]].text) || t('Empty item'), n: n + 1, total: part.length }));
  };
  // Moves an item (by keys, the menu or the handle), with the caret staying in it.
  const move = (next, key) => {
    if (next === now.current) return;
    commitAside(next);
    if (!rowOf(key)) flushSync(() => setShowTicked(true)); // it went to the ticked ones, which are folded away
    reveal(box.current, rowOf(key));
    say(key);
  };

  // The changes that move an item, as they would be now.
  const moves = {
    in: (key) => moveIn(now.current, key, partOf(key)),
    out: (key) => moveOut(now.current, key),
    up: (key) => moveBy(now.current, key, -1, partOf(key)),
    down: (key) => moveBy(now.current, key, 1, partOf(key)),
  };
  // Moves the item the caret is in (see moves).
  const moveMine = (name) => {
    const key = typingIn() && keyOf(typingIn());
    if (key) move(moves[name](key), key);
  };

  const undo = (redo = false) => {
    if (props.current.live?.current?.undo(redo)) return;
    const was = now.current;
    const step = past.current?.go(was, redo);
    if (!step) return;
    const next = (now.current = step.list);
    const mine = caretNow();
    flushSync(() => setList(next));
    send();
    if (mine && step.caret && itemOf(step.caret.key)) return void put(step.caret.key, step.caret.start, step.caret.end);
    // To what changed. When that is where an item stands or its box, a caret in it has its place already (and is put there
    // again when its row went elsewhere on the page).
    const at = changeEnd(write(was), write(next));
    const i = itemAt(next, at);
    const { key, text } = next.items[i];
    if (!mine) rowOf(key)?.scrollIntoView({ block: 'nearest' });
    else if (key !== mine.key || text !== was.items.find((item) => item.key === key).text) put(key, at < starts(next)[i] ? text.length : at - starts(next)[i]);
    else if (!typingIn()) put(key, mine.start, mine.end);
  };

  const select = (start, end = start) => {
    const { key } = now.current.items[itemAt(now.current, start)];
    const to = within(now.current, key, { start, end });
    put(key, to.start, to.end, true);
  };
  useImperativeHandle(ref, () => ({
    selection() {
      const at = caretNow();
      const from = at && starts(now.current)[now.current.items.findIndex((i) => i.key === at.key)];
      return at && { start: from + at.start, end: from + at.end };
    },
    select,
    // own: the person did it (a restored version): a step for undo.
    setMarkdown(md, { own } = {}) {
      const was = now.current;
      sent.current = sent.current.filter((s) => s !== md);
      flushSync(() => take(md));
      if (!own || now.current === was) return;
      (past.current ||= new History()).add(was, now.current);
      tell();
    },
    undo: () => undo(),
    redo: () => undo(true),
    indent: () => moveMine('in'),
    outdent: () => moveMine('out'),
    /** At the start of the first item. */
    focus() {
      const { items } = now.current;
      const { open, ticked } = shown(items, outline(items), toBottom);
      put(items[open[0] ?? ticked[0]].key, 0);
    },
    // For finding words in it (pages/note/find): the rows on the page, the words of those that are folded away, and bringing them out.
    box: box.current,
    folded() {
      const { items } = now.current;
      return showTicked ? [] : shown(items, outline(items), toBottom).ticked.map((i) => plainText(items[i].text));
    },
    unfold: () => setShowTicked(true),
  }));
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => tell());

  // Takes an item out with what is under it, and offers it back.
  const takeOut = (key) => {
    const { items } = now.current;
    const part = partOf(key);
    const { list: next, gone } = remove(now.current, key);
    const n = part.findIndex((i) => items[i].key === key);
    // Where the caret was, or the cross that was pressed with a key, is gone: on to the item above, or the next one.
    const near = items[part[n - 1] ?? part[n + gone.items.length]] || next.items[0];
    const lost = gone.items.some((i) => i.key === keyOf(document.activeElement));
    if (lost && next.items.some((i) => i.key === near.key)) commit(next, { key: near.key, at: near.text.length });
    else commitAside(next);
    if (gone.items.every(blank)) return;
    const same = (l) => l.items.filter((i) => i.text === gone.items[0].text && i.due === gone.items[0].due).length;
    const left = same(next);
    const back = () => {
      // The checklist may have been left since: then it goes in the text as the page has it now.
      if (!alive.current) now.current = read(props.current.textNow(), now.current.items);
      if (same(now.current) <= left) commitAside(putBack(now.current, gone)); // (more: undo brought it back already)
    };
    toast(tn(gone.items.length, 'Item removed', '{n} items removed'), { label: t('Undo'), onClick: back });
  };

  // ---- What happens in the rows ----

  // onBox: with the keyboard, the focus being on the box. When the item moves to the other part of the list, the focus or
  // the caret in it (and with that a phone's keyboard) goes on to the next one.
  const ticks = (key, checked, onBox) => {
    const mine = caretNow();
    const part = rowOf(key).parentElement;
    const n = [...part.children].indexOf(rowOf(key));
    commit(tick(now.current, key, checked));
    if (onBox ? rowOf(key)?.contains(document.activeElement) : !mine || typingIn()) return;
    const same = rowOf(mine ? mine.key : key);
    const stays = same?.parentElement === part;
    const to = stays ? same : (part.isConnected && part.children[Math.min(n, part.children.length - 1)]) || same;
    if (!to) box.current.querySelector('.cl-add').focus(); // (all done, and folded away)
    else if (!mine) to.querySelector('input').focus();
    else if (stays) put(mine.key, mine.start, mine.end, true);
    else put(to.dataset.item, undefined, undefined, true);
  };

  const typed = (key, el, kind) => {
    const lines = el.value.split(BREAKS);
    if (lines.length === 1 || composing()) {
      // (Pasted words are a step of their own.)
      commit(setText(now.current, key, lines.join(' ')), null, /Paste|Drop/.test(kind) || key);
      return;
    }
    // A line break that no Enter key announced: some phone keyboards, dictation, text dropped in.
    let to = { list: setText(now.current, key, lines[0]), key, at: 0 };
    for (const line of lines.slice(1)) {
      const before = to.list.items.find((i) => i.key === to.key).text;
      const whole = setText(to.list, to.key, before + line);
      to = enter(whole, to.key, before.length, before.length) || { ...to, list: whole };
    }
    commitTo(to);
  };

  const onKeyDown = (e) => {
    const el = e.target;
    if (e.key !== 'Tab' && e.key !== 'Shift') passing.current = false;
    if (el.tagName !== 'TEXTAREA' || isComposing(e)) return; // Enter, Tab and the arrow keys are the input method's then
    const key = keyOf(el);
    const { items } = now.current;
    const part = partOf(key);
    const n = part.findIndex((i) => items[i].key === key);
    const item = items[part[n]];
    const [above, below] = [items[part[n - 1]], items[part[n + 1]]];
    const { selectionStart: start, selectionEnd: end } = el;
    const [first, last] = [end === 0, start === el.value.length];
    const oneLine = el.clientHeight - 20 < 1.5 * parseFloat(getComputedStyle(el).lineHeight); // (20: its padding)
    const go = (to, at) => to && put(to.key, Math.min(at, to.text.length));
    const modified = e.ctrlKey || e.metaKey || e.altKey;
    let done = true;
    if (e.key === 'Tab' && passing.current) return;
    if (isEnter(e) && !modified) commitTo(enter(now.current, key, start, end));
    else if (isEnter(e) && !e.altKey) ticks(key, !item.checked);
    else if (e.key === 'Tab' && !modified) moveMine(e.shiftKey ? 'out' : 'in');
    else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) moveMine(e.key === 'ArrowUp' ? 'up' : 'down');
    else if (e.key === 'Backspace' && first && above && (blank(item) || above.checked === item.checked)) commitTo(join(now.current, key, above.key));
    else if (e.key === 'Backspace' && first && !above && blank(item)) {
      if (items.length === 1) props.current.onLeave?.();
      else if (below && outline(items).ends[part[n]] === part[n] + 1) commit(remove(now.current, key).list, { key: below.key, at: 0 });
    } else if (e.key === 'Delete' && last && start === end && below && (blank(below) || below.checked === item.checked)) commitTo(join(now.current, below.key, key));
    else if (modified || e.shiftKey) done = false;
    else if (e.key === 'ArrowUp' && (first || oneLine) && above) go(above, start);
    else if (e.key === 'ArrowDown' && (last || oneLine) && below) go(below, start);
    else if (e.key === 'ArrowLeft' && first && above) go(above, Infinity);
    else if (e.key === 'ArrowRight' && last && start === end && below) go(below, 0);
    else done = false;
    if (done) e.preventDefault();
  };

  // Undo works here also when the caret is nowhere, as after a press on a cross.
  useWindowListener('keydown', (e) => {
    const k = letterOf(e);
    if (readOnly || !(e.ctrlKey || e.metaKey) || e.altKey || (k !== 'z' && k !== 'y') || isComposing(e)) return;
    const elsewhere = e.target.closest?.('input, textarea, [contenteditable], .MuiModal-root');
    if (elsewhere && !box.current.contains(elsewhere)) return;
    e.preventDefault();
    undo(e.shiftKey || k === 'y');
  });

  const pickDue = (key, near) => {
    const back = caretNow();
    const picked = (d) => {
      if (!itemOf(key)) return;
      commit(setDate(now.current, key, d));
      if (back && itemOf(back.key)) put(back.key, back.start, back.end, true);
      else if (!near.isConnected) rowOf(key)?.querySelector('button').focus(); // (the chip of a date that was cleared)
    };
    pickDate(dateOf(itemOf(key)), picked, near);
  };
  const openMenu = (key, el) => {
    const back = caretNow();
    const can = Object.fromEntries(Object.entries(moves).map(([name, change]) => [name, change(key) !== now.current]));
    setMenu({ key, el, can, date: dateOf(itemOf(key)), back, keep: touch.current && !!back, open: true });
  };
  // It closes first: until then it holds on to the focus, which goes back to where it was.
  const closeMenu = (name) => {
    const { key, el, back } = menu;
    flushSync(() => setMenu({ ...menu, open: false }));
    if (back) put(back.key, back.start, back.end);
    else el.focus();
    if (!itemOf(key) || !name) return;
    if (name === 'date') pickDue(key, el);
    else if (name === 'undate') commit(setDate(now.current, key, null));
    else if (name === 'remove') takeOut(key);
    else {
      move(moves[name](key), key);
      if (!back && !el.isConnected) rowOf(key).querySelector('.cl-grip').focus(); // (its row went to the other part)
    }
  };
  const onClick = (e) => {
    const key = keyOf(e.target);
    const button = e.target.closest('[data-does]');
    const does = button?.dataset.does;
    if (does === 'fold') {
      localStorage.setItem(FOLD, showTicked ? '0' : '1');
      setShowTicked(!showTicked);
    }
    if (readOnly) return;
    if (does === 'add') commitTo(add(now.current));
    if (!key) return;
    if (does === 'remove') return takeOut(key);
    if (does === 'date') return pickDue(key, button);
    if (does === 'menu') return openMenu(key, button);
    const el = e.target.closest('.cl-main')?.querySelector('.cl-text');
    if (el && el !== e.target) put(key, ...(el.tagName === 'TEXTAREA' ? [el.value.length] : clicked(el, itemOf(key).text, e)));
    else if (el?.tagName === 'DIV') put(key, ...clicked(el, itemOf(key).text, e));
  };

  const drag = useRowDrag(
    box,
    (key) => {
      const { items } = now.current;
      const i = items.findIndex((item) => item.key === key);
      if (i < 0 || props.current.readOnly) return null;
      const { levels, ends } = outline(items);
      return { rows: partOf(key).map((k) => ({ key: items[k].key, level: levels[k] })), count: ends[i] - i };
    },
    (key, after, to) => move(place(now.current, key, after, to), key),
  );

  // Opened at one item: show it, and give it a brief highlight.
  useEffect(() => {
    const item = focusItem == null ? null : now.current.items[focusItem];
    if (!item) return undefined;
    if (item.checked) setShowTicked(true);
    setFlash(item.key);
    requestAnimationFrame(() => {
      rowOf(item.key)?.scrollIntoView({ block: 'center' });
      if (!props.current.readOnly) put(item.key, item.text.length, item.text.length, true);
    });
    const over = setTimeout(() => setFlash(null), 2800);
    return () => clearTimeout(over);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusItem]);

  // ---- What is shown ----

  const { items } = list;
  const lines = useMemo(() => outline(items), [items]);
  const { open, ticked } = useMemo(() => shown(items, lines, toBottom), [items, lines, toBottom]);
  // (Changes when a row goes somewhere else, not when one is typed in.)
  const order = useMemo(() => [open, ticked].map((part) => part.map((i) => `${items[i].key}:${lines.levels[i]}`).join()).join('|'), [open, ticked, items, lines]);
  const from = cursors?.length ? starts(list) : null;
  const openNote = useCallback((title) => props.current.onNote?.(title), [props]);
  const row = (i) => {
    const item = items[i];
    const here = from && cursors.filter((c) => c.head >= from[i] && c.head <= from[i] + item.text.length + item.due.length);
    const shared = !!here?.length;
    return (
      <Row
        key={item.key}
        item={item}
        level={lines.levels[i]}
        field={!readOnly && (field?.key === item.key || field?.also === item.key)}
        flash={flash === item.key}
        cursors={shared ? here : undefined}
        start={shared ? from[i] : undefined}
        readOnly={!!readOnly}
        onNote={openNote}
      />
    );
  };

  return (
    <div
      ref={box}
      className={readOnly ? 'cl-list cl-reading' : 'cl-list'}
      onClick={onClick}
      onKeyDown={onKeyDown}
      onChange={(e) => {
        const key = keyOf(e.target);
        if (e.target.type === 'checkbox') ticks(key, e.target.checked, e.target.matches(':focus-visible'));
        else if (e.target.tagName === 'TEXTAREA') typed(key, e.target, e.nativeEvent.inputType);
      }}
      onPaste={(e) => {
        const el = e.target;
        const rows = el.tagName === 'TEXTAREA' && pasted(e.clipboardData?.getData('text/plain') || '');
        if (!rows) return;
        e.preventDefault();
        commitTo(paste(now.current, keyOf(el), el.selectionStart, el.selectionEnd, rows));
      }}
      onSelect={(e) => {
        const el = e.target;
        if (el.tagName !== 'TEXTAREA') return;
        const at = starts(now.current)[now.current.items.findIndex((i) => i.key === keyOf(el))];
        if (at !== undefined) onCursor?.({ start: at + el.selectionStart, end: at + el.selectionEnd });
      }}
      onFocus={(e) => {
        // Reached with the keyboard. (A click opens the field itself, with the caret where it was.)
        if (pressing.current || !e.target.matches('div.cl-text')) return;
        passing.current = true;
        put(keyOf(e.target));
      }}
      onBlur={(e) => {
        // (When the whole window loses the focus, the field keeps it, for when the window is back.)
        if (e.target.tagName !== 'TEXTAREA' || document.activeElement === e.target) return;
        leave(keyOf(e.target));
      }}
      onPointerDown={(e) => {
        touch.current = e.pointerType !== 'mouse';
        passing.current = false;
        const grip = e.target.closest('.cl-grip');
        if (grip) drag.start(e, keyOf(grip));
      }}
      onMouseDown={(e) => {
        // Boxes and buttons leave the caret, and a phone's keyboard, where they are; so does a finger on another item until its
        // field is there to take over. A mouse can select words anywhere.
        if (e.target.tagName !== 'TEXTAREA' && (touch.current || !e.target.closest('.cl-text'))) e.preventDefault();
        pressing.current = true;
        setTimeout(() => (pressing.current = false));
      }}
      onContextMenu={(e) => touch.current && e.target.closest('.cl-grip') && e.preventDefault()}
    >
      <Flip box={box} on={order} />
      <div className="cl-slot" />
      <div role="list" aria-label={t('Checklist')}>
        {open.map(row)}
      </div>
      {!readOnly && <AddButton />}
      {ticked.length > 0 && (
        <>
          <Fold n={ticked.length} open={showTicked} />
          <Collapse in={showTicked} unmountOnExit>
            <div role="list" aria-label={tn(ticked.length, '{n} ticked item', '{n} ticked items')}>
              {ticked.map(row)}
            </div>
          </Collapse>
        </>
      )}
      {menu && <RowMenu {...menu} onPick={closeMenu} onClose={() => closeMenu()} onClosed={() => setMenu(null)} />}
      <div className="cl-said" role="status">
        {said}
      </div>
    </div>
  );
}

const AddButton = memo(function AddButton() {
  return (
    <div data-flip="add">
      <Button className="cl-add" data-does="add" startIcon={<Add />} color="inherit">
        {t('List item')}
      </Button>
    </div>
  );
});

// Shows and hides the ticked items.
const Fold = memo(function Fold({ n, open }) {
  return (
    <div data-flip="ticked">
      <Divider sx={{ mx: '20px', my: 1 }} />
      <ButtonBase className="cl-fold" data-does="fold" aria-expanded={open}>
        <ExpandMore sx={{ transition: chevronTransition, transform: open ? 'none' : 'rotate(-90deg)' }} />
        {tn(n, '{n} ticked item', '{n} ticked items')}
      </ButtonBase>
    </div>
  );
});

// The item whose line a place in the Markdown is in.
function itemAt(list, at) {
  const i = starts(list).findIndex((start, k) => at <= start + list.items[k].text.length + list.items[k].due.length);
  return i < 0 ? list.items.length - 1 : i;
}
// A selection in the Markdown as one in the words of an item.
function within(list, key, { start, end }) {
  const from = starts(list)[list.items.findIndex((i) => i.key === key)];
  return { key, start: start === undefined ? undefined : Math.max(0, start - from), end: end === undefined ? undefined : Math.max(0, end - from) };
}
