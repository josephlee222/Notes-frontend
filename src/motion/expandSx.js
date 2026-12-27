import { EASE, TIMING, transition } from './tokens';

/**
 * Styles for a Drawer paper using <Expand>: closed, only the first `keep` (a CSS length) shows (the rail's
 * column for the menu, nothing for a panel beside the rail); open, all of it. Children with the
 * class `expand-text` fade and slide in after the panel starts opening, and leave first.
 * `open` adds styles for the open state (a raised surface colour, a shadow).
 */
export function expandSx({ keep = '0px', open = {} } = {}) {
  const { enter, exit } = TIMING.expand;
  return {
    '&[data-expand]': {
      clipPath: `inset(0 calc(100% - ${keep}) 0 0 round 0)`,
      transition: transition(['clip-path', 'background-color'], exit, EASE.emphasizedAccelerate),
    },
    '&[data-expand=entering], &[data-expand=entered]': {
      clipPath: 'inset(0 0 0 0 round 0 16px 16px 0)',
      transition: `${transition('clip-path', enter, EASE.emphasizedDecelerate)}, ${transition('background-color', 150, EASE.linear)}`,
      ...open,
    },
    '& .expand-text': { opacity: 0, transform: 'translateX(-8px)', transition: `${transition('opacity', 100, EASE.linear)}, ${transition('transform', exit, EASE.emphasizedAccelerate)}` },
    '&[data-expand=entering] .expand-text, &[data-expand=entered] .expand-text': {
      opacity: 1,
      transform: 'none',
      transition: `${transition('opacity', 200, EASE.linear, 100)}, ${transition('transform', enter, EASE.emphasizedDecelerate)}`,
    },
    '@media (prefers-reduced-motion: reduce)': { '&, & .expand-text': { transition: 'none !important' } },
  };
}
