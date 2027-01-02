import { ListSubheader } from '@mui/material';

/** A group of the page. (h3: the page's own title is the h2.) */
export default function Heading({ id, children }) {
  return (
    <ListSubheader id={id} component="h3" disableSticky sx={{ m: 0, mt: 1, px: 'var(--side)', lineHeight: '40px', bgcolor: 'transparent', color: 'primary.main', fontWeight: 600 }}>
      {children}
    </ListSubheader>
  );
}
