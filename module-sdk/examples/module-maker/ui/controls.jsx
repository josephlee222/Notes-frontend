// The controls that all parts of the maker share, so that it looks like one thing. Labels stand over a field, in small letters; groups are on the ground without boxes.
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, ButtonBase, Dialog, Drawer, IconButton, MenuItem, OutlinedInput, Select, Switch, Tooltip, Typography, useMediaQuery } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded';
import { Icon, reduced, t } from 'notes-kit/react';

/** Whether there is room for things beside each other. (The menu of the app is beside the page, too.) */
export const useWide = () => useMediaQuery('(min-width: 860px)', { noSsr: true });
/** Whether there is also room for a third column. */
export const useVeryWide = () => useMediaQuery('(min-width: 1100px)', { noSsr: true });

const R = '12px';

/**
 * One of a few, beside each other: options [{ value, label, icon?, name? }]. Only icons when there is no label; `name` is for who can't see them. As with all radio buttons Tab goes to the
 * one that is on, and the arrow keys choose another.
 */
export function Segments({ value, onChange, options, label, small = false, sx }) {
  const isOne = options.some((o) => o.value === value);
  const onKeyDown = (e) => {
    const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!way || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const all = [...e.currentTarget.children];
    const next = all[(all.indexOf(e.target) + way + all.length) % all.length];
    next.focus();
    next.click();
  };
  return (
    <Box role="radiogroup" aria-label={label} onKeyDown={onKeyDown} sx={[{ display: 'inline-flex', gap: '2px', p: '4px', borderRadius: small ? '12px' : '16px', bgcolor: 'action.hover', maxWidth: '100%' }, sx].flat()}>
      {options.map((o, i) => {
        const on = o.value === value;
        const button = (
          <ButtonBase
            key={o.value}
            role="radio"
            aria-checked={on}
            aria-label={o.label ? undefined : o.name}
            tabIndex={on || (!isOne && !i) ? 0 : -1}
            onClick={() => onChange(o.value)}
            sx={{
              ...{ minHeight: small ? 32 : 40, minWidth: small ? 36 : 44, px: o.label ? 1.75 : 1, gap: 1, borderRadius: small ? '9px' : '12px', fontSize: '0.875rem', fontWeight: 600, whiteSpace: 'nowrap', color: on ? 'text.primary' : 'text.secondary' },
              transition: 'background-color 200ms, color 200ms, box-shadow 200ms',
              ...(on && { bgcolor: ({ palette }) => (palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.16)' : 'background.paper'), boxShadow: '0 1px 3px rgba(0, 0, 0, 0.16)' }),
            }}
          >
            {o.icon && <Icon of={o.icon} sx={{ fontSize: small ? 20 : 20 }} />}
            {o.label}
          </ButtonBase>
        );
        return o.label ? button : <Tooltip key={o.value} title={o.name}>{button}</Tooltip>;
      })}
    </Box>
  );
}

/** What stands over a field: its name, and a question mark with more about it. */
export function Labelled({ label, help, end, htmlFor, children, sx }) {
  return (
    <Box sx={[{ minWidth: 0 }, sx].flat()}>
      <Box sx={{ display: 'flex', alignItems: 'center', minHeight: 24, mb: 0.5 }}>
        <Typography component="label" htmlFor={htmlFor} variant="caption" color="textSecondary" sx={{ fontWeight: 500, fontSize: '0.8125rem' }}>
          {label}
        </Typography>
        {help && <Help text={help} />}
        {end && <Box sx={{ ml: 'auto' }}>{end}</Box>}
      </Box>
      {children}
    </Box>
  );
}
/** For small signs: a finger may also land beside them. */
export const fingerRoom = { '@media (pointer: coarse)': { position: 'relative', '&::after': { content: '""', position: 'absolute', inset: -9 } } };
/** (A press shows it, too: there is nothing to point with on a phone.) */
export function Help({ text }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip title={text} open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)} enterTouchDelay={0} leaveTouchDelay={6000}>
      <IconButton size="small" aria-label={text} onClick={() => setOpen(true)} sx={{ minWidth: 24, minHeight: 24, p: 0, ml: 0.5, color: 'text.secondary', ...fingerRoom }}>
        <HelpOutlineRounded sx={{ fontSize: 16 }} />
      </IconButton>
    </Tooltip>
  );
}

