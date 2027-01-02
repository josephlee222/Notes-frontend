// What the windows and lists about a module's package have in common: its icon, a line on how things stand, and what it may do, in words.
import { useState } from 'react';
import { Alert, Box, Chip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { localized, sentences, t } from '../i18n';
import { DUR, EASE } from '../motion';
import { renamed } from './installQuestions';
import { permissionIcon } from './custom/permissionIcons';
import { permissionLong, permissionShort, slotText } from './custom/words';

/** One line on how it stands. tone: 'success', 'error' or nothing. */
export function Line({ tone, Icon, id, children }) {
  return (
    <Box
      id={id}
      sx={[
        { display: 'flex', gap: 1.25, mt: 3, px: 1.75, py: 1.25, borderRadius: '12px', fontSize: '0.8125rem', lineHeight: '1.25rem', fontWeight: 500, overflowWrap: 'anywhere', bgcolor: 'action.hover' },
        !!tone && (({ palette }) => ({ bgcolor: alpha(palette[tone].main, palette.mode === 'dark' ? 0.18 : 0.12), color: palette[tone][palette.mode === 'dark' ? 'light' : 'dark'] })),
      ]}
    >
      <Icon fontSize="small" />
      {children}
    </Box>
  );
}

/** Each permission with its picture, and in full. before(name): a few words that stand before those, or nothing. */
export function Permissions({ names, before, sx }) {
  return (
    <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1.5, ...sx }}>
      {names.map((p) => {
        const Icon = permissionIcon(p);
        const word = before?.(p);
        return (
          <Box component="li" key={p} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
            <Icon sx={{ mt: 0.5, color: 'text.secondary' }} />
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography sx={{ fontSize: '0.9375rem', fontWeight: 500 }}>{permissionShort(p)}</Typography>
              <Typography variant="body2" color="textSecondary">
                {word && (
                  <Box component="span" sx={{ color: 'primary.main', fontWeight: 600 }}>
                    {word}
                    {' · '}
                  </Box>
                )}
                {permissionLong(p)}
              </Typography>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

/** Words side by side, each in a frame of its own. */
export const Chips = ({ words, sx }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, ...sx }}>
    {words.map((word, i) => (
      <Chip key={i} size="small" variant="outlined" label={word} />
    ))}
  </Box>
);

/** Which module a package takes the place of, when people know that one by another name: a package can call itself what it likes. */
export const Renames = ({ info, sx }) =>
  renamed(info) && (
    <Alert severity="warning" sx={{ borderRadius: '12px', overflowWrap: 'anywhere', ...sx }}>
      {sentences(t('Replaces {name} {version} for everyone.', { name: localized(info.installed, 'name'), version: info.installed.version }), t('ID: {id}', { id: info.id }))}
    </Alert>
  );

/** What the module may do and where it shows, and between the two what belongs to the first. What its installed version doesn't ask for is marked,
 *  and so is another name. */
export function About({ info, children }) {
  const { installed: was, optional = [] } = info;
  const heading = { mt: 2.5, mb: 1, fontWeight: 600, color: 'text.secondary' };
  return (
    <>
      <Renames info={info} sx={{ mt: 2 }} />
      <Typography variant="body2" component="h3" sx={heading}>
        {info.permissions.length ? t('Permissions') : t('No permissions needed')}
      </Typography>
      {info.permissions.length > 0 && <Permissions names={info.permissions} before={(p) => was && !was.permissions.includes(p) && t('New since {version}', { version: was.version })} />}
      {optional.length > 0 && (
        <>
          <Typography variant="body2" component="h3" sx={heading}>
            {t('Optional permissions')}
          </Typography>
          <Chips words={optional.map(permissionShort)} />
        </>
      )}
      {children}
      <Typography variant="body2" component="h3" sx={heading}>
        {t('Placement')}
      </Typography>
      {/* (A page that is called what the module is needs no name here.) */}
      <Chips words={info.slots.map((s) => slotText(s.type === 'page' && s.title === info.name ? { ...s, title: '' } : s))} />
    </>
  );
}

/** What somebody wrote, as they wrote it. */
export const Quote = ({ children, sx }) => (
  <Typography component="blockquote" variant="body2" sx={{ m: 0, px: 1.75, py: 1.25, width: 'fit-content', maxWidth: '100%', borderRadius: '4px 12px 12px 12px', bgcolor: 'action.hover', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', ...sx }}>
    {children}
  </Typography>
);

/** The module's icon: an .svg has one colour, which is the app's here as in the menu (see iconFor() in custom/info.js); a .png is as it is. */
export function Tile({ icon, wrong, done, size = 56 }) {
  const [broken, setBroken] = useState(false);
  const mask = icon?.startsWith('data:image/svg') && `url("${icon}") center / contain no-repeat`;
  return (
    <Box sx={{ position: 'relative', flex: 'none', width: size, height: size }}>
      {icon && !mask && !broken ? (
        <Box component="img" src={icon} alt="" onError={() => setBroken(true)} sx={{ display: 'block', width: size, height: size, borderRadius: '22%', objectFit: 'contain' }} />
      ) : (
        <Box sx={{ width: size, height: size, borderRadius: `${Math.round(size * 0.28)}px`, display: 'grid', placeItems: 'center', ...(wrong ? { bgcolor: 'action.hover', color: 'text.secondary' } : { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }) }}>
          {mask ? <Box aria-hidden sx={{ width: '57%', height: '57%', bgcolor: 'currentColor' }} style={{ mask, WebkitMask: mask }} /> : <ExtensionOutlined sx={{ fontSize: size * 0.57 }} />}
        </Box>
      )}
      {done && <Tick />}
    </Box>
  );
}

/** A tick on the icon's corner: it pops up, and is then drawn. */
function Tick() {
  return (
    <Box
      component="svg"
      viewBox="0 0 24 24"
      aria-hidden
      sx={{
        position: 'absolute',
        right: -8,
        bottom: -8,
        width: 28,
        height: 28,
        p: '4px',
        borderRadius: '50%',
        bgcolor: 'success.main',
        color: 'success.contrastText',
        '@keyframes tickIn': { from: { transform: 'scale(0)' } },
        '@keyframes tickDrawn': { from: { strokeDashoffset: 1 } },
        animation: `tickIn ${DUR.medium2}ms ${EASE.emphasizedDecelerate} ${DUR.short3}ms backwards`,
        '& path': { strokeDasharray: 1, animation: `tickDrawn ${DUR.medium1}ms ${EASE.standard} ${DUR.medium3}ms backwards` },
        '@media (prefers-reduced-motion: reduce)': { '&, & path': { animation: 'none' } },
      }}
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </Box>
  );
}
