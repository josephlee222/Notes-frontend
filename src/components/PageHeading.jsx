import { Box } from '@mui/material';
import { usePaused } from '../hooks';
import { PAGE_TITLE, usePageTitle } from '../usePageTitle';
import { hiddenSx } from './hiddenSx';

/** For a page whose bar doesn't show its title: a heading for screen readers, and the name of the browser's tab. */
export default function PageHeading({ children: title }) {
  const away = usePaused(); // the list, kept behind an open note
  usePageTitle(away ? null : title);
  return !away && title ? (
    <Box component="h1" id={PAGE_TITLE} sx={hiddenSx}>
      {title}
    </Box>
  ) : null;
}