const field = { borderRadius: R, bgcolor: 'background.paper', '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' } };
/** A line to write in, with its name over it. The rest goes to MUI's <OutlinedInput>. error: what is wrong, or nothing. */
export function TextInput({ label, help, end, error, note, mono, value, onChange, sx, inputProps, ...rest }) {
  const id = useId();
  const input = (
    <>
      <OutlinedInput
        {...rest}
        id={id}
        fullWidth
        size="small"
        value={value ?? ''}
        error={!!error}
        onChange={(e) => onChange(e.target.value)}
        slotProps={{ input: { autoComplete: 'off', 'aria-describedby': error || note ? `${id}-note` : undefined, ...inputProps, ...(!label && rest.placeholder && { 'aria-label': rest.placeholder }) } }}
        sx={{ ...field, minHeight: 44, ...(mono && { fontFamily: 'var(--mono)', fontSize: '0.875rem' }) }}
      />
      {(error || note) && (
        <Typography id={`${id}-note`} variant="caption" color={error ? 'error' : 'textSecondary'} sx={{ display: 'block', mt: 0.5 }}>
          {error || note}
        </Typography>
      )}
    </>
  );
  return label ? <Labelled {...{ label, help, end, sx }} htmlFor={id}>{input}</Labelled> : <Box sx={sx}>{input}</Box>;
}

/** At the end of a field for a number, for fingers: many phones have no minus on the keys for numbers. */
export function MinusButton({ value, onChange }) {
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true });
  const text = String(value ?? '').trim();
  if (!touch) return null;
  // (The cursor stays in the field, and the keyboard with it.)
  return (
    <ButtonBase aria-label={t('Toggle sign')} onMouseDown={(e) => e.preventDefault()} onClick={() => onChange(/^[-−]/.test(text) ? text.slice(1) : `-${text}`)} sx={{ width: 44, height: 40, mr: -1.5, borderRadius: R, fontSize: '1.25rem', color: 'text.secondary', flex: 'none' }}>
      ±
    </ButtonBase>
  );
}

/** One of several in a menu: options [{ value, label, icon?, note? }]. */
export function PickInput({ label, help, end, value, onChange, options, sx, ...rest }) {
  const id = useId();
  const input = (
    <Select
      {...rest}
      fullWidth
      size="small"
      value={options.some((o) => o.value === value) ? value : ''}
      onChange={(e) => onChange(e.target.value)}
      labelId={label ? id : undefined}
      displayEmpty
      renderValue={(v) => {
        const o = options.find((one) => one.value === v);
        return (
          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, color: o ? undefined : 'text.secondary' }}>
            {o?.icon && <Icon of={o.icon} sx={{ fontSize: 20, color: 'text.secondary' }} />}
            <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{o?.label ?? t('Choose')}</Box>
          </Box>
        );
      }}
      sx={{ ...field, minHeight: 44 }}
    >
      {options.map((o) => (
        <MenuItem key={String(o.value)} value={o.value} sx={{ gap: 1.5 }}>
          {o.icon && <Icon of={o.icon} sx={{ fontSize: 20, color: 'text.secondary' }} />}
          <Box sx={{ minWidth: 0 }}>
            {o.label}
            {o.note && <Typography variant="caption" color="textSecondary" sx={{ display: 'block', whiteSpace: 'normal' }}>{o.note}</Typography>}
          </Box>
        </MenuItem>
      ))}
    </Select>
  );
  return label ? (
    <Labelled {...{ help, end, sx }} label={<span id={id}>{label}</span>}>{input}</Labelled>
  ) : (
    <Box sx={sx}>{input}</Box>
  );
}

/** A switch with its name beside it, and a line under that. */
export function SwitchRow({ label, note, checked, onChange, disabled, sx }) {
  const id = useId();
  return (
    <Box component="label" sx={[{ display: 'flex', alignItems: 'center', gap: 2, minHeight: 44, cursor: disabled ? 'default' : 'pointer' }, sx].flat()}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" id={id} sx={{ fontWeight: 500 }}>{label}</Typography>
        {note && <Typography variant="caption" color="textSecondary" component="div">{note}</Typography>}
      </Box>
      <Switch checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} slotProps={{ input: { 'aria-labelledby': id } }} />
    </Box>
  );
}

