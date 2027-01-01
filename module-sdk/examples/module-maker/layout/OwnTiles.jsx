// The group "Yours" in the list of parts: what this person has saved of their modules, as tiles like the others, each with a menu.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, IconButton, Typography } from '@mui/material';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import InterestsOutlined from '@mui/icons-material/InterestsOutlined';
import MoreVertRounded from '@mui/icons-material/MoreVertRounded';
import { animate, ask, openMenu, openPage, reduced, snack, t, trouble } from 'notes-kit/react';
import { useHasGallery } from '../gallery/here.js';
import { sharePart } from '../gallery/sharePart.js';
import { shareItem } from '../gallery/sharing.js';
import { wasDeleted } from '../home/actions.js';
import { kindOf, tileOf } from '../model/catalogue.js';
import { changePart, parts, removePart, useParts } from '../state/parts.js';
import { GroupName } from '../ui/controls.jsx';
import { pickIcon } from '../ui/pickIcon.js';
import { iconNamed } from './icons.js';
import { usePlanner } from './Planner.jsx';
import { TileButton, tilesIn } from './TileButton.jsx';

const FEW = 6; // show at first
const SLOW = 300; // ms after which one sees that it is being fetched
const NEW = 2000; // ms for which one that was saved counts as new

/** Which tile of the list it is, those of one's own and the others. */
export const idOf = ({ own, name }) => (own ? `own:${own}` : name);
/** The tiles { own: its key, name, type, icon, isKnown, at, from: the project it is from }, and { loading, error, reload }. */
export function useOwnTiles() {
  const { cards, ...rest } = useParts();
  const tiles = useMemo(() => cards.map(({ key, name, type, icon, at, from }) => ({ own: key, name, type, at, from, isKnown: !!kindOf(type), icon: icon || iconNamed(kindOf(type) && tileOf({ type, props: {} }).icon) })), [cards]);
  return { tiles, ...rest };
}

/** tiles: those that show; few: only the first ones, and a tile for the rest. at: the id of the tile that Tab goes to. */
export function OwnTiles({ tiles, few, loading, error, reload, tall, best, at, onStop, onAdded }) {
  const [all, setAll] = useState(false);
  const group = useRef(null);
  const canFind = useHasGallery();
  if (loading && !error) return null;
  const shown = few && !all && tiles.length > FEW ? tiles.slice(0, FEW) : tiles;
  const more = () => {
    setAll(true);
    setTimeout(() => group.current?.querySelectorAll('[data-tile]')[FEW]?.focus());
  };
  return (
    <Box ref={group} component="section" aria-label={t('Yours')} sx={{ mb: 2 }}>
      <GroupName sx={{ mb: 1 }}>{t('Yours')}</GroupName>
      {error && !tiles.length ? (
        <Typography variant="body2" color="textSecondary" component="div">
          {t("Your parts couldn't be fetched.")}
          <Button size="small" onClick={reload} sx={{ display: 'block', ml: -0.75 }}>{t('Try again')}</Button>
        </Typography>
      ) : tiles.length ? (
        <Box sx={tilesIn(tall)}>
          {shown.map((tile) => <OwnTile key={tile.own} tile={tile} tall={tall} best={tile === best} isStop={idOf(tile) === at} onStop={onStop} onAdded={onAdded} onGone={() => focusNear(group.current)} />)}
          {shown.length < tiles.length && <TileButton id="all" name={t('Show all {n}', { n: tiles.length })} tall={tall} tabIndex={-1} onClick={more} sx={{ justifyContent: 'center', px: 1, color: 'text.secondary', bgcolor: 'transparent' }} />}
        </Box>
      ) : (
        <Typography variant="body2" color="textSecondary">{t('Select a part and save it with what it does and its data. It then shows here, in all your modules.')}</Typography>
      )}
      {canFind && <Button size="small" startIcon={<GroupsOutlined />} onClick={() => openPage('gallery', { kind: 'part' })} sx={{ mt: 0.5, ml: -1.25 }}>{t('Find parts from others')}</Button>}
    </Box>
  );
}
/** A tile went that had the focus, or whose menu had it. */
const focusNear = (group) => setTimeout(() => (document.activeElement === document.body || !document.activeElement) && (group?.isConnected ? group : document).querySelector('[data-tile]')?.focus(), 60);

