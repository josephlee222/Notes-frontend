import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Box, Button, ButtonBase, Checkbox, Collapse, Divider, IconButton, InputBase } from '@mui/material';
import Close from '@mui/icons-material/Close';
import Add from '@mui/icons-material/Add';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { usePref } from '../prefs';
import { CursorLayer } from './MarkdownField';
import { flashSx } from './flashSx';
import { chevronTransition } from '../motion';
import { parseChecklist } from './checklist';
import { t, tn } from '../i18n';
import { isComposing, isEnter } from '../keys';

const serialize = (items) => items.map((i) => `${i.indent}- [${i.checked ? 'x' : ' '}] ${i.text}`).join('\n');

// Keep-style checklist editing: a tappable box per item, Enter adds the next item,
// Backspace on an empty item removes it.
// With "ticked items to the bottom" on, unticked items come first and ticked ones are grouped
// under a collapsible "N ticked items" header, in the saved text as well as on screen.
// Where each item's text starts in the note's Markdown, for live-editing cursors.
function itemStarts(content) {
  const out = [];
  let off = 0;
  for (const line of (content || '').split('\n')) {
    if (line.trim()) {
      const m = /^\s*[-*+]\s+\[( |x|X)\]\s?/.exec(line);
      out.push({ start: off + (m ? m[0].length : 0), end: off + line.length });
    }
    off += line.length + 1;
  }
  return out;
}

