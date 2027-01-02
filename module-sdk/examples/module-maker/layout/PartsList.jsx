// All parts there are, as tiles to press or to drag onto the screen.
import { useMemo, useRef, useState } from 'react';
import { Box, IconButton, InputAdornment, Tooltip, Typography } from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { isEnter, t } from 'notes-kit/react';
import { GROUPS, TILES } from '../model/catalogue.js';
import { goByArrows } from '../ui/arrows.js';
import { GroupName, TextInput } from '../ui/controls.jsx';
import { iconNamed } from './icons.js';
import { idOf, OwnTiles, useOwnTiles } from './OwnTiles.jsx';
import { usePlanner } from './Planner.jsx';
import { TILE, TileButton, tilesIn } from './TileButton.jsx';

/** What fits best goes first: 0 for what doesn't fit. about: what is said of it. */
function scoreOf(asked) {
  const word = asked.trim().toLowerCase();
  // (In what is said about a part only the beginnings of words count, or "ch" would find "each". Japanese and Chinese have no spaces that show them.)
  const inside = (text) => text.includes(word);
  const begins = (text) => (/^[\p{Script=Latin}\d]/u.test(word) ? text.split(/[^\p{L}\p{N}]+/u).some((one) => one.startsWith(word)) : inside(text));
  return ({ name, about = '', own }) => {
    const names = (own ? [name] : [name, t(name)]).map((one) => one.toLowerCase());
    return names.some((n) => n.startsWith(word)) ? 3 : names.some(inside) ? 2 : !own && begins(t(about).toLowerCase()) ? 1 : 0;
  };
}
/** The tiles that fit, those of one's own and the groups of the others, and the one that fits best: { mine, groups, best }. */
function found(asked, own) {
  const isAll = !asked.trim();
  const score = scoreOf(asked);
  const [mine, fitting] = [own, TILES].map((tiles) => tiles.filter((tile) => isAll || score(tile)));
  return {
    mine,
    groups: GROUPS.map((group) => ({ ...group, tiles: fitting.filter((tile) => tile.group === group.id) })).filter((group) => group.tiles.length),
    best: isAll ? null : [...mine, ...fitting].toSorted((a, b) => score(b) - score(a))[0],
  };
}

/** tall: the icon over the name, as many beside each other as fit, for a phone and where there is little room. onAdded: after a press. */
export function PartsList({ tall = false, search = true, onAdded }) {
  const [asked, setAsked] = useState('');
  const planner = usePlanner();
  const own = useOwnTiles();
  const { mine, groups, best } = useMemo(() => found(asked, own.tiles), [asked, own.tiles]);
  const [stop, setStop] = useState(null); // the tile that Tab goes to: one of them, or there would be twenty stops before the canvas
  const shown = [...mine.map(idOf), ...groups.flatMap((group) => group.tiles.map(idOf))];
  const at = shown.includes(stop) ? stop : shown[0];
  const list = useRef(null);
  const onKeyDown = (e) => {
    if (e.key === 'Escape' && asked) {
      e.stopPropagation();
      setAsked('');
    } else if (e.key === 'ArrowDown' && shown.length) {
      e.preventDefault();
      list.current.querySelector(TILE).focus();
    } else if (isEnter(e) && best) planner.do.add(best);
  };
  const yours = <OwnTiles {...own} tiles={mine} few={!asked.trim()} {...{ tall, best, at, onAdded }} onStop={setStop} />;
  return (
    <Box ref={list} onKeyDown={(e) => goByArrows(e, TILE)}>
      {search && (
        <TextInput
          value={asked}
          onChange={setAsked}
          placeholder={t('Search components')}
          startAdornment={<InputAdornment position="start"><SearchRounded sx={{ fontSize: 20 }} /></InputAdornment>}
          endAdornment={asked && <IconButton size="small" edge="end" aria-label={t('Clear')} onClick={() => setAsked('')} sx={{ minWidth: 32, minHeight: 32 }}><CloseRounded sx={{ fontSize: 18 }} /></IconButton>}
          onKeyDown={onKeyDown}
          sx={{ mb: 1 }}
        />
      )}
      {mine.length > 0 && yours}
      {groups.map((group) => (
        <Box key={group.id} component="section" aria-label={t(group.name)} sx={{ mb: 2 }}>
          <GroupName sx={{ mb: 1 }}>{t(group.name)}</GroupName>
          <Box sx={tilesIn(tall)}>
            {group.tiles.map((tile) => <PartTile key={tile.name} tile={tile} tall={tall} best={tile === best} isStop={tile.name === at} onStop={setStop} onAdded={onAdded} />)}
          </Box>
        </Box>
      ))}
      {!mine.length && !asked.trim() && yours}
      {!groups.length && !mine.length && <Typography variant="body2" color="textSecondary" sx={{ py: 3, textAlign: 'center' }}>{t('No results for “{name}”', { name: asked.trim() })}</Typography>}
    </Box>
  );
}

/** best: Enter in the search would take this one. isStop: Tab goes to this one; onStop(id): it got the focus. */
function PartTile({ tile, tall, best, isStop, onStop, onAdded }) {
  const planner = usePlanner();
  const { type, name, about } = tile;
  const icon = iconNamed(tile.icon);
  return (
    <Tooltip describeChild title={t(about)} placement={tall ? 'bottom' : 'right'} enterDelay={600} enterNextDelay={300} disableTouchListener disableInteractive>
      <TileButton
        id={type}
        {...{ icon, tall, best }}
        name={t(name)}
        tabIndex={isStop ? 0 : -1}
        onFocus={() => onStop(name)}
        onPointerDown={(e) => planner.drag.grab(e, { tile, type: tile.type, label: t(name), icon })}
        onClick={() => {
          planner.do.add(tile);
          onAdded?.();
        }}
      />
    </Tooltip>
  );
}
