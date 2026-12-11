// A masonry grid that reads in rows (newest notes across the top, like a pinboard) and can grow a
// batch at a time. Each item goes to the column that is shortest so far, judged by an estimate of its
// height that comes from the data, not from measuring the page. Placement only depends on the items
// before it, so appending a batch never moves cards that are already on screen.
import { Box } from '@mui/material';
import { useMemo } from 'react';
import { placeInColumns } from './masonryLayout';

/**
 * items: what to lay out, in reading order. estimate(item): its likely height in px.
 * renderItem(item, index): the element for one item (keyed). start: index of items[0] in a longer
 * list that is split over several grids (pinned, others), for useProgressiveCount.
 */
export default function Masonry({ items, columns, estimate, renderItem, start = 0, gap = 1.5, sx, ...rest }) {
  const cols = useMemo(() => placeInColumns(items, columns, estimate), [items, columns, estimate]);
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap, ...sx }} {...rest}>
      {cols.map((col, i) => (
        <Box key={i} sx={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          {col.map(({ item, index }) => (
            <div key={item.id ?? index} data-masonry-index={start + index}>
              {renderItem(item, start + index)}
            </div>
          ))}
        </Box>
      ))}
    </Box>
  );
}