/** A word about something, on grey. */
export const Tag = ({ children, mono, sx, ...rest }) => (
  <Box component="span" {...rest} sx={[{ display: 'inline-block', px: 1, py: '3px', borderRadius: '8px', bgcolor: 'action.hover', color: 'text.secondary', fontSize: '0.75rem', fontWeight: 500, whiteSpace: 'nowrap', ...(mono && { fontFamily: 'var(--mono)' }) }, sx].flat()}>
    {children}
  </Box>
);

/** Something to switch on and off, or to pick: a chip with a border, filled when it is on. */
export const ToggleChip = ({ on, icon, children, sx, ...rest }) => (
  <ButtonBase
    aria-pressed={!!on}
    {...rest}
    sx={[
      { minHeight: 36, px: 1.75, gap: 1, borderRadius: R, fontSize: '0.875rem', fontWeight: 600, border: 1, borderColor: on ? 'transparent' : 'divider', whiteSpace: 'nowrap', flex: 'none', transition: 'background-color 200ms', position: 'relative', '&::after': { content: '""', position: 'absolute', inset: '-5px 0' } }, // (44px for a finger)
      on && { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' },
      sx,
    ].flat()}
  >
    {icon && <Icon of={icon} sx={{ fontSize: 18 }} />}
    {children}
  </ButtonBase>
);

/** The icon of a module on its colour. icon: the outline. */
export const Tile = ({ color, icon, size = 48, sx }) => (
  <Box aria-hidden className="own-colour" sx={[{ flex: 'none', width: size, height: size, borderRadius: `${Math.round(size * 0.27)}px`, display: 'grid', placeItems: 'center', bgcolor: color || '#5f6368', color: '#fff' }, sx].flat()}>
    <Icon of={icon || 'M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5a2.5 2.5 0 0 0-5 0V5H4c-1.1 0-2 .9-2 2v3.8h1.5a2.7 2.7 0 0 1 0 5.4H2V20c0 1.1.9 2 2 2h3.8v-1.5a2.7 2.7 0 0 1 5.4 0V22H17c1.1 0 2-.9 2-2v-4h1.5a2.5 2.5 0 0 0 0-5z'} sx={{ fontSize: size * 0.56 }} />
  </Box>
);

/** A heading over a group of fields. */
export const GroupName = ({ children, sx }) => (
  <Typography component="h3" variant="caption" color="textSecondary" sx={[{ fontWeight: 600, fontSize: '0.8125rem', mt: 1 }, sx].flat()}>
    {children}
  </Typography>
);

/** Little is left of the page while the keyboard is open on a small phone: what stands around the fields takes less then. */
const LOW = '@media (max-height: 420px)';
/** The handle of a sheet from below: pulled down, the sheet goes along, and far enough it closes. open, onClose: those of the sheet. (There is a button for that, too.) */
export function Grip({ open, onClose }) {
  const from = useRef(null); // { y, style } while it is pulled
  const isOpen = useRef(open);
  useEffect(() => void (isOpen.current = open));
  const by = (e) => Math.max(0, e.clientY - from.current.y);
  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = { y: e.clientY, style: e.currentTarget.closest('.MuiDrawer-paper').style };
  };
  // (Both ways in one translate(), as MUI's own swipe writes it: that is how its <Slide> knows to close from there. Else it has the sheet jump up and come down from the top.)
  const onPointerMove = (e) => from.current && Object.assign(from.current.style, { transition: 'none', transform: `translate(0, ${by(e)}px)` });
  const onUp = (e) => {
    if (!from.current) return;
    const far = e.type === 'pointerup' && by(e) > 64;
    const { style } = from.current;
    from.current = null;
    const back = () => Object.assign(style, { transition: reduced() ? 'none' : 'transform 200ms cubic-bezier(0.2, 0, 0, 1)', transform: 'none' });
    if (!far) return void back();
    onClose();
    requestAnimationFrame(() => isOpen.current && back()); // (one that asks first stays open meanwhile)
  };
  return (
    <Box aria-hidden onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onUp} onPointerCancel={onUp} sx={{ flex: 'none', height: 28, [LOW]: { height: 16 }, display: 'grid', placeItems: 'center', touchAction: 'none' }}>
      <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'text.disabled' }} />
    </Box>
  );
}

const SIDE = 380;
const SIDE_WIDTH = `clamp(300px, 38vw, ${SIDE}px)`;
const MOST = '100vw - 64px'; // (MUI leaves 32px around a dialog)
const slowly = (what) => (reduced() ? 'none' : `${what} 250ms cubic-bezier(0.2, 0, 0, 1)`);
/**
 * Something that opens over the page: from below on a phone, as a dialog where there is room. title: its heading; actions: buttons at its end; head: beside the title; back: an arrow before it. Its content
 * scrolls. show(Sheet, …) works, too: it takes open and onClose. tall: it is always equally high, whatever is in it; then there can be something at its side, too, where there is room.
 */
