// The map itself: dots, their names and the lines between them; dragging, pinching and scrolling it; and the layout,
// which settles a frame at a time so the page stays responsive.
//
// There can be hundreds of dots, and while the map moves something changes with every frame. So React draws a dot
// once, and where it is is written straight to the page, once per frame (draw). Which names there is room for is
// worked out at most every 100 ms.
import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, useMediaQuery } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useAppearance } from '../../appearance';
import { nodeRadius, shapeOf, simulation } from '../../graph';
import { DUR, transition } from '../../motion';
import { num, t, tn } from '../../i18n';
import { fontWidth, textScale } from '../../textScale';
import { useLatest } from '../../useLatest';
import { halfWidth, OFFSET, placeNames, shortName } from './names';

const NAMES_EVERY = 100;
const NO_NAMES = new Map();
const same = (a, b) => a.size === b.size && [...a].every(([id, side]) => b.get(id) === side);

// state: 'selected', 'near' (linked with the selected one), 'dim' (not) or null.
const Dot = memo(function Dot({ id, title, degree, fill, name, fontSize, state }) {
  const { palette } = useTheme();
  const marked = state === 'selected' || state === 'near';
  return (
    <g
      data-id={id}
      role="button"
      tabIndex={0}
      aria-label={tn(degree, '{title}, {n} link', '{title}, {n} links', { title })}
      aria-pressed={state === 'selected'}
      style={{ cursor: 'pointer', opacity: state === 'dim' ? 0.25 : 1, transition: transition('opacity', DUR.short3) }}
    >
      {/* A larger invisible target makes small dots easy to tap. */}
      <circle className="target" r={24} fill="transparent" />
      <circle fill={fill} stroke={state === 'selected' ? palette.primary.main : alpha(palette.text.primary, marked ? 0.7 : 0.45)} strokeWidth={state === 'selected' ? 3.5 : 1.5} />
      {name && (
        <text
          fontSize={fontSize}
          fontWeight={state === 'selected' ? 600 : 400}
          fill={marked ? palette.text.primary : palette.text.secondary}
          paintOrder="stroke"
          stroke={palette.background.default}
          strokeWidth={3}
          style={{ pointerEvents: 'none' }}
        >
          {name}
        </text>
      )}
    </g>
  );
});

/**
 * graph: { nodes, edges }. selected: a note's id; near: the ids of the notes linked with it. fillFor(node): its colour.
 * ref: { fit(id), zoomBy(factor), follow() }. The map keeps itself in view until the person moves it; fit() and follow()
 * let it do so again.
 */
