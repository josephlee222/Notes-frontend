// All data of the module while it runs: what changes lights up, and it can be changed here to try things. It goes the same way as when the module does it, so everything follows.
import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Box, Button, ButtonBase, Switch, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { commas, isEscape, reduced, t, tn } from 'notes-kit/react';
import { useProject } from '../state/useProject.jsx';
import { runsSoft, runsText } from '../ui/runs.js';
import { editData } from './editData.js';
import { cellText, fieldsOfThings, isOfKind, nowText } from './now.js';
import { StartField } from './StartField.jsx';
import { kindNamed } from './values.js';

const FRESH = 3000; // ms that what it was before stands beside what it is
const THINGS = 5; // in the small table
const SHORT = new Set(['number', 'text', 'date']); // of these it says what they were

/** of: what usePreview() gives. */
export function LiveData({ of: { store, player, place } }) {
  const open = useProject();
  const { data } = open.project;
  const { values, more, turns, was } = useSyncExternalStore(store.live.onChange, () => store.live.state);
  const [chosen, choose] = useState(null);
  const list = useRef(null);
  // (Only the list is moved: the page around it has to stay where it is.)
  useLayoutEffect(() => {
    const row = list.current?.querySelector('[data-open]');
    if (row) list.current.scrollTop = row.offsetTop;
  }, [chosen]);
  const names = Object.keys(data);
  const runs = player.phase === 'shown';
  if (!names.length)
    return (
      <Box sx={{ px: 2, pt: 1 }}>
        <Typography variant="body2" color="textSecondary">{t('This module has no data yet.')}</Typography>
        <Button size="small" startIcon={<AddRounded />} onClick={() => editData(open)} sx={{ mt: 0.5, ml: -0.5 }}>{t('Add data')}</Button>
      </Box>
    );
  const readOnly = place === 'block' && !player.context.editable;
  return (
    <Box ref={list}>
      {!runs && player.phase !== 'starting' && <Typography role="status" variant="body2" color="textSecondary" sx={{ px: 2, py: 0.5 }}>{t("It isn't running now.")}</Typography>}
      <Box component="ul" aria-label={t('Data')} sx={{ listStyle: 'none', m: 0, p: 0, opacity: runs ? 1 : 0.6 }}>
        {names.map((name) => (
          <Row
            key={name}
            {...{ name, field: data[name], runs: runs && name in values, readOnly: readOnly && data[name].keep === 'block', value: name in values ? values[name] : data[name].start, more: more[name], turn: turns[name] || 0, was: was[name] }}
            player={player}
            open={chosen === name}
            onOpen={(yes) => choose(yes ? name : null)}
          />
        ))}
      </Box>
    </Box>
  );
}

/** Whether it changed a moment ago. */
function useFresh(turn) {
  const [seen, setSeen] = useState(turn);
  useEffect(() => {
    if (turn === seen) return undefined;
    const timer = setTimeout(() => setSeen(turn), FRESH);
    return () => clearTimeout(timer);
  }, [turn, seen]);
  return turn !== seen;
}

