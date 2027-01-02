import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Box, Button, Collapse, Typography, useTheme } from '@mui/material';
import { getAppearance, setAppearance, SPACINGS, useAppearance } from '../../appearance';
import { FONTS } from '../../fonts/list';
import { msg, t } from '../../i18n';
import { canAnimate, DUR, EASE, layoutTransition, transition } from '../../motion';
import { ACCENTS, accentHex } from '../../palette';
import { getPref, setPref } from '../../prefs';
import { useLatest } from '../../useLatest';
import FullScreenDialog from '../FullScreenDialog';
import Segmented from '../Segmented';
import { useShell } from '../shell';
import { SwitchRow } from '../SwitchRow';
import Toast from '../Toast';
import { usePhone } from '../usePhone';
import AccentColors from './AccentColors';
import { forgetFonts } from './awaited';
import CustomColor from './CustomColor';
import FontRow from './FontRow';
import Heading from './Heading';
import LookPreview from './LookPreview';
import { setAccent, useShownAccent, useShownColors } from './shownAccent';
import { steady } from './steady';
import { accentId, isReset, keptOf, resetOf } from './summary';
import TextSize from './TextSize';

const THEMES = [
  { id: 'system', label: msg('System', 'theme') },
  { id: 'light', label: msg('Light', 'theme') },
  { id: 'dark', label: msg('Dark', 'theme') },
];
const SPACING_NAMES = { compact: msg('Compact'), default: msg('Default'), relaxed: msg('Relaxed') };
const LINE_SPACINGS = Object.keys(SPACINGS).map((id) => ({ id, label: SPACING_NAMES[id] }));
const APP_FONTS = Object.keys(FONTS);
const NOTE_FONTS = ['app', ...APP_FONTS];

const ROW = { borderRadius: 0, minHeight: 64, py: 1, px: 'var(--side)', gap: 2 };
// 40 px high, as they are in Material, but 48 px to touch. (Where a small phone has no room for large text in a wide font, it is less
// large.)
const CHOICE = { px: 'var(--side)', containerType: 'inline-size', '& .MuiToggleButton-root': { minHeight: 40, px: 0.5, fontSize: 'min(0.8125rem, 5.5cqi)', '&::after': { content: '""', position: 'absolute', inset: '-4px 0' } } };

/** What changes most of the screen from light to dark fades over. Everything else is there at once. */
const fadeTo = (patch) => layoutTransition('theme', () => setAppearance(patch));

const Theme = memo(function Theme() {
  const { theme, black } = useAppearance();
  const dark = useTheme().palette.mode === 'dark';
  return (
    <>
      <Heading>{t('Theme')}</Heading>
      <Box sx={CHOICE}>
        <Segmented label={t('Theme')} options={THEMES} value={theme} onChange={(id) => fadeTo({ theme: id })} />
      </Box>
      <SwitchRow title={t('Black background')} hint={t('Dark theme only')} checked={black} onChange={(on) => (dark ? fadeTo : setAppearance)({ black: on })} sx={{ ...ROW, mt: 1 }} />
    </>
  );
});

const Accent = memo(function Accent() {
  const { accent: kept, tinted } = useAppearance();
  const accent = useShownAccent();
  const id = accentId(accent);
  const colors = useShownColors();

  // A colour of one's own is there again after others were tried. (Not one that is still the copy of a preset.)
  useEffect(() => {
    if (accentId(kept) !== 'custom' || Object.values(ACCENTS).includes(kept)) return;
    try {
      setPref('ownAccent', kept);
    } catch {
      // storage is full
    }
  }, [kept]);

  const custom = useRef(null);
  const tapped = useRef(false); // it opens by a tap, not by Undo or from another device: those leave the page where it is
  const pick = useCallback((to) => {
    const now = getAppearance().accent;
    if (to === accentId(now)) return;
    tapped.current = to === 'custom';
    setAccent(to === 'custom' ? getPref('ownAccent') || accentHex(now) : to, true);
  }, []);
  const opened = () => {
    if (tapped.current) custom.current?.scrollIntoView({ block: 'nearest', behavior: canAnimate() ? 'smooth' : 'auto' });
    tapped.current = false;
  };
  return (
    <>
      <Heading>{t('Accent colour')}</Heading>
      <AccentColors label={t('Accent colour')} value={id} colors={colors} onPick={pick} />
      <Collapse in={id === 'custom'} unmountOnExit onEntered={opened}>
        <div ref={custom}>
          <CustomColor hex={accentHex(accent)} onChange={setAccent} />
        </div>
      </Collapse>
      <SwitchRow title={t('Tinted background')} checked={tinted} onChange={(on) => setAppearance({ tinted: on })} sx={{ ...ROW, minHeight: 56, mt: 0.5 }} />
    </>
  );
});