export default function GraphMap({ ref, graph: { nodes, edges }, selected, near, fillFor, onSelect, onOpen }) {
  const { palette } = useTheme();
  const phone = useMediaQuery('(max-width:599px)');
  // Computers get bigger names and a more compact layout, centred, instead of dots spread to the edges.
  const wide = useMediaQuery('(min-width:900px)');
  const tall = useMediaQuery('(orientation: portrait)');
  const look = useAppearance();
  const fontSize = (wide ? 14 : 12) * textScale(look);
  const wider = fontWidth(look.font);
  // Shorter names on phones, and in a font with wide letters, so more of them fit side by side.
  const most = Math.round((phone ? 16 : 28) / Math.max(1, wider));
  const names = useMemo(() => new Map(nodes.map((n) => [n.id, shortName(n.title, most)])), [nodes, most]);
  const [sides, setSides] = useState(NO_NAMES); // the names there is room for: id -> side of the dot
  const [size, setSize] = useState({ w: 0, h: 0 });
  const svg = useRef(null);
  const map = useRef(null); // what moves in it: the lines, then the dots
  const view = useRef({ x: 0, y: 0, k: 1 });
  const touched = useRef(false); // the person moved the map: it doesn't fit itself any more

  const shape = useMemo(() => shapeOf({ nodes, edges }), [nodes, edges]);
  // (An edited note is a new object, but the layout only starts anew when notes or links came or went.)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sim = useMemo(() => simulation(nodes, edges, { tall, labelScale: phone ? 1.8 : wide ? 1.15 : 1, compact: wide }), [shape, tall, phone, wide]);
  const at = (id) => sim.pts[sim.index.get(id)];

  // Writes to the page where everything is now. moved: the dots have new places, not only the map as a whole. Dots, names
  // and lines keep their size at any zoom, so only the space between them is scaled. (The group of a dot has no transform
  // of its own: each change of one makes the next slower in Chromium, up to half a second for 300 dots.)
  const drawn = useRef({}); // the zoom the dots were drawn at
  const draw = (moved) => {
    if (!map.current) return;
    const { x, y, k } = view.current;
    map.current.setAttribute('transform', `translate(${x} ${y})`);
    if (!moved && k === drawn.current.k) return;
    const [lines, hot, dots] = map.current.children;
    const write = (el, values) => {
      for (const name in values) el.setAttribute(name, values[name]);
    };
    const isHot = (e) => e.s === selected || e.t === selected;
    const path = (list) => list.map((e) => [at(e.s), at(e.t)]).map(([a, b]) => `M${a.x * k} ${a.y * k}L${b.x * k} ${b.y * k}`).join('');
    lines.setAttribute('d', path(edges.filter((e) => !isHot(e))));
    hot.setAttribute('d', path(edges.filter(isHot)));
    const grown = Math.max(1, k); // close up, the dots get bigger too
    const resize = grown !== drawn.current.grown;
    drawn.current = { k, grown };
    nodes.forEach((n, i) => {
      const p = at(n.id);
      const [cx, cy] = [p.x * k, p.y * k];
      const [target, dot, name] = dots.children[i].children;
      const r = nodeRadius(n.degree) * grown;
      write(target, { cx, cy });
      write(dot, resize ? { cx, cy, r } : { cx, cy });
      if (!name) return;
      const [dx, dy, anchor] = OFFSET[sides.get(n.id)](r, fontSize);
      write(name, { x: cx + dx, y: cy + dy, 'text-anchor': anchor });
    });
  };
  const place = () => {
    const next = placeNames({ nodes, edges, at, view: view.current, names, fontSize, wider, width: wide ? size.w : 0, selected, near });
    setSides((was) => (same(was, next) ? was : next));
  };
  const latest = useLatest({ draw, place });
  // What React has just drawn has no place yet.
  useLayoutEffect(() => {
    drawn.current = {};
    draw(true);
  });

  // Moving the map: drawn with the next frame, and the names a little later.
  const soon = useRef({ frame: 0, names: 0 });
  const namesSoon = useCallback(() => {
    soon.current.names ||= setTimeout(() => {
      soon.current.names = 0;
      latest.current.place();
    }, NAMES_EVERY);
  }, [latest]);
  const show = useCallback(
    (next) => {
      const zoomed = next.k !== view.current.k;
      view.current = next;
      soon.current.frame ||= requestAnimationFrame(() => {
        soon.current.frame = 0;
        latest.current.draw();
      });
      if (zoomed) namesSoon();
    },
    [latest, namesSoon],
  );
  useEffect(() => {
    const s = soon.current;
    return () => {
      cancelAnimationFrame(s.frame);
      clearTimeout(s.names);
      s.frame = s.names = 0;
    };
  }, []);

  // Size of the drawing area, known before the map is first painted.
  useLayoutEffect(() => {
    const area = svg.current.parentElement;
    const read = () => setSize((was) => (was.w === area.clientWidth && was.h === area.clientHeight ? was : { w: area.clientWidth, h: area.clientHeight }));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(area);
    return () => ro.disconnect();
  }, []);

  const fit = (id) => {
    const pts = sim.pts;
    if (!pts.length || !size.w) return;
    if (id && sim.index.has(id)) {
      const p = at(id);
      const k = Math.max(view.current.k, 1.2);
      show({ k, x: size.w / 2 - p.x * k, y: size.h / 2.4 - p.y * k });
      return;
    }
    // Names keep their on-screen size at any zoom, so they're measured in screen pixels, centred under the dot.
    const half = pts.map((p) => halfWidth(names.get(p.id), fontSize * wider) + 4);
    // Phones stack the zoom buttons at the bottom right, so keep the bottom clear there instead.
    const [left, right, top, bottom] = phone ? [12, 12, 24, 216] : [16, 96, 24, 40];
    const areaW = size.w - left - right;
    const areaH = size.h - top - bottom - 28; // room for the names under the lowest dots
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
    // On phones keep names readable; the person can pan to see the rest.
    // Dots and names keep their on-screen size at any zoom, so zooming out further only
    // tightens the spacing; overlapping names are hidden rather than drawn on top of each other.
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
    show({ k, x: left + areaW / 2 - (e.a + e.b) / 2, y: mid - (e.c + e.d) / 2 });
  };

  // Run the layout a frame at a time so the page stays responsive. The map is in view from its first frame on.
  const chosen = useLatest(selected);
  useLayoutEffect(() => {
    if (!size.w) return;
    let raf;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = () => {
      let more = sim.step();
      // With reduced motion, settle out of sight in bigger batches.
      if (reduce) for (let i = 0; i < 20 && more; i++) more = sim.step();
      map.current.style.visibility = reduce && more ? 'hidden' : '';
      if (!touched.current) fit(more ? null : chosen.current);
      latest.current.draw(true);
      namesSoon();
      if (more) raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim, size]);
  // A note that was selected shows its neighbours' names at once.
  useLayoutEffect(() => latest.current.place(), [latest, nodes, edges, sim, selected, near, names, size, fontSize, wider]);

  // Pan, pinch and tap.
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const zoomAt = (cx, cy, factor, base = view.current) => {
    const k = Math.min(4, Math.max(0.15, base.k * factor));
    const f = k / base.k;
    return { k, x: cx - (cx - base.x) * f, y: cy - (cy - base.y) * f };
  };
  const local = (e) => {
    const r = svg.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onPointerDown = (e) => {
    if (e.button > 0) return; // (the browser's menu comes up, and may keep to itself that the button did)
    svg.current.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    const [a, b] = [...pointers.current.values()];
    if (pointers.current.size === 1) {
      gesture.current = { start: a, view: view.current, moved: false, node: e.target.closest('[data-id]')?.dataset.id || null };
    } else if (b) {
      gesture.current = { pinch: true, dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, view: view.current, moved: true };
    }
  };
  const onPointerMove = (e) => {
    if (!e.buttons) pointers.current.delete(e.pointerId); // (let go where nobody told us: under the browser's menu)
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
      show({ ...z, x: z.x + mid.x - g.mid.x, y: z.y + mid.y - g.mid.y });
    } else if (!g.pinch) {
      const dx = a.x - g.start.x;
      const dy = a.y - g.start.y;
      if (!g.moved && Math.hypot(dx, dy) < 6) return;
      g.moved = true;
      touched.current = true;
      show({ ...g.view, x: g.view.x + dx, y: g.view.y + dy });
    }
  };
  const onPointerUp = (e) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (pointers.current.size === 0) {
      if (g && !g.moved) onSelect(g.node);
      else namesSoon(); // (beside a dot there may be no room now, at the edge)
      gesture.current = null;
    } else if (pointers.current.size === 1) {
      // Lifting one finger of a pinch continues as a pan.
      const [a] = [...pointers.current.values()];
      gesture.current = { start: a, view: view.current, moved: true };
    }
  };
  const onKeyDown = (e) => {
    const id = e.target.dataset.id;
    if (!id || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    if (id === selected) onOpen(id);
    else onSelect(id);
  };
  const wheel = useLatest((e) => {
    e.preventDefault();
    touched.current = true;
    const p = local(e);
    show(zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015)));
  });
  useEffect(() => {
    const el = svg.current;
    const on = (e) => wheel.current(e);
    el.addEventListener('wheel', on, { passive: false }); // (React's own can't stop the page from zooming)
    return () => el.removeEventListener('wheel', on);
  }, [wheel]);

  useImperativeHandle(ref, () => ({
    fit(id) {
      touched.current = false;
      fit(id);
    },
    follow() {
      touched.current = false;
    },
    // Once the person zooms, the graph stops fitting itself; "Fit to screen" resumes it.
    zoomBy(factor) {
      touched.current = true;
      show(zoomAt(size.w / 2, size.h / 2, factor));
    },
  }));

  const stateOf = (id) => (!selected ? null : id === selected ? 'selected' : near?.has(id) ? 'near' : 'dim');
  return (
    <Box
      component="svg"
      ref={svg}
      role="group"
      aria-label={t('Graph of {notes} notes and {links} links', { notes: num(nodes.length), links: num(edges.length) })}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      sx={{
        width: '100%',
        height: '100%',
        touchAction: 'none',
        display: 'block',
        cursor: 'grab',
        userSelect: 'none',
        '& [data-id]': { outline: 'none' },
        // Reached with the keyboard: a ring around the dot.
        '& [data-id]:focus-visible .target': { stroke: 'var(--focus)', strokeWidth: 3 },
      }}
    >
      <g ref={map}>
        {/* All the lines in two paths, which is less to write than one each; those of the selected note on top. */}
        <path fill="none" stroke={palette.text.primary} strokeOpacity={selected ? 0.08 : 0.22} strokeWidth={1.25} />
        <path fill="none" stroke={palette.primary.main} strokeOpacity={0.9} strokeWidth={2} />
        <g>
          {nodes.map((n) => (
            <Dot key={n.id} id={n.id} title={n.title} degree={n.degree} fill={fillFor(n)} name={sides.has(n.id) ? names.get(n.id) : null} fontSize={fontSize} state={stateOf(n.id)} />
          ))}
        </g>
      </g>
    </Box>
  );
}
