// What lies over the canvas: a line around the part that is selected or pointed at, with its name, and where something goes that is dragged.
import { Box } from '@mui/material';
import { labelOf } from './measure.js';
import { useDragging } from './Planner.jsx';

const BLUE = '#1a73e8'; // (the one of the mockups; it is readable on light and on dark)
const TAG = 24;
const style = ({ x, y, w, h }, by = 0, radius = 8) => ({ transform: `translate(${Math.round((x - by) * 2) / 2}px, ${Math.round((y - by) * 2) / 2}px)`, width: w + by * 2, height: h + by * 2, borderRadius: radius });
const line = { position: 'absolute', left: 0, top: 0, pointerEvents: 'none', boxSizing: 'border-box' };

/** boxes: see measure.js. node(name): the element of a part. room: the height that there is for it. label: what the selected one is called. */
export function Overlay({ boxes, selected, hovered, node, height, label }) {
  const dragging = useDragging();
  const drop = dragging?.target?.id === 'canvas' ? dragging.drop : null;
  const box = selected && boxes.all.get(selected);
  const over = hovered && hovered !== selected && !dragging && (boxes.all.get(hovered)?.rect || labelOf(boxes, hovered));
  const around = drop?.inside != null && boxes.all.get(drop.inside);
  const below = box && box.rect.y + box.rect.h + 6 + TAG < height;
  return (
    <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1 }}>
      {over && <Box sx={{ ...line, border: `1px solid ${BLUE}`, opacity: 0.7 }} style={style(over, 3, radiusOf(node(hovered), 3))} />}
      {box && !dragging && (
        <>
          <Box data-testid="selected" sx={{ ...line, border: `2px solid ${BLUE}` }} style={style(box.rect, 4, radiusOf(node(selected), 4))} />
          <Box
            component="span"
            sx={{ ...line, display: 'flex', alignItems: 'center', height: TAG, maxWidth: 200, px: 1, borderRadius: '7px', bgcolor: BLUE, color: '#fff', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}
            style={{ transform: `translate(${box.rect.x - 3}px, ${below ? box.rect.y + box.rect.h + 7 : Math.max(box.rect.y - TAG - 7, 2)}px)` }}
          >
            {label}
          </Box>
        </>
      )}
      {around && <Box sx={{ ...line, border: `1.5px dashed ${BLUE}`, opacity: 0.8 }} style={style(around.rect, 2, radiusOf(node(drop.inside), 2))} />}
      {drop?.into && <Box sx={{ ...line, border: `2px solid ${BLUE}`, bgcolor: 'rgba(26, 115, 232, 0.14)' }} style={style(drop.into, 0, drop.inside == null ? 16 : radiusOf(node(drop.inside), 0))} />}
      {drop?.line && !drop.same && <Mark {...drop.line} />}
    </Box>
  );
}
const THICK = 4;
/** The line where it goes, with a ring at its beginning. */
function Mark({ x, y, w, h }) {
  const across = w > 0;
  return (
    <Box
      data-testid="drop-line"
      sx={{ ...line, bgcolor: BLUE, borderRadius: 1, '&::before': { content: '""', position: 'absolute', width: 10, height: 10, borderRadius: '50%', border: `2.5px solid ${BLUE}`, bgcolor: 'background.paper', boxSizing: 'border-box', ...(across ? { left: -5, top: -3 } : { top: -5, left: -3 }) } }}
      style={{ transform: `translate(${across ? x : x - THICK / 2}px, ${across ? y - THICK / 2 : y}px)`, width: across ? w : THICK, height: across ? THICK : h }}
    />
  );
}
/** As round as the part itself is, seen from so many px outside of it. */
function radiusOf(node, by) {
  const own = node ? parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0 : 0;
  return Math.min(own ? own + by : 8, 999);
}
