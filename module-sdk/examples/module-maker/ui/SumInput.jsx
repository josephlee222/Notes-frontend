// A line to write a sum in ("glasses < goal"), or a text with sums in it ("{glasses} of {goal} glasses"): a menu says what could come next, and under it stands what is wrong or what
// it comes to now.
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, IconButton, Link, Paper, Popper, Tooltip, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import DataObjectRounded from '@mui/icons-material/DataObjectRounded';
import FunctionsRounded from '@mui/icons-material/FunctionsRounded';
import { Icon, isComposing, openMenu, t, tn } from 'notes-kit/react';
import { editData } from '../data/editData.js';
import { iconOfData } from '../layout/icons.js';
import { complete, completionsAt, insertName, missingIn, namesAt, valueNow, valuesAt, wrongIn } from '../layout/sums.js';
import { renameIn, renameInText } from '../made/expr.js';
import { useProject } from '../state/useProject.jsx';
import { TextInput } from './controls.jsx';

const MOST = 60; // rows in the menu
const isPlain = (text) => /^\s*(-?[\d.]+|true|false)\s*$/.test(text); // (nothing to work out)

/**
 * <SumInput label={t('How far')} value onChange mode="sum" project={project} around={view.part} />
 *   mode     'sum', 'yes' (yes or no), 'list', or 'text' for words with sums in {…}
 *   around   the name of the part it belongs to: in a list the fields of its things are names, too. items: the list's own sum, for what a list itself asks of each thing
 *   screen   instead of around, for what belongs to a screen
 *   untouched  it only has what a new one starts with: that is selected with the focus, and data put in takes its place
 *   ofNew    the kind that new data has at first, for mode 'list'
 *   long     several lines (texts); note: what stands under it while nothing is wrong, instead of what it comes to
 * The rest goes to <TextInput>, inputRef too.
 */
