// The controls of the properties panel that are more than a line or a menu.
import { useEffect, useId, useRef, useState } from 'react';
import { Box, Button, ButtonBase, IconButton, InputBase, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import AddReactionOutlined from '@mui/icons-material/AddReactionOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
import DragIndicatorRounded from '@mui/icons-material/DragIndicatorRounded';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import LinkRounded from '@mui/icons-material/LinkRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import { Icon, isEnter, t } from 'notes-kit/react';
import { plainNumber } from '../data/values.js';
import { useProject } from '../state/useProject.jsx';
import { Labelled } from '../ui/controls.jsx';
import { iconName } from '../ui/icons/name.js';
import { pickIcon } from '../ui/pickIcon.js';
import { pickPicture } from '../ui/pickPicture.js';
import { SumInput } from '../ui/SumInput.jsx';

const box = { border: 1, borderColor: 'divider', borderRadius: '12px', bgcolor: 'background.paper', minHeight: 44, width: '100%' };
const press = { ...box, justifyContent: 'flex-start', gap: 1, px: 1.5, fontSize: '1rem', textAlign: 'start', transition: 'border-color 150ms', '&:hover': { borderColor: 'text.primary' } };
const cut = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 };

/** An icon: { name, d } or nothing. */
export function IconInput({ label, help, value, onChange, needed }) {
  const id = useId();
  const pick = async () => {
    const icon = await pickIcon({ value, needed });
    if (icon !== undefined && (icon || !needed)) onChange(icon ?? undefined);
  };
  return (
    <Labelled label={<span id={`${id}-name`}>{label}</span>} help={help}>
      <ButtonBase id={id} aria-labelledby={`${id}-name ${id}`} aria-haspopup="dialog" onClick={pick} sx={press}>
        {value?.d ? <Icon of={value.d} sx={{ fontSize: 20 }} /> : <AddReactionOutlined sx={{ fontSize: 20, color: 'text.secondary' }} />}
        <Box component="span" sx={{ ...cut, color: value?.d ? undefined : 'text.secondary' }}>{value?.d ? (value.name ? iconName(value.name) : t('Own icon')) : t('None')}</Box>
        <KeyboardArrowDownRounded sx={{ fontSize: 20, color: 'text.secondary', mr: -0.5 }} />
      </ButtonBase>
    </Labelled>
  );
}

/** A number with minus and plus. Empty is fine where there is no start value. */
export function NumberInput({ label, help, value, onChange, min = -Infinity, max = Infinity, start }) {
  const id = useId();
  const [typed, setTyped] = useState(null);
  const shown = value ?? start;
  const put = (n) => onChange(Math.min(Math.max(n, min), max));
  const done = () => {
    const n = Number(plainNumber(typed));
    if (typed != null) {
      if (!typed.trim()) onChange(undefined);
      else if (Number.isFinite(n)) put(n);
    }
    setTyped(null);
  };
  const button = (way, icon, name) => (
    <IconButton size="small" aria-label={name} disabled={way < 0 ? (shown ?? 0) <= min : (shown ?? 0) >= max} onClick={() => put((shown ?? 0) + way)} sx={{ minWidth: 40, minHeight: 40 }}>
      <Icon of={icon} sx={{ fontSize: 20 }} />
    </IconButton>
  );
  return (
    <Labelled label={label} help={help} htmlFor={id}>
      <Box sx={{ ...box, display: 'flex', alignItems: 'center', px: '1px', '&:focus-within': { borderColor: 'primary.main', boxShadow: (theme) => `inset 0 0 0 1px ${theme.palette.primary.main}` } }}>
        {button(-1, RemoveRounded, t('Decrease'))}
        <InputBase
          id={id}
          value={typed ?? (shown == null ? '' : String(shown))}
          placeholder={t('All')}
          onChange={(e) => setTyped(e.target.value)}
          onBlur={done}
          onKeyDown={(e) => {
            if (isEnter(e)) done();
            else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              setTyped(null);
              put((shown ?? 0) + (e.key === 'ArrowUp' ? 1 : -1));
            }
          }}
          inputProps={{ inputMode: 'decimal', style: { textAlign: 'center', fontVariantNumeric: 'tabular-nums' } }}
          sx={{ flex: 1, minWidth: 0 }}
        />
        {button(1, AddRounded, t('Increase'))}
      </Box>
    </Labelled>
  );
}

