// What is around a screen on the canvas: the app bar over a page, a note around a block, a panel, or the window of an action. In the colours that the module will have, which may
// not be those of the maker: so it all goes by the variables of looks.js.
import { Box, ButtonBase } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import HighlightAltOutlined from '@mui/icons-material/HighlightAltOutlined';
import MenuRounded from '@mui/icons-material/MenuRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { Icon, t } from 'notes-kit/react';
import { usePlanner } from './Planner.jsx';

const BLUE = '#1a73e8';
const ground = { bgcolor: 'var(--notes-background)', color: 'var(--notes-text)', fontFamily: 'var(--notes-font)' };
const muted = 'var(--notes-text-muted)';
const ring = { boxShadow: `0 0 0 2px ${BLUE}` };

/** The app bar: a press opens its settings, one on a button those of the button. */
function Bar({ first, wide, onScreen }) {
  const { project, screen, bar, selected, select } = usePlanner();
  const { title, search, searchHint } = project.screens[screen];
  const button = (b) => (
    <ButtonBase
      key={b.name}
      tabIndex={-1}
      aria-label={b.label || b.name}
      title={b.label}
      onClick={(e) => (e.stopPropagation(), select(b.name))}
      sx={{ width: 40, height: 40, borderRadius: '50%', flex: 'none', transition: 'box-shadow 150ms', ...(selected === b.name ? ring : { '&:hover': { boxShadow: `0 0 0 1px ${BLUE}` } }) }}
    >
      <Icon of={b.icon?.d || HighlightAltOutlined} />
    </ButtonBase>
  );
  return (
    <Box
      data-testid="bar"
      onClick={(e) => (e.stopPropagation(), select(null), onScreen?.())}
      sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minHeight: 56, pl: 2, pr: 1, flex: 'none', cursor: 'default', position: 'relative', '@media (hover: hover)': { '&:hover::after': { opacity: 1 } }, '&::after': { content: '""', position: 'absolute', inset: 4, borderRadius: '14px', border: `1px solid ${BLUE}`, opacity: 0, pointerEvents: 'none', transition: 'opacity 150ms' } }}
    >
      <Icon of={first ? MenuRounded : ArrowBackRounded} sx={{ mr: 1.5 }} />
      <Box sx={{ flex: 1, minWidth: 0, fontSize: '1.125rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title || (first && project.places.page.title) || project.name}</Box>
      {search != null && search !== '' && (wide ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, height: 40, width: 260, px: 1.5, borderRadius: '20px', bgcolor: 'var(--notes-hover)', color: muted, fontSize: '0.875rem' }}>
          <SearchRounded fontSize="small" />
          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{searchHint || t('Search')}</Box>
        </Box>
      ) : (
        <Box sx={{ width: 40, height: 40, display: 'grid', placeItems: 'center' }}><SearchRounded /></Box>
      ))}
      {bar.slice(0, 6).map(button)}
    </Box>
  );
}
/** Words that stand for other words. */
const Lines = ({ widths }) => widths.map((width, i) => <Box key={i} sx={{ height: 10, width, borderRadius: '5px', bgcolor: 'var(--notes-divider)', opacity: 0.7 }} />);

/** place: 'page', 'block', 'panel' or 'action'. bare: no edges, for a phone that is the frame itself. onScreen: the head of it was pressed. */
export function Frame({ place, first, wide, bare, vars, height, onScreen, children }) {
  const { project, screen, select } = usePlanner();
  const title = (first ? project.places[place].title : project.screens[screen].title) || project.name;
  const edges = bare ? {} : { borderRadius: '28px', overflow: 'hidden', boxShadow: '0 1px 2px rgba(0, 0, 0, 0.1), 0 6px 24px rgba(0, 0, 0, 0.1)' };
  const fill = { display: 'flex', flexDirection: 'column', minHeight: height };
  if (place === 'page')
    return (
      <Box style={vars} sx={{ ...ground, ...edges, ...fill }}>
        <Bar {...{ first, wide, onScreen }} />
        {children}
      </Box>
    );
  const head = (
    <Box onClick={(e) => (e.stopPropagation(), select(null), onScreen?.())} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 56, pl: 2.5, pr: 2, flex: 'none' }}>
      {!first && <ArrowBackRounded sx={{ ml: -0.5 }} />}
      <Box sx={{ flex: 1, minWidth: 0, fontSize: '1.0625rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</Box>
      {place === 'panel' && <CloseRounded sx={{ color: muted }} />}
    </Box>
  );
  if (place === 'panel')
    return (
      <Box style={vars} sx={{ ...ground, ...edges, ...fill }}>
        {head}
        {children}
      </Box>
    );
  if (place === 'action')
    return (
      <Box style={vars} sx={{ ...(bare ? { ...fill, p: 2, justifyContent: 'center' } : {}), fontFamily: 'var(--notes-font)' }}>
        <Box sx={{ bgcolor: 'var(--notes-paper)', color: 'var(--notes-text)', borderRadius: '28px', overflow: 'hidden', boxShadow: '0 2px 6px rgba(0, 0, 0, 0.14), 0 12px 40px rgba(0, 0, 0, 0.2)', display: 'flex', flexDirection: 'column', minHeight: 200 }}>
          {head}
          {children}
        </Box>
      </Box>
    );
  return (
    <Box style={vars} sx={{ ...ground, bgcolor: 'var(--notes-paper)', ...edges, ...fill, minHeight: bare ? height : undefined, px: 2.5, pt: 3, pb: 4, gap: 2 }}>
      <Box sx={{ fontSize: '1.25rem', fontWeight: 600 }}>{t('Sample note')}</Box>
      <Lines widths={['92%', '64%']} />
      <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 72, mx: -0.5 }}>{children}</Box>
      <Lines widths={['88%', '95%', '40%']} />
    </Box>
  );
}
/** The row under an empty screen's words. */
export const EmptyWords = ({ children }) => (
  <Box sx={{ position: 'absolute', inset: 16, display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 1.5, minHeight: 40, textAlign: 'center', color: muted, fontSize: '0.875rem', pointerEvents: 'none', maxHeight: 360 }}>
    <AddRounded sx={{ fontSize: 28, opacity: 0.7 }} />
    <span>{children}</span>
  </Box>
);
