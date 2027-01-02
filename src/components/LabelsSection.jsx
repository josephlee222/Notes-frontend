import { useEffect, useRef, useState } from 'react';
import { Box, Button, Divider, IconButton, InputBase, ListItemButton, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Tooltip, Typography } from '@mui/material';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ExpandLess from '@mui/icons-material/ExpandLess';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Close from '@mui/icons-material/Close';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import AddRounded from '@mui/icons-material/AddRounded';
import Check from '@mui/icons-material/Check';
import { useLocation } from 'react-router-dom';
import { useNotes } from '../hooks';
import { labelKey } from '../notes';
import {
  ancestorsOf,
  COLOR_NAMES,
  flatten,
  getLabelList,
  isPinned,
  LABEL_COLORS,
  labelFinder,
  noteLabelOpened,
  OPEN,
  RECENT,
  setLabelColor,
  setLabelList,
  sortNodes,
  togglePin,
  useLabelList,
  useLabelPrefs,
  useLabelTree,
} from '../labels';
import { keyBefore, useLabelNow } from '../labelNow';
import { chevronTransition, foldProps, toggleFold, useRowMotion } from '../motion';
import { num, t, tn } from '../i18n';
import { isEscape } from '../keys';
import { CLAMPED_TAILS } from '../noteText';

const ROW = 44;
const INDENT = 14;
const FIND_FROM = 12;
const tagLink = (path) => `/?tag=${encodeURIComponent(path)}`;

// Passes className on, so a Chip's icon spacing (.MuiChip-icon) applies when the dot is its icon.
export function ColorDot({ color, size = 10, className }) {
  return <Box component="span" className={className ? `own-colour ${className}` : 'own-colour'} sx={{ width: size, height: size, borderRadius: '50%', bgcolor: color, display: 'inline-block', flexShrink: 0 }} />;
}

const sideways = (e) => {
  const next = { ArrowRight: 'nextElementSibling', ArrowLeft: 'previousElementSibling' }[e.key];
  if (next) document.activeElement[next]?.focus();
};

// Pin and colour, from a long-press or right-click on a label, and in Edit labels.
export function LabelMenu({ anchor, path, onClose, onEdit, colorsOnly }) {
  const prefs = useLabelPrefs();
  const pinned = path && isPinned(path, prefs.pinned);
  const current = path ? prefs.colors[labelKey(path)] : null;
  return (
    <Menu variant={colorsOnly ? 'selectedMenu' : 'menu'} anchorEl={anchor} open={!!anchor} onClose={onClose} slotProps={{ list: { dense: true, 'aria-label': path ? t('Options for {label}', { label: path.split('/').join(' › ') }) : undefined } }}>
      {!colorsOnly && (
        <MenuItem
          onClick={() => {
            togglePin(path);
            onClose();
          }}
        >
          <ListItemIcon>
            <PushPinOutlined fontSize="small" />
          </ListItemIcon>
          {pinned ? t('Unpin label') : t('Pin label')}
        </MenuItem>
      )}
      <Typography variant="caption" color="textSecondary" sx={{ px: 2, pt: 1, display: 'block' }}>
        {t('Colour')}
      </Typography>
      {/* Part of the menu for the keyboard: up and down go on through the colours, and so do left and right. */}
      <Box role="group" aria-label={t('Label colour')} onKeyDown={sideways} sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, 40px)', gap: 0.25, px: 1.5, pb: 1 }}>
        {[null, ...Object.keys(LABEL_COLORS)].map((name) => {
          const on = (current || null) === name;
          const label = name ? t(COLOR_NAMES[name]) : t('No colour');
          return (
            <Tooltip key={name} title={label}>
              <MenuItem
                role="menuitemradio"
                aria-checked={on}
                aria-label={label}
                selected={on}
                onClick={() => {
                  setLabelColor(path, name);
                  onClose();
                }}
                sx={{ width: 40, height: 40, minHeight: 40, p: 0, justifyContent: 'center', borderRadius: '50%' }}
              >
                <Box className="own-colour" sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: LABEL_COLORS[name], border: name ? 0 : 1, borderColor: 'text.secondary', display: 'grid', placeItems: 'center', color: name ? '#fff' : 'inherit', ...(on && { outline: '2px solid', outlineColor: 'text.primary', outlineOffset: 2 }) }}>
                  {name ? on && <Check sx={{ fontSize: 16 }} /> : <Close sx={{ fontSize: 16 }} />}
                </Box>
              </MenuItem>
            </Tooltip>
          );
        })}
      </Box>
      {onEdit && <Divider />}
      {onEdit && (
        <MenuItem
          onClick={() => {
            onClose();
            onEdit();
          }}
        >
          <ListItemIcon>
            <EditOutlined fontSize="small" />
          </ListItemIcon>
          {t('Edit labels')}
        </MenuItem>
      )}
    </Menu>
  );
}

