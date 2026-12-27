import { useMediaQuery } from '@mui/material';

/** Narrower than 600 px: no navigation rail, and windows that hold more than a question are pages of their own. */
export const usePhone = () => !useMediaQuery('(min-width:600px)');