export function SumInput({ label, help, value, onChange, mode = 'sum', project, around, items, screen, long = false, untouched = false, ofNew = 'records', placeholder, note, inputRef, inputProps, onFocus, onBlur, ...rest }) {
  const id = useId();
  const open = useProject();
  const own = useRef(null);
  const input = inputRef || own;
  const text = String(value ?? '');
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(-1);
  const [asked, setAsked] = useState(false); // whether the menu may show; 'all': also where nothing has to come
  const [focused, setFocused] = useState(false);
  const next = useRef(null); // where the cursor goes once the new text is there
  const first = useRef(false); // what stood there as the press began that brought the cursor here
  const names = useMemo(() => namesAt(project, { around, items, screen }), [project, around, items, screen]);
  const found = focused && asked ? completionsAt(text, Math.min(caret, text.length), { mode, names, asked: asked === 'all' }) : null;
  const shown = found?.items.slice(0, MOST) || [];
  // (Where nothing is begun, a new one can be made, too: after the names.)
  if (shown.length && !found.word && shown[0].kind !== 'sign') shown.splice(shown.findLastIndex((it) => it.kind === 'name') + 1, 0, { kind: 'new' });
  const isOpen = shown.length > 0;
  // (What was begun is taken with Enter; where nothing is yet, only once the arrows went to something.)
  const at = Math.min(active < 0 && found?.word ? 0 : active, shown.length - 1);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- once after a change that was made here: `next` says whether there was one
  useLayoutEffect(() => {
    if (next.current == null) return;
    input.current?.setSelectionRange(next.current, next.current);
    setCaret(next.current);
    next.current = null;
  });
  const put = (done, again = false) => {
    next.current = done.caret;
    setAsked(again);
    setActive(-1);
    onChange(done.text);
  };
  const take = async (item) => {
    if (item.kind !== 'new') return put(complete(text, found, item, mode), item.kind !== 'name');
    setAsked(false);
    const name = await editData(open, suits);
    return name && setTimeout(() => (input.current?.focus(), put(complete(text, found, { kind: 'name', text: name }, mode))));
  };
  const insert = (e) => {
    const from = untouched ? '' : text;
    const where = input.current && document.activeElement === input.current ? input.current.selectionEnd : from.length;
    const putIn = (name) => setTimeout(() => (input.current?.focus(), put(insertName(from, Math.min(where, from.length), name, mode))));
    const fitting = names.filter((n) => n.from !== 'path' && (mode !== 'list' || text || ['list', 'records'].includes(n.kind)));
    openMenu(
      e,
      [
        ...fitting.map((n) => ({ label: n.name, icon: iconOfData(n.kind), onPick: () => putIn(n.name) })),
        fitting.length > 0 && { divider: true },
        { label: t('New variable…'), icon: AddRounded, onPick: async () => { const name = await editData(open, suits); if (name) putIn(name); } },
      ],
      { label: t('Insert variable') },
    );
  };
  // (What a new one is at first, by where it goes.)
  const suits = mode === 'list' ? { kind: ofNew, of: ['records', 'list'] } : mode === 'yes' && /^\s*(not\s+)?[\p{L}\p{N}_$]*\s*$/u.test(text) ? { kind: 'yesno' } : {};
  const make = async (called) => {
    // (Only what is all of it has to be a list: in sorted(books, order) the order may be anything.)
    const name = await editData(open, { ...(mode !== 'list' || text.trim() === called ? suits : { kind: 'text' }), called });
    if (name && name !== called) onChange((mode === 'text' ? renameInText : renameIn)(text, called, name));
    setTimeout(() => input.current?.focus());
  };
  const onKeyDown = (e) => {
    if (isComposing(e)) return;
    if (!isOpen) {
      if ((e.key === ' ' && (e.ctrlKey || e.metaKey)) || (e.key === 'ArrowDown' && !text)) {
        e.preventDefault();
        setAsked('all');
      }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') setActive((at + (e.key === 'ArrowDown' ? 1 : -1) + shown.length + (at < 0 && e.key === 'ArrowUp' ? 1 : 0)) % shown.length);
    else if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey && at >= 0) take(shown[at]);
    else if (e.key === 'Escape') setAsked(false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const wrong = useMemo(() => wrongIn(text, { mode, names }), [text, mode, names]);
  const now = useMemo(() => (wrong || note || isPlain(text) ? '' : valueNow(text, mode, valuesAt(project, { around, items, screen }))), [wrong, note, text, mode, project, around, items, screen]);
  const says = now?.count != null ? tn(now.count, '= {n} item', '= {n} items') : now?.yes != null ? (now.yes ? t('= Yes') : t('= No')) : now && `= ${now}`;
  // (Not while the next name is being written: it would be wrong with every letter.)
  const missing = wrong && missingIn(text, { mode, names });
  const error = wrong && !(focused && isOpen) && (
    <>
      {t(...wrong)}
      {missing && <Link component="button" type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => make(missing)} sx={{ ml: 1, font: 'inherit', fontWeight: 600, verticalAlign: 'baseline', '@media (pointer: coarse)': { py: 1, my: -1 } }}>{t('Create variable')}</Link>}
    </>
  );
  return (
    <>
      <TextInput
        label={label}
        help={help}
        end={
          <Tooltip title={t('Insert variable')}>
            <IconButton size="small" aria-label={t('Insert variable')} onMouseDown={(e) => e.preventDefault()} onClick={insert} sx={{ minWidth: 32, minHeight: 32, my: '-4px', mr: '-6px', color: 'text.secondary', '@media (pointer: coarse)': { minWidth: 44, minHeight: 40, my: '-8px' } }}>
              <DataObjectRounded sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
        }
        value={text}
        mono={mode !== 'text'}
        placeholder={placeholder}
        multiline={long}
        minRows={long ? 2 : undefined}
        maxRows={long ? 8 : undefined}
        error={error}
        note={note || says}
        {...rest}
        inputRef={input}
        onChange={(now) => {
          setCaret(input.current?.selectionStart ?? now.length);
          setAsked(true);
          setActive(-1);
          onChange(now);
        }}
        onFocus={(e) => {
          setFocused(true);
          if (mode !== 'text' && !text) setAsked(true);
          // (After the press has put the cursor somewhere.)
          const field = e.currentTarget;
          const was = field.value; // (data that is put in right away stays as it is, with the cursor behind it)
          if (untouched) setTimeout(() => document.activeElement === field && field.value === was && field.select());
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          setAsked(false);
          onBlur?.(e);
        }}
        inputProps={{
          spellCheck: mode === 'text',
          ...(mode !== 'text' && { autoCapitalize: 'off', autoCorrect: 'off' }),
          ...inputProps,
          role: 'combobox',
          'aria-autocomplete': 'list',
          'aria-expanded': isOpen,
          'aria-controls': isOpen ? `${id}-menu` : undefined,
          'aria-activedescendant': isOpen && at >= 0 ? `${id}-${at}` : undefined,
          onKeyDown: (e) => (onKeyDown(e), !e.defaultPrevented && inputProps?.onKeyDown?.(e)),
          onSelect: (e) => setCaret(e.currentTarget.selectionStart),
          // (Firefox puts the cursor somewhere only when the button is let go.)
          onPointerDown: (e) => void (first.current = untouched && document.activeElement !== e.currentTarget && e.currentTarget.value),
          onClick: (e) => {
            const field = e.currentTarget;
            if (first.current && first.current === field.value && field.selectionStart === field.selectionEnd) field.select();
            first.current = false;
          },
        }}
      />
      <Popper open={isOpen} anchorEl={() => input.current?.closest('.MuiInputBase-root') || input.current} placement="bottom-start" sx={{ zIndex: 'tooltip' }} modifiers={[{ name: 'offset', options: { offset: [0, 4] } }, { name: 'flip', options: { padding: 8 } }, { name: 'preventOverflow', options: { padding: 8 } }]}>
        <Menu id={id} items={shown} at={at} take={take} project={project} context={{ around, items, screen }} />
      </Popper>
    </>
  );
}

function Menu({ id, items, at, take, project, context }) {
  const get = valuesAt(project, context);
  return (
    <Paper id={`${id}-menu`} role="listbox" aria-label={t('Autocomplete')} elevation={8} onMouseDown={(e) => e.preventDefault()} sx={{ width: 284, maxWidth: 'calc(100vw - 24px)', maxHeight: 'min(272px, 40vh)', overflowY: 'auto', overscrollBehavior: 'contain', borderRadius: '14px', p: 0.75 }}>
      {items.map((item, i) => (
        <Row key={`${item.kind} ${item.text}`} id={`${id}-${i}`} item={item} on={i === at} onPick={() => take(item)} now={item.kind === 'name' ? short(valueNow(item.text, 'sum', get)) : ''} />
      ))}
    </Paper>
  );
}
const short = (text) => (typeof text === 'string' && text.length > 18 ? `${text.slice(0, 17)}…` : text);
const scrollTo = (node) => node?.scrollIntoView({ block: 'nearest' });
const Row = ({ id, item, on, onPick, now }) => (
  <Box
    id={id}
    ref={on ? scrollTo : undefined}
    role="option"
    aria-selected={on}
    onClick={onPick}
    sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 1.25, py: 0.75, minHeight: 38, borderRadius: '10px', cursor: 'pointer', bgcolor: on ? 'action.selected' : 'transparent', '&:hover': { bgcolor: on ? 'action.selected' : 'action.hover' }, '@media (pointer: coarse)': { minHeight: 46 } }}
  >
    {item.kind !== 'sign' && <Icon of={item.kind === 'new' ? AddRounded : item.kind === 'function' ? FunctionsRounded : iconOfData(item.of)} sx={{ fontSize: 18, color: 'text.secondary', flex: 'none' }} />}
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Box component="span" sx={{ ...(item.kind === 'new' ? { fontSize: '0.875rem' } : { fontFamily: 'var(--mono)', fontSize: '0.8125rem' }), fontWeight: 600, overflowWrap: 'anywhere' }}>{item.kind === 'new' ? t('New variable…') : item.kind === 'function' ? item.call : item.text}</Box>
      {item.about && <Typography variant="caption" color="textSecondary" sx={{ display: item.kind === 'sign' ? 'inline' : 'block', ml: item.kind === 'sign' ? 1.5 : 0, lineHeight: 1.35 }}>{t(item.about)}</Typography>}
    </Box>
    {now && <Typography variant="caption" color="textSecondary" noWrap sx={{ maxWidth: 110 }}>{now}</Typography>}
  </Box>
);
