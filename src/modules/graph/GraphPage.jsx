import { useMemo, useRef, useState } from 'react';
import { Autocomplete, Box, Button, Chip, Divider, IconButton, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Paper, Radio, Stack, Switch, TextField, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import HubOutlined from '@mui/icons-material/HubOutlined';
import Add from '@mui/icons-material/Add';
import Remove from '@mui/icons-material/Remove';
import CenterFocusStrongOutlined from '@mui/icons-material/CenterFocusStrongOutlined';
import FilterListRounded from '@mui/icons-material/FilterListRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Close from '@mui/icons-material/Close';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import { useSearchParams } from 'react-router-dom';
import { picture } from '../../components/picture';
import TopBar from '../../components/TopBar';
import { useNotes } from '../../hooks';
import { buildGraph } from '../../graph';
import { noteColor } from '../../notes';
import { useEnterClass, useMotionNav } from '../../motion';
import { useBackToClose } from '../../backstack';
import { focusPage } from '../../motion/focus';
import { isEscape } from '../../keys';
import { getLabelPrefs, LABEL_COLORS, useLabelPrefs } from '../../labels';
import { useResetOn } from '../../useReset';
import { finder } from '../../fold';
import { t, tn } from '../../i18n';
import { atEnd } from '../../components/edges';
import GraphMap from './GraphMap';

// Colour by label: the three most used top-level labels get categorical hues (blue, orange,
// aqua: the set that stays distinguishable for colour-blind readers), the rest are "Other".
const LABEL_HUES = { light: ['#257de0', '#f47230', '#00b894'], dark: ['#338ced', '#e76624', '#00a888'] };

const NONE = new Set();

const MapButton = ({ label, onClick, children }) => (
  <Tooltip title={label} placement="left">
    <IconButton aria-label={label} onClick={onClick} sx={{ bgcolor: 'background.paper', boxShadow: 2, '&:hover': { bgcolor: 'background.paper' } }}>
      {children}
    </IconButton>
  </Tooltip>
);

export default function Graph() {
  const theme = useTheme();
  const [params] = useSearchParams();
  const notes = useNotes();
  const [showUnlinked, setShowUnlinked] = useState(() => localStorage.getItem('notes.graph.unlinked') === '1');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [menuEl, setMenuEl] = useState(null);
  const labelColors = useLabelPrefs('colors');
  const [colorBy, setColorBy] = useState(() => localStorage.getItem('notes.graph.colorBy') || (Object.keys(getLabelPrefs().colors || {}).length ? 'label' : 'note'));
  const [finding, setFinding] = useState(false);
  const [selected, setSelected] = useState(params.get('focus'));
  const map = useRef(null); // see GraphMap
  useBackToClose(!!selected, () => setSelected(null));

  const graph = useMemo(() => buildGraph(notes, { includeArchived }), [notes, includeArchived]);
  const shown = useMemo(() => (showUnlinked ? graph : { nodes: graph.nodes.filter((n) => n.degree > 0), edges: graph.edges }), [graph, showUnlinked]);
  // Opened from a note without links ("Show in graph"): show unlinked notes so it is there.
  const focus = params.get('focus');
  useResetOn([focus, graph], () => {
    if (focus && graph.nodes.some((n) => n.id === focus && !n.degree)) setShowUnlinked(true);
  });
  const neighbours = useMemo(() => {
    const m = new Map();
    for (const e of shown.edges) {
      if (!m.has(e.s)) m.set(e.s, new Set());
      if (!m.has(e.t)) m.set(e.t, new Set());
      m.get(e.s).add(e.t);
      m.get(e.t).add(e.s);
    }
    return m;
  }, [shown]);

  const motionNav = useMotionNav();
  // The zoom buttons fade in when the graph appears on its own, not on top of a page transition.
  const controlsEnter = useEnterClass('anim-fade-in');
  const open = (id) => motionNav.openNote(id);
  const sel = selected && shown.nodes.find((n) => n.id === selected);
  const near = selected ? neighbours.get(selected) || NONE : null;
  const nodeById = useMemo(() => new Map(shown.nodes.map((n) => [n.id, n])), [shown]);
  const dark = theme.palette.mode === 'dark';
  const linked = graph.edges.length > 0;
  // Labels the person has coloured keep their colour; the three busiest of the rest get the
  // chart hues, and everything else is "Other".
  const labelHues = useMemo(() => {
    const counts = new Map();
    for (const n of shown.nodes) if (n.label) counts.set(n.label.toLowerCase(), { name: n.label, c: (counts.get(n.label.toLowerCase())?.c || 0) + 1 });
    const own = (k) => LABEL_COLORS[labelColors[k]];
    const ranked = [...counts.entries()].sort((a, b) => b[1].c - a[1].c);
    const hues = LABEL_HUES[dark ? 'dark' : 'light'];
    const out = new Map(ranked.filter(([k]) => own(k)).map(([k, v]) => [k, { name: v.name, hue: own(k) }]));
    ranked
      .filter(([k]) => !own(k))
      .slice(0, 3)
      .forEach(([k, v], i) => out.set(k, { name: v.name, hue: hues[i] }));
    return out;
  }, [shown, dark, labelColors]);
  const fillFor = (n) => {
    if (colorBy === 'label') return labelHues.get(n.label?.toLowerCase())?.hue || (dark ? theme.palette.grey[700] : theme.palette.grey[400]);
    return noteColor(n.color, theme.palette.mode) || (dark ? theme.palette.grey[800] : '#fff');
  };

  // The keyboard goes on from the note on the map when the field or the button that it was on goes.
  const toDot = (id) => document.querySelector(`[data-id="${id}"]`)?.focus({ preventScroll: true });
  const onKeyDown = (e) => {
    if (!isEscape(e) || (!finding && !sel)) return;
    e.preventDefault();
    if (finding) {
      focusPage();
      setFinding(false);
    } else {
      toDot(sel.id);
      setSelected(null);
    }
  };

  return (
    <Box onKeyDown={onKeyDown} sx={{ height: 'var(--app-h)', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <TopBar title={t('Graph')}>
        {(linked || showUnlinked) && (
          <Tooltip title={t('Find a note')}>
            <IconButton color="inherit" aria-label={t('Find a note')} onClick={() => setFinding(!finding)}>
              <SearchRounded />
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title={t('Filter')}>
          <IconButton color="inherit" aria-label={t('Filter')} onClick={(e) => setMenuEl(e.currentTarget)}>
            <FilterListRounded />
          </IconButton>
        </Tooltip>
      </TopBar>
      <Menu {...atEnd} anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
        <MenuItem
          role="menuitemcheckbox"
          aria-checked={showUnlinked}
          onClick={() => {
            localStorage.setItem('notes.graph.unlinked', showUnlinked ? '0' : '1');
            setShowUnlinked(!showUnlinked);
            map.current?.follow();
          }}
        >
          <ListItemText>{t('Show notes without links')}</ListItemText>
          <Switch edge="end" size="small" checked={showUnlinked} sx={{ ml: 2 }} {...picture} />
        </MenuItem>
        <MenuItem
          role="menuitemcheckbox"
          aria-checked={includeArchived}
          onClick={() => {
            setIncludeArchived(!includeArchived);
            map.current?.follow();
          }}
        >
          <ListItemText>{t('Include archived notes')}</ListItemText>
          <Switch edge="end" size="small" checked={includeArchived} sx={{ ml: 2 }} {...picture} />
        </MenuItem>
        <Divider />
        <ListSubheader role="presentation" sx={{ lineHeight: '36px', bgcolor: 'transparent' }}>{t('Colour dots by')}</ListSubheader>
        {[
          ['note', t('Note colour')],
          ['label', t('Label')],
        ].map(([k, name]) => (
          <MenuItem
            key={k}
            role="menuitemradio"
            aria-checked={colorBy === k}
            onClick={() => {
              localStorage.setItem('notes.graph.colorBy', k);
              setColorBy(k);
            }}
          >
            <ListItemIcon>
              <Radio size="small" checked={colorBy === k} sx={{ p: 0 }} {...picture} />
            </ListItemIcon>
            {name}
          </MenuItem>
        ))}
      </Menu>
      {finding && (
        <Box sx={{ px: 2, py: 1, bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
          <Autocomplete
            size="small"
            autoHighlight
            openOnFocus
            options={shown.nodes}
            getOptionLabel={(n) => n.title}
            getOptionKey={(n) => n.id}
            filterOptions={(all, { inputValue }) => {
              const finds = finder(inputValue);
              return all.filter((n) => finds(n.title));
            }}
            onChange={(_, n) => {
              if (!n) return;
              setSelected(n.id);
              map.current.fit(n.id);
              toDot(n.id);
              setFinding(false);
            }}
            renderInput={(params) => <TextField {...params} autoFocus placeholder={t('Find a note')} slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps?.htmlInput, 'aria-label': t('Find a note') } }} />}
          />
        </Box>
      )}
      <Box sx={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {colorBy === 'label' && (linked || showUnlinked) && (
          <Stack direction="row" role="group" aria-label={t('Legend')} sx={{ position: 'absolute', top: 8, left: 8, right: 8, gap: 0.75, flexWrap: 'wrap', zIndex: 1, pointerEvents: 'none' }}>
            {[...labelHues.values(), { name: t('Other'), hue: dark ? theme.palette.grey[700] : theme.palette.grey[400] }].map((l) => (
              <Box key={l.name} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 1.25, py: 0.5, borderRadius: '16px', bgcolor: alpha(theme.palette.background.paper, 0.9), boxShadow: 1, typography: 'caption', color: 'text.primary' }}>
                <Box className="own-colour" sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: l.hue }} />
                {l.name}
              </Box>
            ))}
          </Stack>
        )}
        {notes && !linked && !showUnlinked ? (
          <Stack sx={{ height: '100%', alignItems: 'center', justifyContent: 'center', px: 4, textAlign: 'center', color: 'text.secondary', gap: 1.5 }}>
            <HubOutlined sx={{ fontSize: 64, color: 'primary.main' }} />
            <Typography variant="h6" color="textPrimary">
              {t('No linked notes yet')}
            </Typography>
            <Typography>{t('Type [[ in a note and pick another note to link them. Linked notes show up here as a map.')}</Typography>
            <Button color="inherit" onClick={() => setShowUnlinked(true)}>
              {t('Show all notes anyway')}
            </Button>
          </Stack>
        ) : (
          <GraphMap ref={map} graph={shown} selected={selected} near={near} fillFor={fillFor} onSelect={setSelected} onOpen={open} />
        )}
        {(linked || showUnlinked) && !sel && (
          <Stack spacing={1} className={controlsEnter} sx={{ position: 'absolute', right: 'calc(16px + var(--edge-r))', bottom: 'calc(16px + env(safe-area-inset-bottom))' }}>
            <MapButton label={t('Zoom in')} onClick={() => map.current.zoomBy(1.4)}>
              <Add />
            </MapButton>
            <MapButton label={t('Zoom out')} onClick={() => map.current.zoomBy(1 / 1.4)}>
              <Remove />
            </MapButton>
            <MapButton label={t('Fit to screen')} onClick={() => map.current.fit()}>
              <CenterFocusStrongOutlined />
            </MapButton>
          </Stack>
        )}
        {sel && (
          <Paper
            elevation={4}
            className="anim-rise-in"
            sx={{ position: 'absolute', left: 12, right: 'calc(12px + var(--edge-r))', bottom: 'calc(12px + env(safe-area-inset-bottom))', maxWidth: 560, mx: 'auto', p: 2, borderRadius: '20px' }}
          >
            <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }} noWrap>
                  {sel.title}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  {sel.degree ? tn(sel.degree, 'Linked with {n} note', 'Linked with {n} notes') : t('No links yet')}
                </Typography>
              </Box>
              <IconButton size="small" aria-label={t('Close')} onClick={() => (toDot(sel.id), setSelected(null))} sx={{ mt: -0.5, mr: -0.5 }}>
                <Close fontSize="small" />
              </IconButton>
            </Stack>
            {near?.size > 0 && (
              <Stack direction="row" sx={{ gap: 1, mt: 1.5, overflowX: 'auto', pb: 0.5 }}>
                {[...near].slice(0, 12).map((id) => (
                  <Chip key={id} variant="outlined" label={nodeById.get(id)?.title} onClick={() => (toDot(id), setSelected(id), map.current.fit(id))} sx={{ flexShrink: 0, maxWidth: 200 }} />
                ))}
              </Stack>
            )}
            <Button variant="contained" startIcon={<OpenInNewRounded />} onClick={() => open(sel.id)} sx={{ mt: 1.5 }}>
              {t('Open note')}
            </Button>
          </Paper>
        )}
      </Box>
    </Box>
  );
}