// Long-press on touch, right-click with a mouse.
function useLongPress(onLong) {
  const t = useRef(null);
  const fired = useRef(false);
  const start = (e) => {
    fired.current = false; // (no click comes after a right click)
    if (e.pointerType === 'mouse') return;
    const el = e.currentTarget;
    clearTimeout(t.current);
    t.current = setTimeout(() => {
      fired.current = true;
      onLong(el);
    }, 500);
  };
  const cancel = () => clearTimeout(t.current);
  return {
    onPointerDown: start,
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (e) => {
      e.preventDefault();
      cancel();
      fired.current = true;
      onLong(e.currentTarget);
    },
    onClickCapture: (e) => {
      if (fired.current && e.detail) { // (not from the keyboard)
        e.preventDefault();
        e.stopPropagation();
        fired.current = false;
      }
    },
  };
}

function Row({ node, label, depth = 0, selected, open, onToggle, onGo, onMenu, color, title, showCount = true, inTree = false }) {
  const press = useLongPress((el) => onMenu(el, node.path));
  const hasKids = node.children.length > 0 && onToggle;
  return (
    // The chevron sits inside the row's highlight but is its own button, laid over the row's
    // left padding (a button can't hold another button).
    <Box {...(inTree ? foldProps(node.key) : {})} sx={{ position: 'relative', display: 'flex', alignItems: 'center', pl: 0.5 + depth * (INDENT / 8) }}>
      {/* Thin guide lines show which parent a nested label sits in. */}
      {Array.from({ length: depth }, (_, d) => (
        <Box key={d} aria-hidden sx={{ position: 'absolute', top: 0, bottom: 0, left: 4 + 16 + d * INDENT, width: '1px', bgcolor: 'divider' }} />
      ))}
      <ListItemButton
        selected={selected}
        onClick={() => onGo(tagLink(node.path))}
        {...press}
        title={title || node.path.split('/').join(' › ')}
        aria-current={selected ? 'page' : undefined}
        sx={{
          flex: 1,
          minWidth: 0,
          minHeight: ROW,
          py: 0.5,
          pl: `${32 + (depth === 0 || color ? 4 : 8)}px`,
          pr: 1.5,
          gap: 0.5,
          borderRadius: '22px',
          WebkitTouchCallout: 'none',
          userSelect: 'none',
          '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' },
        }}
      >
        {depth === 0 || color ? (
          <Box sx={{ width: 24, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'inherit' }}>
            {color ? <ColorDot color={color} size={12} /> : <LabelOutlined sx={{ fontSize: 20 }} />}
          </Box>
        ) : null}
        <ListItemText
          primary={label || node.leaf}
          sx={{ minWidth: 0, my: 0, ml: 0.5 }}
          slotProps={{ primary: { sx: { ...CLAMPED_TAILS, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere', fontWeight: selected ? 600 : 400, lineHeight: 1.3 } } }}
        />
        {showCount && node.total > 0 && (
          <Typography variant="caption" color="inherit" sx={{ opacity: 0.7, ml: 1, flexShrink: 0, minWidth: 16, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
            {num(node.total)}
          </Typography>
        )}
      </ListItemButton>
      {hasKids && (
        <IconButton
          size="small"
          aria-label={t(open ? 'Collapse {name}' : 'Expand {name}', { name: node.leaf })}
          aria-expanded={open}
          onClick={() => onToggle(node)}
          sx={{ position: 'absolute', left: 4 + depth * INDENT, top: '50%', transform: 'translateY(-50%)', minWidth: 32, minHeight: 32, color: selected ? 'inherit' : 'text.secondary', zIndex: 1 }}
        >
          <ChevronRight sx={{ fontSize: 20, transform: open ? 'rotate(90deg)' : 'none', transition: chevronTransition }} />
        </IconButton>
      )}
    </Box>
  );
}

// The labels part of the navigation drawer and the rail's labels panel: pinned labels, a
// collapsible tree with counts that include sub-labels, a filter box and a smart "more".
// In the rail's panel the panel title already says Labels, so `inPanel` drops that heading (keeping
// "All labels" only to separate them from pinned ones) and the panel header holds Edit.
export default function LabelsSection({ onGo, onEdit, reserve = 720, inPanel = false }) {
  const notes = useNotes();
  const loc = useLocation();
  const prefs = useLabelPrefs();
  const { sort } = prefs;
  const tree = useLabelTree(notes);
  const active = labelKey(useLabelNow(new URLSearchParams(loc.search).get('tag')));
  const openSet = new Set(useLabelList(OPEN));
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(() => localStorage.getItem('notes.drawer.allLabels') === '1');
  const [menu, setMenu] = useState(null);
  const [height, setHeight] = useState(() => window.innerHeight);
  useEffect(() => {
    const on = () => setHeight(window.innerHeight);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  useEffect(() => {
    if (active) noteLabelOpened(active);
  }, [active]);

  const forced = new Set(ancestorsOf(active));
  const isOpen = (n) => openSet.has(n.key) || forced.has(n.key);
  const toggle = (n) => {
    const opening = !isOpen(n);
    // Closing the branch that holds the open label would hide it, so it stays open.
    if (forced.has(n.key)) return;
    toggleFold(n.key, opening, () => {
      const others = getLabelList(OPEN).filter((k) => k !== n.key);
      setLabelList(OPEN, opening ? [...others, n.key] : others);
    });
  };
  const list = useRef(null);
  useRowMotion(list, keyBefore);
  // In the list only a label's own colour shows; chips on cards also take a parent's colour.
  const colorFor = (n) => LABEL_COLORS[prefs.colors[n.key]] || null;
  const openMenu = (el, path) => setMenu({ el, path });

  // Fit whole top-level labels to the screen height. The one holding the open label and the
  // last few opened always stay.
  const roots = sortNodes(tree.roots, sort);
  const rowsOf = (r) => flatten([r], sort, isOpen).length;
  const budget = Math.max(5, Math.floor((height - reserve) / ROW));
  const must = new Set([active, ...getLabelList(RECENT).slice(0, 3)].filter(Boolean).map((k) => k.split('/')[0]));
  let used = roots.filter((r) => must.has(r.key)).reduce((a, r) => a + rowsOf(r), 0);
  const keep = new Set(must);
  for (const r of roots) {
    if (keep.has(r.key)) continue;
    if (used + rowsOf(r) > budget) break;
    keep.add(r.key);
    used += rowsOf(r);
  }
  const hidden = roots.filter((r) => !keep.has(r.key)).length;
  const collapsible = hidden > 1;
  const shownRoots = collapsible && !showAll ? roots.filter((r) => keep.has(r.key)) : roots;

  const pinned = prefs.pinned.map((p) => tree.byKey.get(labelKey(p))).filter(Boolean);
  const query = q.trim();
  const finds = labelFinder(query);
  const matches = query ? flatten(tree.roots, sort).filter((n) => finds(n.path)) : [];

  const row = (n, extra = {}) => (
    <Row
      key={(extra.keyPrefix || '') + n.key}
      node={n}
      depth={n.depth}
      selected={n.key === active}
      open={isOpen(n)}
      onToggle={toggle}
      onGo={onGo}
      onMenu={openMenu}
      color={colorFor(n)}
      {...extra}
    />
  );

  return (
    <>
      {pinned.length > 0 && (
        <>
          <ListSubheader component="div" sx={{ bgcolor: 'transparent', lineHeight: '36px' }} disableSticky>
            {t('Pinned', { ctx: 'label' })}
          </ListSubheader>
          {pinned.map((n) => row(n, { keyPrefix: 'pin:', depth: 0, onToggle: null }))}
        </>
      )}
      {!inPanel ? (
        <ListSubheader component="div" sx={{ bgcolor: 'transparent', lineHeight: '36px', display: 'flex', alignItems: 'center', pr: 1 }} disableSticky>
          <Box sx={{ flex: 1 }}>{t('Labels')}</Box>
          {tree.size > 0 && (
            <Button size="small" onClick={onEdit} sx={{ minHeight: 32, px: 1.5 }}>
              {t('Edit')}
            </Button>
          )}
        </ListSubheader>
      ) : (
        pinned.length > 0 && (
          <ListSubheader component="div" sx={{ bgcolor: 'transparent', lineHeight: '36px' }} disableSticky>
            {t('All labels')}
          </ListSubheader>
        )
      )}
      {tree.size > FIND_FROM && (
        <Box sx={{ mx: 1, mb: 0.5, px: 1.5, minHeight: 40, borderRadius: '20px', border: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 1, '&:focus-within': { borderColor: 'primary.main' } }}>
          <SearchRounded sx={{ fontSize: 20, color: 'text.secondary' }} />
          <InputBase value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search labels')} sx={{ flex: 1, fontSize: '0.875rem' }} inputProps={{ 'aria-label': t('Search labels') }} onKeyDown={(e) => isEscape(e) && setQ('')} />
          {q && (
            <IconButton size="small" aria-label={t('Clear')} onClick={() => setQ('')} sx={{ minWidth: 32, minHeight: 32 }}>
              <Close sx={{ fontSize: 18 }} />
            </IconButton>
          )}
        </Box>
      )}
      {query ? (
        matches.length ? (
          matches.map((n) => row(n, { depth: 0, onToggle: null, label: n.path.split('/').join(' › ') }))
        ) : (
          <Typography variant="body2" color="textSecondary" sx={{ px: 2.5, py: 1 }}>
            {t('No matching labels')}
          </Typography>
        )
      ) : (
        <>
          <div ref={list}>{flatten(shownRoots, sort, isOpen).map((n) => row(n, { inTree: true }))}</div>
          {collapsible && (
            <ListItemButton
              sx={{ minHeight: ROW, pl: 0.5, color: 'primary.dark' }}
              onClick={() => {
                localStorage.setItem('notes.drawer.allLabels', showAll ? '0' : '1');
                setShowAll(!showAll);
              }}
            >
              <Box sx={{ width: 32, display: 'flex', justifyContent: 'center' }}>{showAll ? <ExpandLess /> : <ExpandMore />}</Box>
              <ListItemText primary={showAll ? t('Show fewer') : tn(hidden, '{n} more label', '{n} more labels')} sx={{ ml: 0.5 }} />
            </ListItemButton>
          )}
        </>
      )}
      {tree.size === 0 && (
        <ListItemButton sx={{ minHeight: 48 }} onClick={onEdit}>
          <ListItemIcon>
            <AddRounded />
          </ListItemIcon>
          <ListItemText primary={t('Create label')} />
        </ListItemButton>
      )}
      <LabelMenu anchor={menu?.el} path={menu?.path} onClose={() => setMenu(null)} onEdit={onEdit} />
    </>
  );
}