/**
 * A list of texts: write, add, put in another order, take away. onChange(list, what, how): { was, now, at } with 'write 0', { at } with 'add' and 'remove', { from, to } with 'move'.
 * add: what the button for another one says; least: how many have to stay; onFocus(at): one begins to write there; onWritten(was, now): one is done with it, and it is another text.
 */
export function OptionsInput({ label, help, value, onChange, onFocus, onWritten, add: addWords = t('Add'), least = 0 }) {
  const list = Array.isArray(value) ? value : [];
  const root = useRef(null);
  const focusAt = useRef(null);
  const began = useRef([]); // all of them as they were when one began to write
  const [held, setHeld] = useState(null); // the row that is dragged
  useEffect(() => {
    if (focusAt.current == null) return;
    const fields = root.current.querySelectorAll('input');
    fields[Math.min(focusAt.current, fields.length - 1)]?.focus();
    focusAt.current = null;
  });
  const move = (from, to) => {
    if (to < 0 || to >= list.length || to === from) return;
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next, { from, to }, 'move');
  };
  const add = (at = list.length) => {
    focusAt.current = at;
    onChange(list.toSpliced(at, 0, ''), { at }, 'add');
  };
  const take = (i, focus = true) => {
    if (focus) focusAt.current = Math.max(i - 1, 0);
    onChange(list.toSpliced(i, 1), { at: i }, 'remove');
  };
  const written = (i) => {
    const [was, now] = [began.current[i], list[i]];
    // (Not one that only changed its place.)
    if (was && now?.trim() && !list.includes(was) && !began.current.includes(now)) onWritten?.(was, now);
  };
  const grab = (e, i) => {
    if (e.button > 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setHeld(i);
  };
  const drag = (e) => {
    if (held == null) return;
    const rows = [...root.current.children].map((row) => row.getBoundingClientRect());
    const to = rows.findIndex((r) => e.clientY < r.bottom);
    const at = to < 0 ? rows.length - 1 : to;
    // (Only once it is over the middle, so that it doesn't jump to and fro.)
    if (at === held || (at > held ? e.clientY < rows[at].top + rows[at].height / 2 : e.clientY > rows[at].top + rows[at].height / 2)) return;
    move(held, at);
    setHeld(at);
  };
  return (
    <Box role="group" aria-label={label}>
      <Labelled label={label} help={help}>
        <Box ref={root} sx={{ display: 'grid', gap: 0.75 }}>
          {list.map((text, i) => (
            <Box key={i} sx={{ ...box, display: 'flex', alignItems: 'center', minHeight: 42, opacity: held === i ? 0.7 : 1, boxShadow: held === i ? 3 : 0, '&:focus-within': { borderColor: 'primary.main' } }}>
              <IconButton
                size="small"
                tabIndex={-1}
                aria-label={t('Move')}
                onPointerDown={(e) => grab(e, i)}
                onPointerMove={drag}
                onPointerUp={() => setHeld(null)}
                onPointerCancel={() => setHeld(null)}
                sx={{ minWidth: 30, minHeight: 40, p: 0, borderRadius: '11px', cursor: 'grab', touchAction: 'none', color: 'text.secondary' }}
              >
                <DragIndicatorRounded sx={{ fontSize: 18 }} />
              </IconButton>
              <InputBase
                value={text}
                placeholder={t('Empty')}
                onFocus={() => {
                  began.current = list;
                  onFocus?.(i);
                }}
                onBlur={() => written(i)}
                onChange={(e) => onChange(list.with(i, e.target.value), { was: text, now: e.target.value, at: i }, `write ${i}`)}
                onKeyDown={(e) => {
                  if (isEnter(e)) add(i + 1);
                  else if (e.key === 'Backspace' && !text && list.length > 1) take(i);
                  else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                    focusAt.current = Math.min(Math.max(i + (e.key === 'ArrowUp' ? -1 : 1), 0), list.length - 1);
                    move(i, i + (e.key === 'ArrowUp' ? -1 : 1));
                  } else return;
                  e.preventDefault();
                  e.stopPropagation();
                }}
                inputProps={{ 'aria-label': `${label} ${i + 1}` }}
                sx={{ flex: 1, minWidth: 0 }}
              />
              {list.length > least && (
                <IconButton size="small" aria-label={t('Delete “{title}”', { title: text || i + 1 })} onClick={() => take(i, false)} sx={{ minWidth: 40, color: 'text.secondary' }}>
                  <CloseRounded sx={{ fontSize: 18 }} />
                </IconButton>
              )}
            </Box>
          ))}
        </Box>
        <Button size="small" startIcon={<AddRounded />} onClick={() => add()} sx={{ mt: 0.5, ml: -0.5, minHeight: 36, px: 1.5 }}>
          {addWords}
        </Button>
      </Labelled>
    </Box>
  );
}

