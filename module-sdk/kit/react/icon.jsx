import { isValidElement } from 'react';
import SvgIcon from '@mui/material/SvgIcon';

/** An icon from whatever one is given as: one of MUI's (import Add from '@mui/icons-material/Add'), an outline (the `d` of a path in 24 by
 *  24), or an element, which stays as it is. */
export function Icon({ of: what, ...props }) {
  if (!what || isValidElement(what)) return what || null;
  if (typeof what === 'string')
    return (
      <SvgIcon {...props}>
        <path d={what} />
      </SvgIcon>
    );
  const Own = what;
  return <Own {...props} />;
}
