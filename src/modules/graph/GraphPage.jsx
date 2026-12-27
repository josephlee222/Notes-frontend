import { useEffect, useMemo, useRef, useState } from 'react';
import { Autocomplete, Box, Button, Chip, Divider, IconButton, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Paper, Radio, Stack, Switch, TextField, Tooltip, Typography, useMediaQuery } from '@mui/material';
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
import { buildGraph, nodeRadius, simulation, textWidth } from '../../graph';
import { noteColor } from '../../notes';
import { DUR, EASE, transition, useEnterClass, useMotionNav } from '../../motion';
import { useBackToClose } from '../../backstack';
import { getLabelPrefs, LABEL_COLORS, useLabelPrefs } from '../../labels';
import { useResetOn } from '../../useReset';
import { finder } from '../../fold';
import { num, t, tn } from '../../i18n';
import { atEnd } from '../../components/edges';

const radius = nodeRadius;
// Colour by label: the three most used top-level labels get categorical hues (blue, orange,
// aqua: the set that stays distinguishable for colour-blind readers), the rest are "Other".
const LABEL_HUES = { light: ['#257de0', '#f47230', '#00b894'], dark: ['#338ced', '#e76624', '#00a888'] };

// Does a line segment [x1, y1, x2, y2] cross a box {l, r, t, b}?
function segmentHitsBox([x1, y1, x2, y2], { l, r, t, b }) {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  for (const [p, q] of [[-dx, x1 - l], [dx, r - x1], [-dy, y1 - t], [dy, b - y1]]) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const u = q / p;
      if (p < 0) t0 = Math.max(t0, u);
      else t1 = Math.min(t1, u);
      if (t0 > t1) return false;
    }
  }
  return true;
}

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
  const phone = useMediaQuery('(max-width:599px)');
  // Computers get bigger labels and a more compact layout, centred, instead of dots spread to the edges.
  const wide = useMediaQuery('(min-width:900px)');
  const FS = wide ? 14 : 12;
  const CH = FS * 0.283; // about half a character's width at that size
  // Shorter labels on phones so more of them fit side by side.
  const labelText = (title) => {
    const max = phone ? 16 : 28;
    const s = title || t('Untitled');
    if (textWidth(s) <= max) return s;
    let cut = s.slice(0, max - 1);
    while (textWidth(cut) > max - 1) cut = cut.slice(0, -1);
    return cut + '…';
  };
  const [selected, setSelected] = useState(params.get('focus'));
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [, setTick] = useState(0);
  const boxRef = useRef(null);
  const svgRef = useRef(null);
  const touched = useRef(false); // stop auto-fitting once the person pans or zooms
  useBackToClose(!!selected, () => setSelected(null));

  const graph = useMemo(() => buildGraph(notes, { includeArchived }), [notes, includeArchived]);
  const shown = useMemo(() => (showUnlinked ? graph : { nodes: graph.nodes.filter((n) => n.degree > 0), edges: graph.edges }), [graph, showUnlinked]);
  // Opened from a note without links ("Show in graph"): show unlinked notes so it is there.
  const focus = params.get('focus');
  useResetOn([focus, graph], () => {
    if (focus && graph.nodes.some((n) => n.id === focus && !n.degree)) setShowUnlinked(true);
  });
  const tall = useMediaQuery('(orientation: portrait)');
  const sim = useMemo(() => simulation(shown.nodes, shown.edges, { tall, labelScale: phone ? 1.8 : wide ? 1.15 : 1, compact: wide }), [shown, tall, phone, wide]);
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

  // Size of the drawing area.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = (focusId) => {
    const pts = sim.pts;
    if (!pts.length || !size.w) return;
    if (focusId && sim.index.has(focusId)) {
      const p = pts[sim.index.get(focusId)];
      const k = Math.max(view.k, 1.2);
      setView({ k, x: size.w / 2 - p.x * k, y: size.h / 2.4 - p.y * k });
      return;
    }
    // Labels keep their on-screen size at any zoom, so they're measured in screen pixels:
    // about 6.8 px a character at 12 px, centred under the dot.
    const half = pts.map((p, i) => {
      return textWidth(labelText(shown.nodes[i]?.title)) * CH + 4;
    });
    // Phones stack the zoom buttons at the bottom right, so keep the bottom clear there instead.
    const [left, right, top, bottom] = phone ? [12, 12, 24, 216] : [16, 96, 24, 40];
    const areaW = size.w - left - right;
    const areaH = size.h - top - bottom - 28; // room for the labels under the lowest dots
    const w = wide ? Math.min(areaW, 960) : areaW;
    const h = wide ? Math.min(areaH, 640) : areaH;
    const extent = (k) => {
      let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
      pts.forEach((p, i) => {
        a = Math.min(a, p.x * k - half[i]);
        b = Math.max(b, p.x * k + half[i]);
        c = Math.min(c, p.y * k);
        d = Math.max(d, p.y * k);
      });
      return { a, b, c, d };
    };
    const fits = (k) => {
      const e = extent(k);
      return e.b - e.a <= w && e.d - e.c <= h;
    };
    // On phones keep labels readable; the person can pan to see the rest.
    // Dots and labels keep their on-screen size at any zoom, so zooming out further only
    // tightens the spacing; overlapping labels are hidden rather than drawn on top of each other.
    const kMin = phone ? 0.3 : 0.25;
    let lo = kMin, hi = 1.6;
    if (fits(hi)) lo = hi;
    else if (!fits(lo)) hi = lo;
    else for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    const k = lo;
    const e = extent(k);
    // Phones centre the graph in the whole screen height (it was fitted with room kept for the
    // zoom buttons, so it stays clear of them); wider screens centre it in the padded area.
    const mid = phone ? size.h / 2 - 14 : top + areaH / 2;
    setView({ k, x: left + areaW / 2 - (e.a + e.b) / 2, y: mid - (e.c + e.d) / 2 });
  };

  // Run the layout a frame at a time so the page stays responsive.
  useEffect(() => {
    let raf;
    let frames = 0;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = () => {
      let more = sim.step();
      // With reduced motion, settle off-screen in bigger batches.
      if (reduce) for (let i = 0; i < 20 && more; i++) more = sim.step();
      frames++;
      setTick((t) => t + 1);
      if (!touched.current && (frames % 10 === 0 || !more)) fit(selected && frames < 5 ? selected : null);
      if (more) raf = requestAnimationFrame(loop);
      else if (selected && !touched.current) fit(selected);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim, size.w, size.h]);

  // Pan, pinch and tap.
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const zoomAt = (cx, cy, factor, base = view) => {
    const k = Math.min(4, Math.max(0.15, base.k * factor));
    const f = k / base.k;
    return { k, x: cx - (cx - base.x) * f, y: cy - (cy - base.y) * f };
  };
  const local = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onPointerDown = (e) => {
    svgRef.current.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    const [a, b] = [...pointers.current.values()];
    if (pointers.current.size === 1) {
      gesture.current = { start: a, view, moved: false, node: e.target.closest('[data-id]')?.dataset.id || null };
    } else if (b) {
      gesture.current = { pinch: true, dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, view, moved: true };
    }
  };
  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, local(e));
    const g = gesture.current;
    if (!g) return;
    const [a, b] = [...pointers.current.values()];
    if (g.pinch && b) {
      touched.current = true;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const z = zoomAt(g.mid.x, g.mid.y, d / g.dist, g.view);
      setView({ ...z, x: z.x + mid.x - g.mid.x, y: z.y + mid.y - g.mid.y });
    } else if (!g.pinch) {
      const dx = a.x - g.start.x;
      const dy = a.y - g.start.y;
      if (!g.moved && Math.hypot(dx, dy) < 6) return;
      g.moved = true;
      touched.current = true;
      setView({ ...g.view, x: g.view.x + dx, y: g.view.y + dy });
    }
  };
  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (pointers.current.size === 0) {
      if (g && !g.moved) setSelected(g.node);
      gesture.current = null;
    } else if (pointers.current.size === 1) {
      // Lifting one finger of a pinch continues as a pan.
      const [a] = [...pointers.current.values()];
      gesture.current = { start: a, view, moved: true };
    }
  };
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      touched.current = true;
      const r = el.getBoundingClientRect();
      setView((v) => zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015), v));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const motionNav = useMotionNav();
  // The zoom buttons fade in when the graph appears on its own, not on top of a page transition.
  const controlsEnter = useEnterClass('anim-fade-in');
  const open = (id) => motionNav.openNote(id);
  const sel = selected && shown.nodes.find((n) => n.id === selected);
  const near = selected ? neighbours.get(selected) || new Set() : null;
  const nodeById = useMemo(() => new Map(shown.nodes.map((n) => [n.id, n])), [shown]);
  const dark = theme.palette.mode === 'dark';
  const ink = theme.palette.text.primary;
  const pos = (id) => sim.pts[sim.index.get(id)];
  // Which labels to draw: the selected note and its neighbours first, then busier notes. A label
  // that would overlap one already placed is left out; zooming in brings it back.
  // Which labels to draw, and on which side of the dot: the selected note and its neighbours
  // first, then busier notes. A label goes under its dot, or above it when a link line would
  // run through it there. One that would overlap a label already placed is left out; zooming
  // in brings it back.
  const labelSide = new Map();
  const labelled = (() => {
    const ok = new Set();
    const many = shown.nodes.length > 24 && view.k < 0.9;
    const rank = (n) => (n.id === selected ? 1e6 : near?.has(n.id) ? 1e5 : 0) + n.degree;
    const boxes = [];
    const scr = (q) => [q.x * view.k + view.x, q.y * view.k + view.y];
    const segs = shown.edges.map((e) => [pos(e.s), pos(e.t)]).filter(([a, b]) => a && b).map(([a, b]) => [...scr(a), ...scr(b)]);
    const hitsLine = (bx) => segs.some((sg) => segmentHitsBox(sg, bx));
    for (const n of [...shown.nodes].sort((a, b) => rank(b) - rank(a))) {
      const p = pos(n.id);
      if (!p) continue;
      if (many && n.id !== selected && !near?.has(n.id) && n.degree < 3) continue;
      const [cx, cy] = scr(p);
      const rs = (radius(n.degree) / Math.min(1, view.k)) * view.k;
      const half = textWidth(labelText(n.title)) * CH + 3;
      const below = { l: cx - half, r: cx + half, t: cy + rs + 2, b: cy + rs + FS + 6 };
      const above = { l: cx - half, r: cx + half, t: cy - rs - FS - 8, b: cy - rs - 2 };
      const right = { l: cx + rs + 4, r: cx + rs + 4 + half * 2, t: cy - FS / 2 - 3, b: cy + FS / 2 + 3 };
      const left = { l: cx - rs - 4 - half * 2, r: cx - rs - 4, t: cy - FS / 2 - 3, b: cy + FS / 2 + 3 };
      const free = (bx) => !boxes.some((o) => bx.l < o.r && o.l < bx.r && bx.t < o.b && o.t < bx.b);
      let side = null;
      if (free(below) && !hitsLine(below)) side = 'below';
      else if (free(above) && !hitsLine(above)) side = 'above';
      // Beside the dot only on wide screens, where the layout leaves room at the sides.
      else if (wide && free(right) && !hitsLine(right) && right.r < size.w - 72) side = 'right';
      else if (wide && free(left) && !hitsLine(left) && left.l > 8) side = 'left';
      else if (free(below) || n.id === selected) side = 'below';
      if (!side) continue;
      boxes.push({ below, above, right, left }[side]);
      labelSide.set(n.id, side);
      ok.add(n.id);
    }
    return ok;
  })();
  // Zoom buttons: once the person zooms, the graph stops fitting itself; Fit to screen resumes it.
  const zoomBy = (k) => {
    touched.current = true;
    setView((v) => zoomAt(size.w / 2, size.h / 2, k, v));
  };
  const refit = () => {
    touched.current = false;
    fit();
  };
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

  return (
    <Box sx={{ height: 'var(--app-h)', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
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
            touched.current = false;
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
            touched.current = false;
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
              touched.current = false;
              setSelected(n.id);
              fit(n.id);
              setFinding(false);
            }}
            renderInput={(params) => <TextField {...params} autoFocus placeholder={t('Find a note')} slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps?.htmlInput, 'aria-label': t('Find a note') } }} />}
          />
        </Box>
      )}
      <Box
        ref={boxRef}
        sx={{
          flex: 1,
          position: 'relative',
          overflow: 'hidden',
          // Where the keyboard is: a ring around the dot (its first circle), as an outline would be a box around its name too.
          '& g:focus-visible': { opacity: '1 !important', '& > circle:first-of-type': { stroke: 'var(--focus)', strokeWidth: 2.5, vectorEffect: 'non-scaling-stroke' } },
        }}
      >
        {colorBy === 'label' && (linked || showUnlinked) && (
          <Stack direction="row" aria-label={t('Legend')} sx={{ position: 'absolute', top: 8, left: 8, right: 8, gap: 0.75, flexWrap: 'wrap', zIndex: 1, pointerEvents: 'none' }}>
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
          <svg
            ref={svgRef}
            width="100%"
            height="100%"
            role="group"
            aria-label={t('Graph of {notes} notes and {links} links', { notes: num(shown.nodes.length), links: num(shown.edges.length) })}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            style={{ touchAction: 'none', display: 'block', cursor: 'grab', userSelect: 'none' }}
          >
            <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
              {shown.edges.map((e) => {
                const a = pos(e.s);
                const b = pos(e.t);
                if (!a || !b) return null;
                const hot = selected && (e.s === selected || e.t === selected);
                return (
                  <line
                    key={e.s + e.t}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={hot ? theme.palette.primary.main : ink}
                    strokeOpacity={hot ? 0.9 : selected ? 0.08 : 0.22}
                    strokeWidth={hot ? 2 : 1.25}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
              {shown.nodes.map((n) => {
                const p = pos(n.id);
                if (!p) return null;
                const showLabel = labelled.has(n.id);
                const isSel = n.id === selected;
                const isNear = near?.has(n.id);
                const dim = selected && !isSel && !isNear;
                const r = radius(n.degree);
                return (
                  <g
                    key={n.id}
                    data-id={n.id}
                    role="button"
                    tabIndex={0}
                    aria-label={tn(n.degree, '{title}, {n} link', '{title}, {n} links', { title: n.title })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isSel) open(n.id);
                        else setSelected(n.id);
                      }
                    }}
                    style={{ cursor: 'pointer', outline: 'none', opacity: dim ? 0.25 : 1, transition: transition('opacity', DUR.short3, EASE.standard) }}
                  >
                    {/* A larger invisible target makes small nodes easy to tap. */}
                    <circle cx={p.x} cy={p.y} r={Math.max(r / Math.min(1, view.k) + 6 / view.k, 24 / view.k)} fill="transparent" />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={r / Math.min(1, view.k)}
                      fill={fillFor(n)}
                      stroke={isSel ? theme.palette.primary.main : alpha(ink, isNear ? 0.7 : 0.45)}
                      strokeWidth={isSel ? 3.5 : 1.5}
                      vectorEffect="non-scaling-stroke"
                    />
                    {showLabel && (
                      <text
                        {...(() => {
                          const side = labelSide.get(n.id);
                          const rr = r / Math.min(1, view.k);
                          if (side === 'above') return { x: p.x, y: p.y - rr - 6 / view.k, textAnchor: 'middle' };
                          if (side === 'right') return { x: p.x + rr + 6 / view.k, y: p.y + (FS * 0.35) / view.k, textAnchor: 'start' };
                          if (side === 'left') return { x: p.x - rr - 6 / view.k, y: p.y + (FS * 0.35) / view.k, textAnchor: 'end' };
                          return { x: p.x, y: p.y + rr + (FS + 2) / view.k, textAnchor: 'middle' };
                        })()}
                        fontSize={FS / view.k}
                        fontWeight={isSel ? 600 : 400}
                        fill={isSel || isNear ? theme.palette.text.primary : theme.palette.text.secondary}
                        paintOrder="stroke"
                        stroke={theme.palette.background.default}
                        strokeWidth={3 / view.k}
                        style={{ pointerEvents: 'none' }}
                      >
                        {labelText(n.title)}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        )}
        {(linked || showUnlinked) && !sel && (
          <Stack spacing={1} className={controlsEnter} sx={{ position: 'absolute', right: 'calc(16px + var(--edge-r))', bottom: 'calc(16px + env(safe-area-inset-bottom))' }}>
            <MapButton label={t('Zoom in')} onClick={() => zoomBy(1.4)}>
              <Add />
            </MapButton>
            <MapButton label={t('Zoom out')} onClick={() => zoomBy(1 / 1.4)}>
              <Remove />
            </MapButton>
            <MapButton label={t('Fit to screen')} onClick={refit}>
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
              <IconButton size="small" aria-label={t('Close')} onClick={() => setSelected(null)} sx={{ mt: -0.5, mr: -0.5 }}>
                <Close fontSize="small" />
              </IconButton>
            </Stack>
            {near?.size > 0 && (
              <Stack direction="row" sx={{ gap: 1, mt: 1.5, overflowX: 'auto', pb: 0.5 }}>
                {[...near].slice(0, 12).map((id) => (
                  <Chip key={id} variant="outlined" label={nodeById.get(id)?.title} onClick={() => ((touched.current = false), setSelected(id), fit(id))} sx={{ flexShrink: 0, maxWidth: 200 }} />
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