function OwnTile({ tile, tall, best, isStop, onStop, onAdded, onGone }) {
  const planner = usePlanner();
  const { own, name, icon, isKnown } = tile;
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  const pointer = useRef('');
  // One that was just saved grows into its place, where it can be seen.
  useEffect(() => {
    if (Date.now() - tile.at > NEW) return;
    box.current.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'instant' : 'smooth' });
    if (!reduced()) animate(box.current, [{ opacity: 0, transform: 'scale(0.8)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
  }, [tile.at]);

  const add = async () => {
    const slow = setTimeout(setBusy, SLOW, true);
    const here = () => {
      clearTimeout(slow);
      setBusy(false);
    };
    await planner.do.add(tile, () => (here(), onAdded?.()));
    here();
  };
  const rename = async () => {
    const next = await ask({ title: t('Rename this part'), ok: t('Rename'), value: name, taken: Object.values(parts.value).map((card) => card.name) });
    if (next) changePart(own, { name: next });
  };
  const choose = async () => {
    const picked = await pickIcon({ value: parts.value[own]?.icon ? { d: parts.value[own].icon } : null });
    if (picked !== undefined) changePart(own, { icon: picked?.d || '' });
  };
  async function remove() {
    try {
      const isShared = !!parts.value[own]?.shared;
      const bringBack = await removePart(own);
      snack(wasDeleted(name, isShared), { undo: () => bringBack().catch((e) => snack(trouble(e, t("That couldn't be brought back. Try again.")))) });
      onGone();
    } catch (e) {
      snack(trouble(e, t("That couldn't be deleted. Try again.")));
    }
  }
  const menu = (at) =>
    openMenu(
      at,
      [
        { label: t('Rename…'), icon: EditOutlined, onPick: rename },
        { label: t('Choose an icon…'), icon: InterestsOutlined, onPick: choose },
        shareItem(() => sharePart(own)),
        { divider: true },
        { label: t('Delete'), icon: DeleteOutlineRounded, danger: true, onPick: remove },
      ],
      { label: name },
    );
  return (
    <Box ref={box} sx={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', minWidth: 0, scrollMarginTop: '40px', '& > [data-more]': { opacity: 0 }, '&:hover > [data-more], &:focus-within > [data-more]': { opacity: 1 }, '@media (pointer: coarse)': { '& > [data-more]': { opacity: 1 } } }}>
      <TileButton
        id={idOf(tile)}
        own
        title={name}
        {...{ icon, name, tall, best, busy }}
        tabIndex={isStop ? 0 : -1}
        onFocus={() => onStop(idOf(tile))}
        onPointerDown={(e) => {
          pointer.current = e.pointerType;
          if (!isKnown) return;
          planner.do.fetch(tile);
          planner.drag.grab(e, { own: tile, type: tile.type, label: name, icon });
        }}
        onClick={add}
        onContextMenu={(e) => {
          e.preventDefault();
          if (pointer.current !== 'touch') menu(box.current.querySelector('[data-more]')); // (a finger that rests there takes it along)
        }}
        sx={{ ...(!isKnown && { opacity: 0.55 }), ...(!tall && { '@media (pointer: coarse)': { pr: 5 } }) }}
      />
      {/* (Beside the button and not in it: some browsers lose a press on a button in a button.) */}
      <IconButton
        data-more
        aria-label={t('More about {name}', { name })}
        aria-haspopup="menu"
        tabIndex={isStop ? 0 : -1}
        onClick={menu}
        sx={{
          ...{ position: 'absolute', color: tall ? 'primaryContainer.contrastText' : 'text.secondary', p: 0, width: tall ? 28 : 24, height: 28, minWidth: 0, minHeight: 0, transition: 'opacity 150ms, background-color 150ms' },
          ...(tall ? { top: 0, right: 0, '@media (pointer: coarse)': { top: -5, right: -7, width: 40, height: 40 } } : { top: 'calc(50% - 14px)', right: 2, borderRadius: '8px', bgcolor: 'background.paper', '&:hover, &:focus-visible': { bgcolor: 'background.paper', color: 'text.primary' }, '@media (pointer: coarse)': { top: 'calc(50% - 20px)', right: 0, width: 40, height: 40 } }),
        }}
      >
        <MoreVertRounded sx={{ fontSize: 18 }} />
      </IconButton>
    </Box>
  );
}