export function Sheet({ open, onClose, title, head, back, actions, width = 560, tall = false, side, children, flush = false }) {
  const wide = useWide();
  const id = useId();
  const inner = (
    <>
      {!wide && <Grip open={open} onClose={onClose} />}
      {title && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: back ? 1.5 : 3, pr: 1.5, pt: wide ? 2 : 0, pb: 1, flex: 'none', [LOW]: { pb: 0 } }}>
          {back && <IconButton aria-label={t('Back')} onClick={back}><ArrowBackRounded /></IconButton>}
          <Typography id={id} variant="h6" sx={{ flex: 1, minWidth: 0, fontWeight: 600 }}>{title}</Typography>
          {head}
          <IconButton aria-label={t('Close')} onClick={onClose}><CloseRounded /></IconButton>
        </Box>
      )}
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', ...(!flush && { px: 3, pb: 3 }) }}>{children}</Box>
      {actions && <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, px: 3, py: 2, [LOW]: { py: 1 }, flex: 'none', borderTop: 1, borderColor: 'divider' }}>{actions}</Box>}
    </>
  );
  // (What is beside it comes in as it gets wider. Neither of the two is squeezed meanwhile, and what there was stays as wide as it is, unless the window is too narrow for both.)
  const beside = tall && (
    <>
      <Box sx={{ flex: 'none', width, maxWidth: side ? `calc(${MOST} - ${SIDE_WIDTH})` : `calc(${MOST})`, transition: slowly('max-width'), display: 'flex', flexDirection: 'column' }}>{inner}</Box>
      {side && <Box sx={{ flex: 'none', width: SIDE_WIDTH, minHeight: 0, bgcolor: 'action.hover' }}>{side}</Box>}
    </>
  );
  return wide ? (
    <Dialog open={open} onClose={onClose} aria-labelledby={title ? id : undefined} slotProps={{ paper: { sx: { width: tall && side ? width + SIDE : width, maxWidth: `calc(${MOST})`, maxHeight: 'min(780px, calc(100vh - 48px))', borderRadius: '24px', display: 'flex', ...(tall && { flexDirection: 'row', height: 680, overflow: 'hidden', transition: slowly('width') }) } } }}>
      {beside || inner}
    </Dialog>
  ) : (
    <Drawer anchor="bottom" open={open} onClose={onClose} slotProps={{ paper: { role: 'dialog', 'aria-modal': true, 'aria-labelledby': title ? id : undefined, sx: { maxHeight: '88dvh', ...(tall && { height: 'calc(100dvh - 12px)', maxHeight: 'none' }), [LOW]: { maxHeight: 'calc(100dvh - 8px)', ...(tall && { height: 1000 }) }, borderRadius: '24px 24px 0 0', display: 'flex', flexDirection: 'column' } } }}>
      {inner}
    </Drawer>
  );
}

/** Where a tab puts its buttons: at the right of the tabs, or in a row over the page on a phone. <Tools>…</Tools> anywhere in the tab. */
export const ToolsPlace = createContext(null);
export function Tools({ children }) {
  const place = useContext(ToolsPlace);
  return place && createPortal(children, place);
}

/** useBackCloses(open, close): on a phone Back closes this first, while it is open, and doesn't leave the project. For what lies over the page and is no dialog (those do it by themselves). */
export const BackPlace = createContext(null);
export function useBackCloses(open, close) {
  const set = useContext(BackPlace);
  const latest = useRef(close);
  useEffect(() => void (latest.current = close));
  useEffect(() => {
    if (!open || !set) return undefined;
    const mine = () => latest.current();
    set(() => mine);
    return () => set((now) => (now === mine ? null : now));
  }, [open, set]);
}

/** A round button with a name that shows when it is pointed at. */
export const ToolButton = ({ label, icon, on, size = 'small', children, sx, ...rest }) => (
  <Tooltip title={label}>
    <span>
      <IconButton aria-label={label} aria-pressed={on} size={size} {...rest} sx={[on && { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }, sx].flat()}>
        {children || <Icon of={icon} />}
      </IconButton>
    </span>
  </Tooltip>
);
