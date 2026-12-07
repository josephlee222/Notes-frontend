import { useEffect, useRef } from 'react';
import { Box, Button, Checkbox, IconButton, InputBase } from '@mui/material';
import Close from '@mui/icons-material/Close';
import Add from '@mui/icons-material/Add';

const TASK = /^(\s*)[-*+]\s+\[( |x|X)\]\s?(.*)$/;

// A note is edited as a checklist when every non-empty line is a checklist item.
export function isChecklist(content) {
  const lines = (content || '').split('\n').filter((l) => l.trim());
  return lines.length > 0 && lines.every((l) => TASK.test(l));
}

export function parseChecklist(content) {
  return (content || '')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => {
      const m = TASK.exec(l);
      return { indent: m[1], checked: m[2] !== ' ', text: m[3] };
    });
}

const serialize = (items) => items.map((i) => `${i.indent}- [${i.checked ? 'x' : ' '}] ${i.text}`).join('\n') + '\n';

// Keep-style checklist editing: a tappable box per item, Enter adds the next item,
// Backspace on an empty item removes it.
export default function ChecklistEditor({ content, onChange, readOnly, autoFocus }) {
  const items = parseChecklist(content);
  const refs = useRef([]);
  const focusNext = useRef(autoFocus ? { i: items.length - 1, at: 'end' } : null);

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
    if (focus) focusNext.current = focus;
    onChange(serialize(next));
  };
  const update = (i, patch) => set(items.map((it, k) => (k === i ? { ...it, ...patch } : it)));

  const onKeyDown = (i, e) => {
    const el = e.target;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const before = items[i].text.slice(0, el.selectionStart);
      const after = items[i].text.slice(el.selectionEnd);
      const next = [...items];
      next.splice(i, 1, { ...items[i], text: before }, { indent: items[i].indent, checked: false, text: after });
      set(next, { i: i + 1, at: 0 });
    } else if (e.key === 'Backspace' && el.selectionStart === 0 && el.selectionEnd === 0 && i > 0) {
      e.preventDefault();
      const prev = items[i - 1];
      const next = [...items];
      next.splice(i - 1, 2, { ...prev, text: prev.text + items[i].text });
      set(next, { i: i - 1, at: prev.text.length });
    } else if (e.key === 'ArrowUp' && i > 0 && el.selectionStart === 0) {
      e.preventDefault();
      refs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowDown' && i < items.length - 1 && el.selectionStart === el.value.length) {
      e.preventDefault();
      refs.current[i + 1]?.focus();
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

  return (
    <Box role="list" aria-label="Checklist" sx={{ mx: -1.25 }}>
      {items.map((it, i) => (
        <Box
          key={i}
          role="listitem"
          sx={{ display: 'flex', alignItems: 'flex-start', pl: it.indent ? 3 : 0, '&:hover .del, &:focus-within .del': { visibility: 'visible' } }}
        >
          <Checkbox
            checked={it.checked}
            disabled={readOnly}
            onChange={(e) => update(i, { checked: e.target.checked })}
            slotProps={{ input: { 'aria-label': it.text || 'Empty item' } }}
          />
          <InputBase
            inputRef={(el) => (refs.current[i] = el)}
            value={it.text}
            readOnly={readOnly}
            multiline
            placeholder="List item"
            onChange={(e) => update(i, { text: e.target.value.replace(/\n/g, ' ') })}
            onKeyDown={(e) => onKeyDown(i, e)}
            onPaste={(e) => onPaste(i, e)}
            sx={{ flex: 1, minWidth: 0, fontSize: 16, lineHeight: 1.5, py: '10px', overflowWrap: 'anywhere', ...(it.checked ? { textDecoration: 'line-through', color: 'text.secondary' } : {}) }}
          />
          {!readOnly && (
            <IconButton
              className="del"
              aria-label={`Remove ${it.text || 'item'}`}
              onClick={() => set(items.filter((_, k) => k !== i), items.length > 1 ? { i: Math.max(0, i - 1), at: 'end' } : null)}
              sx={{ visibility: { xs: 'visible', md: 'hidden' }, color: 'text.secondary' }}
            >
              <Close fontSize="small" />
            </IconButton>
          )}
        </Box>
      ))}
      {!readOnly && (
        <Button
          startIcon={<Add />}
          color="inherit"
          onClick={() => set([...items, { indent: '', checked: false, text: '' }], { i: items.length, at: 0 })}
          sx={{ ml: 0.5, color: 'text.secondary', fontWeight: 500 }}
        >
          List item
        </Button>
      )}
    </Box>
  );
}
