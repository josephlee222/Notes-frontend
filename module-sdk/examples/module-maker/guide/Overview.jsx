// Where the guide begins, and what is in a chapter.
import { Box, ButtonBase, Typography } from '@mui/material';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { Icon, t } from 'notes-kit/react';
import { Tag } from '../ui/controls.jsx';
import { CHAPTERS, ENTRIES } from './data/index.js';
import { briefOf, isCode, nameOf, unlinked } from './entry.js';
import { Card } from './Entry.jsx';
import { groupsOf } from './Index.jsx';
import { ICONS, MONO } from './look.js';
import { tg } from './words.js';

const [FIRST, ...REST] = CHAPTERS;
const Title = ({ ref, children, sx }) => <Typography ref={ref} tabIndex={-1} component="h2" sx={[{ outline: 'none', fontWeight: 600, fontSize: { xs: '1.375rem', sm: '1.625rem' }, lineHeight: 1.3 }, sx].flat()}>{children}</Typography>;
const Small = ({ children, sx }) => <Typography component="h3" variant="subtitle2" color="textSecondary" sx={[{ fontWeight: 600, mt: 3.5, mb: 1.25 }, sx].flat()}>{children}</Typography>;

const LIST = { bgcolor: 'background.paper', borderRadius: '16px', overflow: 'hidden', border: 1, borderColor: 'divider' };
/** Cards beside each other, or the lines of one card where it is narrow. */
function Tiles({ items, onGo, narrow }) {
  const inner = ({ id, mark, title, about }) => (
    <>
      {mark}
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Box sx={{ fontWeight: 600, fontSize: '0.9375rem', lineHeight: 1.4 }}>{title}</Box>
        {about && <Typography variant="body2" color="textSecondary" sx={narrow ? { fontSize: '0.8125rem' } : null}>{about}</Typography>}
      </Box>
      {narrow && <ChevronRightRounded key={id} sx={{ fontSize: 20, color: 'text.secondary' }} />}
    </>
  );
  if (!narrow) return <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }}>{items.map((item) => <Card key={item.id} onClick={() => onGo(item.id)}>{inner(item)}</Card>)}</Box>;
  return (
    <Box sx={LIST}>
      {items.map((item, i) => (
        <ButtonBase key={item.id} onClick={() => onGo(item.id)} sx={{ width: '100%', justifyContent: 'flex-start', textAlign: 'start', gap: 1.75, px: 2, py: 1, minHeight: 52, ...(i && { borderTop: 1, borderColor: 'divider' }), '&:hover': { bgcolor: 'action.hover' }, '&.Mui-focusVisible': { bgcolor: 'action.focus' } }}>
          {inner(item)}
        </ButtonBase>
      ))}
    </Box>
  );
}

/** The first page: what to read first, and all chapters. */
export function Start({ onGo, compact, title }) {
  const size = compact ? 26 : 32;
  const first = ENTRIES.filter(({ chapter }) => chapter === FIRST.id).map((entry, i) => ({
    id: entry.id,
    title: tg(entry.title),
    mark: <Box aria-hidden sx={{ flex: 'none', width: size, height: size, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', fontSize: compact ? '0.8125rem' : '0.875rem', fontWeight: 600 }}>{i + 1}</Box>,
  }));
  const rest = REST.map(({ id, title: name, about, icon }) => ({ id, title: tg(name), about: tg(about), mark: <Icon of={ICONS[icon]} sx={{ fontSize: 24, width: size, color: 'text.secondary', flex: 'none' }} /> }));
  return (
    <Box sx={{ px: compact ? 2 : { xs: 2, sm: 4 }, pt: compact ? 0 : 3, pb: 5, maxWidth: 1040 }}>
      {!compact && (
        <>
          <Title ref={title}>{t('Everything a module can do')}</Title>
          <Typography variant="body1" color="textSecondary" sx={{ mt: 0.75 }}>{t('Begin with the first chapter, or look for what you need: by its name, or in your own words.')}</Typography>
        </>
      )}
      <Small sx={compact ? { mt: 1.5 } : null}>{tg(FIRST.title)}</Small>
      <Tiles items={first} onGo={onGo} narrow={compact} />
      <Small>{t('To look things up')}</Small>
      <Tiles items={rest} onGo={onGo} narrow={compact} />
    </Box>
  );
}

/** A chapter: everything in it, with what it does. */
export function Chapter({ chapter, onGo, compact, title, up }) {
  return (
    <Box sx={{ px: compact ? 2 : { xs: 2, sm: 4 }, pb: 5, maxWidth: 800 }}>
      {up}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box aria-hidden sx={{ flex: 'none', width: 40, height: 40, borderRadius: '12px', display: 'grid', placeItems: 'center', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}><Icon of={ICONS[chapter.icon]} sx={{ fontSize: 22 }} /></Box>
        <Title ref={title} sx={compact ? { fontSize: '1.25rem' } : null}>{tg(chapter.title)}</Title>
      </Box>
      <Typography variant="body1" color="textSecondary" sx={{ mt: 1.25, mb: 2.5 }}>{tg(chapter.about)}</Typography>
      {groupsOf(chapter.id).map(({ group, entries }, i) => (
        <Box key={group || i} sx={{ mb: 2.5 }}>
          {group && <Typography component="h3" variant="subtitle2" color="textSecondary" sx={{ fontWeight: 600, mb: 1 }}>{entries[0].auto ? t(group) : tg(group)}</Typography>}
          <Box sx={LIST}>
            {entries.map((entry, at) => (
              <ButtonBase key={entry.id} onClick={() => onGo(entry.id)} sx={{ width: '100%', justifyContent: 'flex-start', textAlign: 'start', gap: 1.5, px: 2, py: 1.25, minHeight: 60, ...(at && { borderTop: 1, borderColor: 'divider' }), '&:hover': { bgcolor: 'action.hover' }, '&.Mui-focusVisible': { bgcolor: 'action.focus' } }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ fontSize: '0.9375rem', overflowWrap: 'anywhere', lineHeight: 1.4, ...(isCode(entry) ? MONO : { fontWeight: 500 }) }}>{isCode(entry) ? nameOf(entry) : tg(entry.title)}</Box>
                  <Typography variant="body2" color="textSecondary" sx={{ fontSize: '0.8125rem' }}>{briefOf(unlinked(tg(entry.text))).replaceAll('`', '')}</Typography>
                </Box>
                {entry.permission && <Tag mono sx={{ bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>{entry.permission}</Tag>}
                <ChevronRightRounded sx={{ fontSize: 20, color: 'text.secondary' }} />
              </ButtonBase>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
