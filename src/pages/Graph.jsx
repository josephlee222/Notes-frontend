import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Chip, IconButton, ListItemIcon, Menu, MenuItem, Paper, Stack, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import HubOutlined from '@mui/icons-material/HubOutlined';
import Add from '@mui/icons-material/Add';
import Remove from '@mui/icons-material/Remove';
import CenterFocusStrongOutlined from '@mui/icons-material/CenterFocusStrongOutlined';
import FilterListRounded from '@mui/icons-material/FilterListRounded';
import Check from '@mui/icons-material/Check';
import Close from '@mui/icons-material/Close';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import { useNavigate, useSearchParams } from 'react-router-dom';
import TopBar from '../components/TopBar';
import { useNotes } from '../hooks';
import { buildGraph, simulation } from '../graph';
import { noteColor } from '../notes';
import { navTransition } from '../motion';
import { useBackToClose } from '../backstack';

const radius = (deg) => 7 + Math.min(10, Math.sqrt(deg) * 3);

export default function Graph() {
  const theme = useTheme();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const notes = useNotes();
  const [showUnlinked, setShowUnlinked] = useState(() => localStorage.getItem('notes.graph.unlinked') === '1');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [menuEl, setMenuEl] = useState(null);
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
  useEffect(() => {
    if (focus && graph.nodes.some((n) => n.id === focus && !n.degree)) setShowUnlinked(true);
  }, [focus, graph]);
  const sim = useMemo(() => simulation(shown.nodes, shown.edges), [shown]);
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
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) {
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
    // Leave room for labels on the left and the zoom buttons on the right.
    const padX = 72;
    const padY = 48;
    const k = Math.min(1.6, Math.max(0.2, Math.min((size.w - padX * 2) / Math.max(1, x1 - x0), (size.h - padY * 2) / Math.max(1, y1 - y0))));
    setView({ k, x: size.w / 2 - ((x0 + x1) / 2) * k, y: size.h / 2 - ((y0 + y1) / 2) * k });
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

  const open = (id) => navTransition('open', () => nav(`/note/${id}`));
  const sel = selected && shown.nodes.find((n) => n.id === selected);
  const near = selected ? neighbours.get(selected) || new Set() : null;
  const nodeById = useMemo(() => new Map(shown.nodes.map((n) => [n.id, n])), [shown]);
  const dark = theme.palette.mode === 'dark';
  const ink = theme.palette.text.primary;
  const pos = (id) => sim.pts[sim.index.get(id)];
  const button = (label, icon, onClick) => (
    <Tooltip title={label} placement="left">
      <IconButton aria-label={label} onClick={onClick} sx={{ bgcolor: 'background.paper', boxShadow: 2, '&:hover': { bgcolor: 'background.paper' } }}>
        {icon}
      </IconButton>
    </Tooltip>
  );
  const linked = graph.edges.length > 0;

  return (
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <TopBar title="Graph">
        <Tooltip title="Filter">
          <IconButton color="inherit" aria-label="Filter" onClick={(e) => setMenuEl(e.currentTarget)}>
            <FilterListRounded />
          </IconButton>
        </Tooltip>
      </TopBar>
      <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
        <MenuItem
          onClick={() => {
            localStorage.setItem('notes.graph.unlinked', showUnlinked ? '0' : '1');
            setShowUnlinked(!showUnlinked);
            touched.current = false;
          }}
        >
          <ListItemIcon>{showUnlinked && <Check />}</ListItemIcon>
          Show notes without links
        </MenuItem>
        <MenuItem
          onClick={() => {
            setIncludeArchived(!includeArchived);
            touched.current = false;
          }}
        >
          <ListItemIcon>{includeArchived && <Check />}</ListItemIcon>
          Include archived notes
        </MenuItem>
      </Menu>
      <Box ref={boxRef} sx={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {notes && !linked && !showUnlinked ? (
          <Stack sx={{ height: '100%', alignItems: 'center', justifyContent: 'center', px: 4, textAlign: 'center', color: 'text.secondary', gap: 1.5 }}>
            <HubOutlined sx={{ fontSize: 64, color: 'primary.main' }} />
            <Typography variant="h6" color="text.primary">
              No linked notes yet
            </Typography>
            <Typography>Type [[ in a note and pick another note to link them. Linked notes show up here as a map.</Typography>
            <Button color="inherit" onClick={() => setShowUnlinked(true)}>
              Show all notes anyway
            </Button>
          </Stack>
        ) : (
          <svg
            ref={svgRef}
            width="100%"
            height="100%"
            role="img"
            aria-label={`Graph of ${shown.nodes.length} notes and ${shown.edges.length} links`}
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
                const isSel = n.id === selected;
                const isNear = near?.has(n.id);
                const dim = selected && !isSel && !isNear;
                const r = radius(n.degree);
                const showLabel = isSel || isNear || view.k >= 1.3 || (n.degree >= 3 && view.k >= 0.6) || shown.nodes.length <= 12;
                return (
                  <g
                    key={n.id}
                    data-id={n.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${n.title}, ${n.degree} link${n.degree === 1 ? '' : 's'}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isSel) open(n.id);
                        else setSelected(n.id);
                      }
                    }}
                    style={{ cursor: 'pointer', outline: 'none', opacity: dim ? 0.25 : 1, transition: 'opacity 150ms' }}
                  >
                    {/* A larger invisible target makes small nodes easy to tap. */}
                    <circle cx={p.x} cy={p.y} r={Math.max(r, 22 / view.k)} fill="transparent" />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={r}
                      fill={isSel ? theme.palette.accent.main : noteColor(n.color, theme.palette.mode) || (dark ? theme.palette.grey[800] : '#fff')}
                      stroke={isSel ? theme.palette.background.paper : alpha(ink, isNear ? 0.7 : 0.45)}
                      strokeWidth={isSel ? 3 : 1.5}
                      vectorEffect="non-scaling-stroke"
                    />
                    {showLabel && (
                      <text
                        x={p.x}
                        y={p.y + r + 14 / view.k}
                        textAnchor="middle"
                        fontSize={12 / view.k}
                        fontWeight={isSel ? 600 : 400}
                        fill={isSel || isNear ? theme.palette.text.primary : theme.palette.text.secondary}
                        paintOrder="stroke"
                        stroke={theme.palette.background.default}
                        strokeWidth={3 / view.k}
                        style={{ pointerEvents: 'none' }}
                      >
                        {n.title.length > 28 ? n.title.slice(0, 27) + '…' : n.title}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        )}
        {(linked || showUnlinked) && (
          <Stack spacing={1} sx={{ position: 'absolute', right: 16, bottom: sel ? 'calc(176px + env(safe-area-inset-bottom))' : 'calc(16px + env(safe-area-inset-bottom))', transition: 'bottom 200ms' }}>
            {button('Zoom in', <Add />, () => ((touched.current = true), setView((v) => zoomAt(size.w / 2, size.h / 2, 1.4, v))))}
            {button('Zoom out', <Remove />, () => ((touched.current = true), setView((v) => zoomAt(size.w / 2, size.h / 2, 1 / 1.4, v))))}
            {button('Fit to screen', <CenterFocusStrongOutlined />, () => ((touched.current = false), fit()))}
          </Stack>
        )}
        {sel && (
          <Paper
            elevation={4}
            className="anim-rise-in"
            sx={{ position: 'absolute', left: 12, right: 12, bottom: 'calc(12px + env(safe-area-inset-bottom))', maxWidth: 560, mx: 'auto', p: 2, borderRadius: '20px' }}
          >
            <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }} noWrap>
                  {sel.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {sel.degree ? `Linked with ${sel.degree} note${sel.degree === 1 ? '' : 's'}` : 'No links yet'}
                </Typography>
              </Box>
              <IconButton size="small" aria-label="Close" onClick={() => setSelected(null)} sx={{ mt: -0.5, mr: -0.5 }}>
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
              Open note
            </Button>
          </Paper>
        )}
      </Box>
    </Box>
  );
}
