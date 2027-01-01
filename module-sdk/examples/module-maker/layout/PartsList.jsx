// All parts there are, as tiles to press or to drag onto the screen.
import { useMemo, useRef, useState } from 'react';
import { Box, ButtonBase, IconButton, InputAdornment, Tooltip, Typography } from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { Icon, isEnter, t } from 'notes-kit/react';
import { CATALOGUE, GROUPS } from '../model/catalogue.js';
import { goByArrows } from '../ui/arrows.js';
import { GroupName, TextInput } from '../ui/controls.jsx';
import { iconOfPart } from './icons.js';
import { usePlanner } from './Planner.jsx';

/** The groups with the parts that fit, and the one that fits best: { groups, best }. */
function found(asked) {
  const word = asked.trim().toLowerCase();
  // (In what is said about a part only the beginnings of words count, or "ch" would find "each". Japanese and Chinese have no spaces that show them.)
  const inside = (text) => text.includes(word);
  const begins = (text) => (/^[\p{Script=Latin}\d]/u.test(word) ? text.split(/[^\p{L}\p{N}]+/u).some((one) => one.startsWith(word)) : inside(text));
  const score = ({ name, about }) => {
    const names = [name.toLowerCase(), t(name).toLowerCase()];
    return names.some((n) => n.startsWith(word)) ? 3 : names.some(inside) ? 2 : begins(t(about).toLowerCase()) ? 1 : 0;
  };
  const fitting = CATALOGUE.filter((part) => !word || score(part));
  return {
    groups: GROUPS.map((group) => ({ ...group, parts: fitting.filter((part) => part.group === group.id) })).filter((group) => group.parts.length),
    best: word ? fitting.toSorted((a, b) => score(b) - score(a))[0] : null,
  };
}

const TILE = '[data-tile]';
/** A long name in Japanese goes over where a word of it ends: アイコン|ボタン. */
const overAtWords = (name) => name.replace(/([ァ-ヶー]{4})(ボタン|ボックス)/g, '$1\u200b$2');
/** tall: the icon over the name, as many beside each other as fit, for a phone and where there is little room. onAdded: after a press. */
export function PartsList({ tall = false, search = true, onAdded }) {
  const [asked, setAsked] = useState('');
  const planner = usePlanner();
  const { groups, best } = useMemo(() => found(asked), [asked]);
  const [stop, setStop] = useState(null); // the kind of part that Tab goes to: one of them, or there would be twenty stops before the canvas
  const shown = groups.flatMap((group) => group.parts.map((part) => part.type));
  const at = shown.includes(stop) ? stop : shown[0];
  const list = useRef(null);
  const onKeyDown = (e) => {
    if (e.key === 'Escape' && asked) {
      e.stopPropagation();
      setAsked('');
    } else if (e.key === 'ArrowDown' && shown.length) {
      e.preventDefault();
      list.current.querySelector(TILE).focus();
    } else if (isEnter(e) && best) planner.do.add(best.type);
  };
  return (
    <Box ref={list} onKeyDown={(e) => goByArrows(e, TILE)}>
      {search && (
        <TextInput
          value={asked}
          onChange={setAsked}
          placeholder={t('Find a part')}
          startAdornment={<InputAdornment position="start"><SearchRounded sx={{ fontSize: 20 }} /></InputAdornment>}
          endAdornment={asked && <IconButton size="small" edge="end" aria-label={t('Clear')} onClick={() => setAsked('')} sx={{ minWidth: 32, minHeight: 32 }}><CloseRounded sx={{ fontSize: 18 }} /></IconButton>}
          onKeyDown={onKeyDown}
          sx={{ mb: 1 }}
        />
      )}
      {groups.map((group) => (
        <Box key={group.id} component="section" aria-label={t(group.name)} sx={{ mb: 2 }}>
          <GroupName sx={{ mb: 1 }}>{t(group.name)}</GroupName>
          <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: tall ? 'repeat(auto-fill, minmax(76px, 1fr))' : 'repeat(auto-fill, minmax(max(calc(50% - 5px), 6.75rem), 1fr))' }}>
            {group.parts.map((part) => <PartTile key={part.type} part={part} tall={tall} best={part === best} isStop={part.type === at} onStop={setStop} onAdded={onAdded} />)}
          </Box>
        </Box>
      ))}
      {!groups.length && <Typography variant="body2" color="textSecondary" sx={{ py: 3, textAlign: 'center' }}>{t('No part is called “{name}”.', { name: asked.trim() })}</Typography>}
    </Box>
  );
}

/** best: Enter in the search would take this one. isStop: Tab goes to this one; onStop(type): it got the focus. */
function PartTile({ part: { type, name, about }, tall, best, isStop, onStop, onAdded }) {
  const planner = usePlanner();
  const icon = iconOfPart(type);
  return (
    <Tooltip describeChild title={t(about)} placement={tall ? 'bottom' : 'right'} enterDelay={600} enterNextDelay={300} disableTouchListener>
      <ButtonBase
        data-tile={type}
        tabIndex={isStop ? 0 : -1}
        onFocus={() => onStop(type)}
        onPointerDown={(e) => planner.drag.grab(e, { type, label: t(name), icon })}
        onClick={() => {
          planner.do.add(type);
          onAdded?.();
        }}
        onContextMenu={(e) => e.preventDefault()}
        sx={{
          ...{ borderRadius: '12px', border: 1, borderColor: best ? 'text.secondary' : 'divider', bgcolor: 'background.paper', fontSize: '0.875rem', fontWeight: 500, touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' },
          ...(tall ? { flexDirection: 'column', gap: 0.75, px: 0.5, py: 1.25, minHeight: 76, fontSize: '0.8125rem', textAlign: 'center', lineHeight: 1.25, border: 0, bgcolor: 'action.hover', borderRadius: '16px' } : { justifyContent: 'flex-start', gap: 0.75, pl: 1.25, pr: 0.25, minHeight: 40, textAlign: 'start', lineHeight: 1.2, fontSize: '0.8125rem' }),
          transition: 'border-color 150ms, background-color 150ms, box-shadow 150ms',
          '@media (hover: hover)': { cursor: 'grab', '&:hover': tall ? { bgcolor: 'action.selected' } : { borderColor: 'text.secondary', boxShadow: '0 1px 4px rgba(0, 0, 0, 0.12)' } },
        }}
      >
        <Icon of={icon} sx={{ fontSize: tall ? 24 : 18, color: 'text.secondary', flex: 'none' }} />
        <Box component="span" sx={{ minWidth: 0, overflowWrap: 'break-word', '&:lang(ja)': { wordBreak: 'keep-all', overflowWrap: 'anywhere' } }}>{overAtWords(t(name))}</Box>
      </ButtonBase>
    </Tooltip>
  );
}