// ref: the caret as offsets in the Markdown (see plainCaret in useShowText): selection() is { start, end }, or null when
// it isn't in an item; select(start, end) puts it there, in whichever item that is now.
export default function ChecklistEditor({ ref, content, onChange, readOnly, autoFocus, cursors, onCursor, focusItem }) {
  const [toBottom] = usePref('tickedToBottom');
  const [showTicked, setShowTicked] = useState(() => localStorage.getItem('notes.checklist.ticked') !== '0');
  const items = parseChecklist(content);
  const starts = itemStarts(content);
  const reportCursor = (i, el) => {
    const st = starts[i];
    if (!onCursor || !st || !el) return;
    onCursor({ start: st.start + el.selectionStart, end: st.start + el.selectionEnd });
  };
  const refs = useRef([]);
  useImperativeHandle(ref, () => ({
    selection() {
      const el = document.activeElement;
      const st = starts[refs.current.indexOf(el)];
      return st ? { start: st.start + el.selectionStart, end: st.start + el.selectionEnd } : null;
    },
    select(start, end) {
      const i = Math.max(0, starts.filter((st) => st.start <= start).length - 1);
      const el = refs.current[i];
      if (!el) return;
      if (document.activeElement !== el) el.focus({ preventScroll: true });
      const at = (o) => Math.max(0, Math.min(o - starts[i].start, el.value.length));
      el.setSelectionRange(at(start), at(end));
    },
  }));
  // Display order: item indexes, unticked first when grouping.
  const order = items.map((_, i) => i);
  if (toBottom) order.sort((a, b) => items[a].checked - items[b].checked);
  const open = order.filter((i) => !toBottom || !items[i].checked);
  const ticked = toBottom ? order.filter((i) => items[i].checked) : [];
  const focusNext = useRef(autoFocus ? { i: open.length ? open[open.length - 1] : items.length - 1, at: 'end' } : null);
  // Opening at one item (from Tasks): show it, scroll to it and give it a brief highlight.
  const [flashI, setFlashI] = useState(null);
  const [seenFocus, setSeenFocus] = useState(null);
  if (seenFocus !== focusItem) {
    setSeenFocus(focusItem);
    if (focusItem != null && items[focusItem]) {
      if (items[focusItem].checked && toBottom && !showTicked) setShowTicked(true);
      setFlashI(focusItem);
    }
  }
  useEffect(() => {
    if (focusItem == null || !items[focusItem]) return;
    requestAnimationFrame(() => {
      const el = refs.current[focusItem];
      if (!el) return;
      el.closest('[role="listitem"]')?.scrollIntoView({ block: 'center' });
      if (!readOnly) {
        el.focus({ preventScroll: true });
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
    const t = setTimeout(() => setFlashI(null), 2800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusItem?.toString()]);

  useEffect(() => {
    const f = focusNext.current;
    if (!f) return;
    focusNext.current = null;
    const el = refs.current[f.i];
    if (!el) return;
    el.focus();
    const pos = f.at === 'end' ? el.value.length : f.at;
    el.setSelectionRange(pos, pos);
  });

  const set = (next, focus) => {
    if (toBottom) {
      // Stable sort, then follow the focused item to its new place.
      const idx = next.map((_, k) => k).sort((a, b) => next[a].checked - next[b].checked);
      if (focus) focus = { ...focus, i: Math.max(0, idx.indexOf(focus.i)) };
      next = idx.map((k) => next[k]);
    }
    if (focus) focusNext.current = focus;
    // The line break at the end stays as it is: two people adding one at once would push the last item's words apart.
    onChange(serialize(next) + (content.endsWith('\n') ? '\n' : ''));
  };
  const step = (i, d) => {
    const p = order.indexOf(i) + d;
    return p >= 0 && p < order.length ? order[p] : null;
  };
  const update = (i, patch) => set(items.map((it, k) => (k === i ? { ...it, ...patch } : it)));

  const onKeyDown = (i, e) => {
    if (isComposing(e)) return; // Enter and the arrow keys are the input method's
    const el = e.target;
    if (isEnter(e) && !e.shiftKey) {
      e.preventDefault();
      const before = items[i].text.slice(0, el.selectionStart);
      const after = items[i].text.slice(el.selectionEnd);
      const next = [...items];
      next.splice(i, 1, { ...items[i], text: before }, { indent: items[i].indent, checked: false, text: after });
      set(next, { i: i + 1, at: 0 });
    } else if (e.key === 'Backspace' && el.selectionStart === 0 && el.selectionEnd === 0 && i > 0 && (!toBottom || items[i - 1].checked === items[i].checked)) {
      e.preventDefault();
      const prev = items[i - 1];
      const next = [...items];
      next.splice(i - 1, 2, { ...prev, text: prev.text + items[i].text });
      set(next, { i: i - 1, at: prev.text.length });
    } else if (e.key === 'ArrowUp' && step(i, -1) != null && el.selectionStart === 0) {
      e.preventDefault();
      refs.current[step(i, -1)]?.focus();
    } else if (e.key === 'ArrowDown' && step(i, 1) != null && el.selectionStart === el.value.length) {
      e.preventDefault();
      refs.current[step(i, 1)]?.focus();
    }
  };

  const onPaste = (i, e) => {
    const text = e.clipboardData?.getData('text');
    if (!text || !text.includes('\n')) return;
    e.preventDefault();
    const pasted = text.split('\n').map((t) => t.replace(/^\s*[-*+]\s+(\[( |x|X)\]\s?)?/, '')).filter((t) => t.trim());
    const next = [...items];
    next.splice(i + 1, 0, ...pasted.map((t) => ({ indent: items[i].indent, checked: false, text: t })));
    if (!items[i].text.trim()) next.splice(i, 1);
    set(next, { i: Math.min(next.length - 1, i + pasted.length - (items[i].text.trim() ? 0 : 1)), at: 'end' });
  };

  const row = (i) => {
    const it = items[i];
    return (
        <Box
          key={i}
          role="listitem"
          sx={{ display: 'flex', alignItems: 'flex-start', pl: it.indent ? 3 : 0, '&:hover .del, &:focus-within .del': { visibility: 'visible' }, ...(flashI === i ? flashSx : {}) }}
        >
          <Checkbox
            checked={it.checked}
            disabled={readOnly}
            onChange={(e) => update(i, { checked: e.target.checked })}
            slotProps={{ input: { 'aria-label': it.text || t('Empty item') } }}
          />
          <Box sx={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex' }}>
          {(cursors || [])
            .filter((c) => starts[i] && c.head >= starts[i].start && c.head <= starts[i].end)
            .map((c) => {
              const st = starts[i].start;
              const clamp = (x) => Math.max(0, Math.min(it.text.length, x - st));
              return (
                <CursorLayer
                  key={`${c.client}:${c.head}:${c.anchor}`}
                  value={it.text}
                  cursor={{ ...c, head: clamp(c.head), anchor: clamp(c.anchor) }}
                  pt="10px"
                  textSx={{ fontSize: 16, lineHeight: 1.5, fontFamily: 'inherit', overflowWrap: 'anywhere' }}
                />
              );
            })}
          <InputBase
            inputRef={(el) => (refs.current[i] = el)}
            onSelect={(e) => reportCursor(i, e.target)}
            value={it.text}
            readOnly={readOnly}
            multiline
            placeholder={t('List item')}
            onChange={(e) => update(i, { text: e.target.value.replace(/\n/g, ' ') })}
            onKeyDown={(e) => onKeyDown(i, e)}
            onPaste={(e) => onPaste(i, e)}
            sx={{ flex: 1, minWidth: 0, fontSize: 16, lineHeight: 1.5, py: '10px', overflowWrap: 'anywhere', ...(it.checked ? { textDecoration: 'line-through', color: 'text.secondary' } : {}) }}
          />
          </Box>
          {!readOnly && (
            <IconButton
              className="del"
              aria-label={it.text ? t('Remove {name}', { name: it.text }) : t('Remove item')}
              onClick={() => set(items.filter((_, k) => k !== i), items.length > 1 ? { i: Math.max(0, i - 1), at: 'end' } : null)}
              sx={{ visibility: { xs: 'visible', md: 'hidden' }, color: 'text.secondary' }}
            >
              <Close fontSize="small" />
            </IconButton>
          )}
        </Box>
    );
  };

  return (
    <Box role="list" aria-label={t('Checklist')} data-checklist="" sx={{ mx: -1.25 }}>
      {open.map(row)}
      {!readOnly && (
        <Button
          startIcon={<Add />}
          color="inherit"
          onClick={() => set([...items, { indent: '', checked: false, text: '' }], { i: items.length, at: 0 })}
          sx={{ ml: 0.5, color: 'text.secondary', fontWeight: 500 }}
        >
          {t('List item')}
        </Button>
      )}
      {ticked.length > 0 && (
        <>
          <Divider sx={{ mx: 1.25, my: 1 }} />
          <ButtonBase
            onClick={() => {
              localStorage.setItem('notes.checklist.ticked', showTicked ? '0' : '1');
              setShowTicked(!showTicked);
            }}
            aria-expanded={showTicked}
            sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 48, px: 1.5, borderRadius: '24px', color: 'text.secondary', typography: 'body2', fontWeight: 500 }}
          >
            <ExpandMore sx={{ transition: chevronTransition, transform: showTicked ? 'none' : 'rotate(-90deg)' }} />
            {tn(ticked.length, '{n} ticked item', '{n} ticked items')}
          </ButtonBase>
          <Collapse in={showTicked}>{ticked.map(row)}</Collapse>
        </>
      )}
    </Box>
  );
}