const same = (a, b) => ['name', 'field', 'runs', 'readOnly', 'value', 'more', 'turn', 'open'].every((key) => a[key] === b[key]);
/** runs: it can be changed now; value: what it is, or only its beginning (more: how long it really is); was: what it was before it changed last. */
const Row = memo(function Row({ name, field, runs, readOnly, value, more, turn, was, player, open, onOpen }) {
  const fresh = useFresh(turn);
  const row = useRef(null);
  const text = nowText(field, value, more);
  const isSwitch = field.kind === 'yesno' && isOfKind('yesno', value) && !readOnly;
  const close = () => {
    onOpen(false);
    row.current.querySelector('button')?.focus({ preventScroll: true });
  };
  const head = (
    <>
      <Typography component="span" noWrap sx={{ flex: '0 0 auto', width: '32%', maxWidth: 180, fontFamily: 'var(--mono)', fontSize: '0.8125rem' }}>{name}</Typography>
      <Typography component="span" noWrap sx={{ flex: 1, minWidth: 0, fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums', ...(value?.length === 0 ? { color: 'text.secondary' } : { fontWeight: 600 }) }}>{text}</Typography>
      {fresh && was !== undefined && SHORT.has(field.kind) && <Typography component="span" variant="caption" noWrap sx={{ flex: '0 1 auto', maxWidth: '30%', fontWeight: 600, color: (th) => runsText(th.palette) }}>{t('was {value}', { value: nowText(field, was) })}</Typography>}
    </>
  );
  const look = { position: 'relative', width: 1, display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 1.5, minHeight: 44, px: 2, textAlign: 'left' };
  return (
    <Box component="li" ref={row} data-open={open || undefined} sx={{ position: 'relative', '& + &': { borderTop: 1, borderColor: 'divider' } }}>
      {fresh && <Box key={turn} aria-hidden sx={{ position: 'absolute', inset: '2px 6px auto', height: 40, borderRadius: '10px', bgcolor: (th) => runsSoft(th.palette), ...(!reduced() && { '@keyframes told': { from: { opacity: 1 }, to: { opacity: 0 } }, animation: 'told 900ms ease-in forwards' }) }} />}
      {isSwitch ? (
        <Box component="label" sx={{ ...look, cursor: runs ? 'pointer' : 'default' }}>
          {head}
          <Switch size="small" checked={value} disabled={!runs} onChange={(e) => player.setData(name, e.target.checked)} slotProps={{ input: { 'aria-label': name } }} />
        </Box>
      ) : (
        <ButtonBase
          disabled={!runs}
          aria-expanded={open}
          aria-label={commas(name, t(kindNamed(field.kind).name), text)}
          onClick={() => onOpen(!open)}
          sx={{ ...look, '--focus-offset': '-2px', '&:hover': { bgcolor: 'action.hover' }, ...(open && { '&, &:hover': { bgcolor: 'transparent' } }) }}
        >
          {head}
          {runs && <EditOutlined sx={{ fontSize: 18, flex: 'none', color: open ? 'primary.main' : 'text.secondary' }} />}
        </ButtonBase>
      )}
      {open && runs && !isSwitch && (
        <Box onKeyDown={(e) => isEscape(e) && (e.stopPropagation(), close())} sx={{ px: 2, pb: 1.5 }}>
          {readOnly ? <Typography variant="body2" color="textSecondary">{t("The note can only be read, so this can't be changed here.")}</Typography> : field.kind === 'records' ? <Things {...{ name, field, value, more, player }} /> : <One {...{ name, field, value, more, turn, player, close }} />}
        </Box>
      )}
    </Box>
  );
}, same);

const Afresh = ({ player, name, onDone }) => <Button size="small" onClick={() => (player.resetData(name), onDone?.())} sx={{ ml: -2.5 }}>{t('Start afresh')}</Button>;

/** A field for it, which works at once. While somebody is in it, what the module does to it meanwhile doesn't take the words away. */
function One({ name, field: { kind }, value, more, turn, player, close }) {
  const whole = useWhole({ name, value, more, turn, player });
  const [held, setHeld] = useState(null); // what is written here, for as long as somebody is in it
  const [times, setTimes] = useState(0);
  const box = useRef(null);
  const ready = whole !== undefined;
  useEffect(() => void (ready && box.current?.querySelector('input, textarea, [role=radio][tabindex="0"]')?.focus({ preventScroll: true })), [ready]);
  if (!ready) return <Typography variant="body2" color="textSecondary" sx={{ minHeight: 68 }}>{t('Loading')}</Typography>;
  const now = held || { value: whole, turn };
  const leave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setHeld(null);
    setTimes((n) => n + 1);
  };
  return (
    <Box ref={box} onFocus={() => setHeld((was) => was || now)} onBlur={leave}>
      <StartField
        // (A number and a list keep the words that were written for them: those go with what they were written for.)
        key={kind === 'number' || kind === 'list' ? `${now.turn} ${times}` : kind}
        now
        kind={kind}
        value={isOfKind(kind, now.value) ? now.value : undefined}
        onDone={close}
        onChange={(next) => {
          if (next === undefined) return;
          setHeld({ ...now, value: next });
          player.setData(name, next);
        }}
      />
      <Afresh {...{ player, name }} onDone={() => (setHeld(null), setTimes((n) => n + 1))} />
    </Box>
  );
}
/** All of it: what is told by itself is only the beginning of a long one. Undefined until it is there. */
function useWhole({ name, value, more, turn, player }) {
  const [asked, setAsked] = useState({});
  const need = !!more && asked.turn !== turn;
  const ask = useRef(player.ask);
  useLayoutEffect(() => void (ask.current = player.ask));
  useEffect(() => {
    if (!need) return undefined;
    let here = true;
    ask.current(name).then((all) => here && setAsked({ turn, value: all ?? value }));
    return () => (here = false);
  }, [need, name, turn, value]);
  return more ? asked.value : value;
}

/** The first things as a small table, and the way to change them. */
function Things({ name, field, value, more, player }) {
  const { show } = useProject();
  const fields = fieldsOfThings(field, value).slice(0, 4);
  const n = more || value.length;
  const change = async () => {
    const [{ LiveThings }, things] = await Promise.all([import('./LiveThings.jsx'), more ? player.ask(name) : value]);
    const next = things && (await show(LiveThings, { name, field, things }));
    if (next) player.setData(name, next);
  };
  const cell = { py: 0.375, pr: 1.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left', fontWeight: 400 };
  return (
    <>
      {n > 0 && fields.length > 0 && (
        <Box component="table" sx={{ width: 1, tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: '0.8125rem', '& tr + tr, & tbody tr': { borderTop: 1, borderColor: 'divider' } }}>
          <thead>
            <tr>{fields.map((f) => <Box component="th" scope="col" key={f.name} sx={{ ...cell, color: 'text.secondary', fontFamily: 'var(--mono)', fontSize: '0.75rem' }}>{f.name}</Box>)}</tr>
          </thead>
          <tbody>
            {value.slice(0, THINGS).map((thing, i) => <tr key={thing?.id ?? i}>{fields.map((f) => <Box component="td" key={f.name} sx={cell}>{cellText(thing, f)}</Box>)}</tr>)}
          </tbody>
        </Box>
      )}
      {n > THINGS && <Typography variant="caption" color="textSecondary" component="p" sx={{ mt: 0.5 }}>{tn(n - THINGS, 'and {n} more', 'and {n} more')}</Typography>}
      {n === 0 && <Typography variant="body2" color="textSecondary">{t('The list is empty.')}</Typography>}
      <Box sx={{ display: 'flex', gap: 1.5, mt: 0.5 }}>
        <Button size="small" onClick={change} sx={{ ml: -2.5 }}>{t('Change')}</Button>
        <Afresh {...{ player, name }} />
      </Box>
    </>
  );
}