const Text = memo(function Text({ say }) {
  const { spacing } = useAppearance();
  const spacings = useRef(null);
  return (
    <>
      <Heading>{t('Text', { ctx: 'heading' })}</Heading>
      <FontRow title={t('App font')} of="font" ids={APP_FONTS} say={say} />
      <FontRow title={t('Note font')} of="noteFont" ids={NOTE_FONTS} say={say} />
      <TextSize />
      <Typography sx={{ px: 'var(--side)', pt: 0.5, pb: 1 }}>{t('Line spacing')}</Typography>
      <Box ref={spacings} sx={{ ...CHOICE, pb: 2 }}>
        <Segmented label={t('Line spacing')} options={LINE_SPACINGS} value={Object.hasOwn(SPACINGS, spacing) ? spacing : 'default'} onChange={(id) => steady(spacings.current, () => setAppearance({ spacing: id }))} />
      </Box>
    </>
  );
});

const Sync = memo(function Sync() {
  const { sync } = useAppearance();
  return (
    <>
      <Heading>{t('Sync')}</Heading>
      <SwitchRow title={t('Sync across devices')} hint={t('Theme and text size stay on this device')} checked={sync} onChange={(on) => setAppearance({ sync: on })} sx={ROW} />
    </>
  );
});

/** Settings > Appearance. Every choice counts at once, and the picture at the top shows it. */
export default function Appearance({ open, onClose }) {
  const look = useAppearance();
  const phone = usePhone();
  const { toast } = useShell();

  // A message stands in this window, where the keyboard gets to its button, and goes on on the page behind it.
  const [message, setMessage] = useState(null);
  const showing = useLatest(open);
  const [say] = useState(() => (text, action) => (showing.current ? setMessage({ text, action, key: Date.now() }) : toast(text, action)));
  const close = () => {
    if (message) toast(message.text, message.action, true);
    setMessage(null);
    onClose();
  };

  const asItWas = isReset(look);
  const reset = () => {
    if (asItWas) return;
    const before = keptOf(getAppearance());
    const become = (all) => {
      forgetFonts();
      fadeTo(all);
    };
    become(resetOf());
    say(t('Appearance reset'), { label: t('Undo'), onClick: () => become(before) });
  };

  return (
    <FullScreenDialog
      open={open}
      onClose={close}
      back={close}
      title={t('Appearance')}
      maxWidth="xs"
      closeText={t('Close')}
      tools={
        // (While the keyboard is on it, it stays. Without it the title would be less high.)
        <Button onClick={reset} sx={{ minHeight: { xs: 48, sm: 40 }, px: 1.5, visibility: asItWas ? 'hidden' : 'visible', '&:focus-visible': { visibility: 'visible' } }}>
          {t('Reset')}
        </Button>
      }
      contentSx={{ '--side': { xs: '16px', sm: '24px' }, px: 0, pt: 0, scrollPadding: '13rem 0 16px' }}
    >
      {/* It stays in view, where the screen has the height for it. (Under the bar of a phone it is a part of that.) */}
      <Box
        sx={{
          px: 'var(--side)',
          pt: phone ? 0.5 : 0,
          pb: 1,
          bgcolor: phone ? 'background.default' : 'surface.sheet',
          transition: transition('background-color', DUR.short4, EASE.linear),
          '.scrolled ~ * &': { bgcolor: 'surface.scrolled' },
          [`@media (min-height: ${6 * look.textSize}px)`]: { position: 'sticky', top: 0, zIndex: 2 },
        }}
      >
        <LookPreview inDialog={!phone} />
      </Box>
      <Theme />
      <Accent />
      <Text say={say} />
      <Sync />
      <Toast msg={message} onClose={() => setMessage(null)} />
    </FullScreenDialog>
  );
}
