// A masonry grid that reads in rows (newest notes across the top, like a pinboard) and can grow a
// batch at a time. Each item goes to the column that is shortest so far, judged by an estimate of its
// height that comes from the data, not from measuring the page. Placement only depends on the items
// before it, so appending a batch never moves cards that are already on screen.
import { Box } from '@mui/material';
import { useMemo } from 'react';
import { useAppearance } from '../appearance';
import { cardText } from '../textScale';
import { placeInColumns } from './masonryLayout';

const COLUMN = { flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column' };
// With skipOffscreen, cards off screen skip rendering (content-visibility), so a long list lays out only
// what is on screen: showing the kept-alive list again after a note (see App's ListLayer) and scrolling
// stay cheap at any length. An off-screen card takes its size from the estimate until it has been on
// screen once, then from its last real size ("auto"), which is why the grid's width must not change
// (the list beside a note on wide screens is narrower, so it doesn't skip) and another text size or font
// builds it anew. Skipping rendering clips each card to its box, so the box reaches 6 px past the card's
// top-left corner for the selection check that sits there and 2 px past its right side for the line around
// a selected card, and a card being swiped sideways turns it off (.masonry-free, set by NoteCard).
const SKIPPING = {
  ...COLUMN,
  '& > [data-masonry-index]': { contentVisibility: 'auto', pt: '6px', pl: '6px', pr: '2px', mt: '-6px', ml: '-6px', mr: '-2px' },
  '& > .masonry-free': { contentVisibility: 'visible' },
};

function Grid({ items, columns, estimate, renderItem, start = 0, from = 0, heightOf, gap = 1.5, skipOffscreen = false, sx, ...rest }) {
  const cols = useMemo(() => placeInColumns(items, columns, estimate), [items, columns, estimate]);
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap, ...sx }} {...rest}>
      {cols.map((col, i) => (
        <Box key={i} sx={skipOffscreen ? SKIPPING : COLUMN}>
          {col.map(({ item, index }) => {
            const drawn = start + index >= from;
            const style = !drawn ? { height: heightOf?.(item.id) ?? estimate(item) + 12 } : skipOffscreen ? { containIntrinsicSize: `auto ${Math.round(estimate(item))}px` } : undefined;
            return (
              <div key={item.id ?? index} data-masonry-index={start + index} data-glide={item.id} style={style}>
                {drawn && renderItem(item, start + index)}
              </div>
            );
          })}
        </Box>
      ))}
    </Box>
  );
}

/**
 * items: what to lay out, in reading order. estimate(item): its likely height in px.
 * renderItem(item, index): the element for one item (keyed). start: index of items[0] in a longer
 * list that is split over several grids (pinned, others), for useProgressiveCount. from, heightOf(id): what comes
 * before `from` isn't drawn yet and only keeps its place (`gaps` there).
 */
export default function Masonry(props) {
  return <Grid key={cardText(useAppearance())} {...props} />;
}
