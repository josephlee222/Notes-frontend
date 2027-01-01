// The canvas: the screen as people will see it, where parts are selected, moved and put.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { reduced, t } from 'notes-kit/react';
import { PLACES } from '../model/catalogue.js';
import { findPart, placeOfScreen } from '../model/project.js';
import { dropAt } from './drop.js';
import { EmptyWords, Frame } from './Frame.jsx';
import { onCanvasKey } from './keys.js';
import { varsOf } from './looks.js';
import { elementsIn, partsAt, viewOf } from './measure.js';
import { Overlay } from './Overlay.jsx';
import { kindName, useDragging, usePlanner } from './Planner.jsx';
import { useScreen } from './useScreen.js';

const COMPUTER = { page: 960, block: 720 }; // how wide the computer's look is
const ROOM = 24; // around the frame
const WAIT = 500; // ms over the label of a tab before it opens for what is dragged

/** wide: as on a computer; dark: in dark colours; bare: the phone is the frame; below: px at the bottom that something lies over; onScreen: the bar or the head of the screen was pressed. */
export function Canvas(props) {
  const { project, screen } = usePlanner();
  return <OneCanvas key={placeOfScreen(project, screen)} {...props} />; // (what is around the screen is another thing in each place, so all of it begins anew)
}
function OneCanvas({ wide, dark, bare, below = 0, onScreen, sx }) {
  const planner = usePlanner();
  const { project, screen, parts, selected, select, drag, grab, panes, openPane } = planner;
  const place = placeOfScreen(project, screen);
  const first = project.places[place].screens[0] === screen;
  const scroller = useRef(null);
  const [room, setRoom] = useState(null); // of the canvas: { w, h }
  const [hovered, setHovered] = useState(null);
  const dragging = useDragging();

  useLayoutEffect(() => {
    const node = scroller.current;
    const read = () => setRoom({ w: node.clientWidth, h: node.clientHeight });
    read();
    const seen = new ResizeObserver(read);
    seen.observe(node);
    return () => seen.disconnect();
  }, []);
  const most = (room?.w ?? 400) - (bare ? 0 : ROOM * 2);
  const wanted = (wide && COMPUTER[place]) || PLACES.find((p) => p.id === place).width;
  const width = bare ? most : wide && COMPUTER[place] ? wanted : Math.min(wanted, most);
  const scale = bare ? 1 : Math.min(1, most / width);
  const height = Math.max(((room?.h ?? 600) - (bare ? 0 : ROOM + 16)) / scale, 200);

  const mode = dark ? 'dark' : 'light';
  const vars = useMemo(() => varsOf(mode), [mode]);
  const { host, layer, boxes, now } = useScreen(project, screen, { mode, layoutKey: `${width} ${scale}`, panes });
  const node = useCallback((name) => host.current?.shadowRoot && elementsIn(host.current.shadowRoot).get(name), [host]);
  const label = selected && boxes?.all.has(selected) ? kindName(findPart(project, selected).part) : '';

  // ---- Where something can be put ----
  useEffect(
    () =>
      drag.addTarget({
        id: 'canvas',
        box: () => scroller.current?.getBoundingClientRect(),
        scroller: () => scroller.current,
        find({ x, y }, what) {
          if (!now.current) return null;
          const { left, top } = layer.current.getBoundingClientRect();
          return dropAt(now.current.root, { x: x - left, y: y - top }, what.name, what.type ?? what.tile.type);
        },
      }),
    [drag, now, layer],
  );
  const moving = dragging?.what.name;
  useEffect(() => {
    if (!moving) return undefined;
    const it = node(moving);
    if (it) it.style.opacity = '0.35';
    return () => void (it && (it.style.opacity = ''));
  }, [moving, node, panes]);
  const over = dragging?.target?.id === 'canvas' && dragging.drop?.pane;
  useEffect(() => {
    if (!over) return undefined;
    const timer = setTimeout(openPane, WAIT, over);
    return () => clearTimeout(timer);
  }, [over, openPane]);

  // ---- Pressing ----
  const last = useRef(null); // the innermost part of the press before
  const under = (e) => {
    const { left, top } = layer.current.getBoundingClientRect();
    return boxes ? partsAt(boxes, { x: e.clientX - left, y: e.clientY - top }) : [];
  };
  const onPointerDown = (e) => {
    const path = under(e);
    const name = path.includes(selected) ? selected : path[0];
    if (name) grab(e, findPart(project, name).part);
  };
  const onClick = (e) => {
    e.stopPropagation();
    if (e.detail > 1) return; // (the second press of a double one: see onDoubleClick)
    const path = under(e);
    // Once more on the same: what it is in, and after the outermost one from the beginning.
    const at = path.indexOf(selected);
    const name = at >= 0 && last.current === path[0] ? (path[at + 1] ?? path[0]) : path[0];
    last.current = path[0];
    select(name ?? null);
  };
  const onDoubleClick = (e) => {
    const [name] = under(e);
    if (!name) return;
    select(name);
    setTimeout(() => planner.edit(true));
  };

  // What is selected from somewhere else comes into view, above what lies over the canvas, and so does one that gets taller.
  const tall = Math.round((selected && boxes?.all.get(selected)?.rect.h) || 0);
  useEffect(() => {
    const rect = selected && now.current && viewOf(now.current, selected);
    if (!rect || drag.state) return;
    const view = scroller.current;
    const top = rect.y + layer.current.getBoundingClientRect().top - view.getBoundingClientRect().top;
    const space = view.clientHeight - (bare ? below : 76);
    const by = top < 8 ? top - 24 : top + Math.min(rect.h, space - 60) > space - 36 ? top + Math.min(rect.h, space - 60) - space + 48 : 0;
    if (by) view.scrollBy({ top: by, behavior: reduced() ? 'instant' : 'smooth' });
  }, [selected, tall, below, now, layer, drag, screen, bare]);
  useLayoutEffect(() => void (scroller.current.scrollTop = 0), [screen]);

  const canvas = (
    <Frame {...{ place, first, bare, vars, height, onScreen }} wide={wide && !bare}>
      <Box sx={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', minHeight: place === 'block' ? 72 : 120 }}>
        {/* (Under a page some room is left, so that its last part isn't under the bar with the buttons.) */}
        <Box ref={host} style={vars} sx={{ mb: place === 'page' && !bare ? 8 : 0 }} />
        {!parts.length && <EmptyWords>{bare ? t('Nothing here yet. “Add a part” puts something on the screen.') : t('Nothing here yet. Press a part on the left, or drag it here.')}</EmptyWords>}
        <Box
          ref={layer}
          data-testid="layer"
          onPointerDown={onPointerDown}
          onPointerMove={(e) => e.pointerType === 'mouse' && setHovered(under(e)[0] ?? null)}
          onPointerLeave={() => setHovered(null)}
          onClick={onClick}
          onDoubleClick={onDoubleClick}
          onContextMenu={(e) => e.preventDefault()}
          sx={{ position: 'absolute', inset: 0, cursor: 'default', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'pan-y' }}
        />
      </Box>
    </Frame>
  );
  return (
    <Box
      ref={scroller}
      role="application"
      tabIndex={0}
      aria-label={t('The screen. Arrow keys select parts, Enter goes to what can be set, Alt with the arrows moves.')}
      data-canvas
      onKeyDown={(e) => onCanvasKey(e, planner)}
      onClick={() => select(null)}
      sx={[{ position: 'relative', flex: 1, minHeight: 0, overflow: 'auto', overscrollBehavior: 'contain', outlineOffset: '-3px', bgcolor: bare ? vars['--notes-background'] : undefined, scrollbarGutter: bare ? undefined : 'stable both-edges' }, sx].flat()}
    >
      <Box sx={{ position: 'relative', width: 'max-content', minWidth: '100%', pb: bare ? 0 : place === 'page' ? 2 : 11, ...(!bare && { display: 'flex', justifyContent: 'center' }) }}>
        <Scaled width={width} scale={scale}>
          {canvas}
        </Scaled>
        <Above layer={layer} boxes={boxes} scale={scale}>
          {boxes && <Overlay boxes={boxes} selected={selected} hovered={hovered} node={node} height={boxes.height} label={label} />}
        </Above>
      </Box>
      {bare && <Box sx={{ height: below }} />}
    </Box>
  );
}

/** What is drawn smaller takes less room, too. */
function Scaled({ width, scale, children }) {
  const inner = useRef(null);
  const [height, setHeight] = useState(null);
  useLayoutEffect(() => {
    if (scale === 1) return undefined;
    const read = () => setHeight(inner.current.offsetHeight * scale);
    read();
    const seen = new ResizeObserver(read);
    seen.observe(inner.current);
    return () => seen.disconnect();
  }, [scale]);
  return (
    <Box sx={{ flex: 'none' }} style={{ width: width * scale, height: scale === 1 ? undefined : (height ?? undefined) }}>
      <div ref={inner} style={{ width, ...(scale !== 1 && { transform: `scale(${scale})`, transformOrigin: '0 0' }) }}>{children}</div>
    </Box>
  );
}
/** The layer with the lines: not in the frame, which cuts off what is outside of it, and not drawn smaller. It lies where the parts are. */
function Above({ layer, boxes, children }) {
  const own = useRef(null);
  useLayoutEffect(() => {
    const [a, b] = [layer.current.getBoundingClientRect(), own.current.offsetParent.getBoundingClientRect()];
    Object.assign(own.current.style, { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`, width: `${a.width}px`, height: `${a.height}px` });
  }, [layer, boxes]);
  return <div ref={own} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', zIndex: 1 }}>{children}</div>;
}