/** A picture: one of the project, or an address, which may come from the data. */
export function PictureInput({ label, help, value, onChange, around }) {
  const open = useProject();
  const { project } = open;
  const id = useId();
  const own = value?.startsWith('pictures/') ? project.pictures[value.slice(9)] : null;
  const [address, setAddress] = useState(!!value && !own);
  const pick = async () => {
    const path = await pickPicture(open);
    if (path === undefined) return;
    setAddress(false);
    onChange(path, 'pick');
  };
  if (address)
    return (
      <Box>
        <SumInput label={label} help={help} mode="text" project={project} around={around} value={value} onChange={(text) => onChange(text || undefined, 'write')} placeholder="https://" note={t('An address, or data that has one: {example}', { example: '{picture}' })} />
        <Button size="small" startIcon={<ImageOutlined />} onClick={pick} sx={{ mt: 0.5, ml: -0.5, px: 1.5, minHeight: 36 }}>{t('Choose a picture')}</Button>
      </Box>
    );
  return (
    <Box>
      <Labelled label={<span id={`${id}-name`}>{label}</span>} help={help}>
        <Box sx={{ display: 'flex', ...box, overflow: 'hidden' }}>
          <ButtonBase id={id} aria-labelledby={`${id}-name ${id}`} onClick={pick} sx={{ flex: 1, minWidth: 0, justifyContent: 'flex-start', gap: 1.25, px: 1, py: 0.75, fontSize: '1rem', textAlign: 'start', '&:hover': { bgcolor: 'action.hover' } }}>
            <Box sx={{ width: 40, height: 40, borderRadius: '8px', bgcolor: 'action.hover', display: 'grid', placeItems: 'center', overflow: 'hidden', flex: 'none' }}>
              {own ? <Box component="img" src={own} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <ImageOutlined sx={{ fontSize: 20, color: 'text.secondary' }} />}
            </Box>
            <Box component="span" sx={{ ...cut, color: own ? undefined : 'text.secondary' }}>{own ? value.slice(9) : value ? t("This picture isn't there any more") : t('Choose a picture')}</Box>
          </ButtonBase>
          {value && <IconButton size="small" aria-label={t('No picture')} onClick={() => onChange(undefined, 'pick')} sx={{ alignSelf: 'center', mr: 0.25 }}><CloseRounded sx={{ fontSize: 18 }} /></IconButton>}
        </Box>
      </Labelled>
      <Button size="small" startIcon={<LinkRounded />} onClick={() => setAddress(true)} sx={{ mt: 0.5, ml: -0.5, px: 1.5, minHeight: 36 }}>{t('From an address or the data')}</Button>
    </Box>
  );
}
/** What something is, in small letters under it. */
export const Small = ({ children, sx }) => <Typography variant="caption" color="textSecondary" component="div" sx={sx}>{children}</Typography>;
