import { useEffect, useMemo, useState } from 'react';
import { Box, Button, CssBaseline, MenuItem, Select, ThemeProvider, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import DarkMode from '@mui/icons-material/DarkModeOutlined';
import LightMode from '@mui/icons-material/LightModeOutlined';
import Computer from '@mui/icons-material/Computer';
import Smartphone from '@mui/icons-material/Smartphone';
import { DEFAULTS, TEXT_SIZES } from '../../src/appearance.js';
import { FONTS } from '../../src/fonts/list.js';
import { LANGUAGES } from '../../src/i18n/languages.js';
import { ACCENTS } from '../../src/palette.js';
import { buildTheme } from '../../src/theme.js';
import { startAfresh } from './server.js';

// What is around the preview: where the module shows, and for whom. The app itself (app.jsx) is in a frame, so that it can be as narrow as a phone.

const KEY = 'module-preview-how';
const { accent, tinted, black, textSize, font } = DEFAULTS;

/** A small list: options are [value, what stands there]. */
const Pick = ({ label, value, options, onPick }) => (
  <Select size="small" value={value} onChange={(e) => onPick(e.target.value)} inputProps={{ 'aria-label': label, title: label }}>
    {options.map(([id, name]) => (
      <MenuItem key={id} value={id}>
        {name}
      </MenuItem>
    ))}
  </Select>
);
const Dot = ({ of }) => <Box component="span" title={of} sx={{ display: 'block', width: 20, height: 20, my: 0.25, borderRadius: '50%', bgcolor: ACCENTS[of] }} />;

export default function Shell({ manifest, packed }) {
  const [how, setHow] = useState(() => ({ theme: 'light', lang: 'en', size: 'computer', accent, tinted, black, textSize, font, ...JSON.parse(localStorage.getItem(KEY) || '{}') }));
  const has = (type) => manifest.slots?.some((s) => s.type === type);
  const inNote = ['codeblock', 'panel', 'note_action'].some(has);
  const place = has('page') && (how.place !== 'note' || !inNote) ? 'page' : 'note';
  const [turn, setTurn] = useState(0);
  const set = (what) => what && setHow((h) => ({ ...h, ...what }));
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(how)), [how]);
  const theme = useMemo(() => buildTheme(how.theme), [how.theme]);
  const src = `/app/${place === 'page' ? `m/${manifest.id}` : 'note/sample-2'}?${new URLSearchParams({ theme: how.theme, lang: how.lang, accent: how.accent, tinted: how.tinted ? 1 : 0, black: how.black ? 1 : 0, size: how.textSize, font: how.font })}`;
  const pick = (name) => (e, value) => value && set({ [name]: value });
  const phone = how.size === 'phone';
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, px: 2, py: 1, borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
          <Typography noWrap sx={{ fontWeight: 600, mr: 'auto' }}>
            {manifest.name} {manifest.version}
            {packed && ' (packed)'}
          </Typography>
          {has('page') && inNote && (
            <ToggleButtonGroup size="small" exclusive value={place} onChange={pick('place')}>
              <ToggleButton value="page">Page</ToggleButton>
              <ToggleButton value="note">In a note</ToggleButton>
            </ToggleButtonGroup>
          )}
          <ToggleButtonGroup size="small" exclusive value={how.size} onChange={pick('size')}>
            <ToggleButton value="computer" aria-label="As wide as the window">
              <Computer fontSize="small" />
            </ToggleButton>
            <ToggleButton value="phone" aria-label="As narrow as a phone">
              <Smartphone fontSize="small" />
            </ToggleButton>
          </ToggleButtonGroup>
          <ToggleButtonGroup size="small" exclusive value={how.theme} onChange={pick('theme')}>
            <ToggleButton value="light" aria-label="Light theme">
              <LightMode fontSize="small" />
            </ToggleButton>
            <ToggleButton value="dark" aria-label="Dark theme">
              <DarkMode fontSize="small" />
            </ToggleButton>
          </ToggleButtonGroup>
          <Pick label="Accent colour" value={how.accent} options={Object.keys(ACCENTS).map((id) => [id, <Dot key={id} of={id} />])} onPick={(id) => set({ accent: id })} />
          <ToggleButtonGroup size="small" value={['tinted', 'black'].filter((name) => how[name])} onChange={(e, on) => set({ tinted: on.includes('tinted'), black: on.includes('black') })}>
            <ToggleButton value="tinted">Tinted</ToggleButton>
            <ToggleButton value="black" disabled={how.theme !== 'dark'}>Black</ToggleButton>
          </ToggleButtonGroup>
          <Pick label="Text size" value={how.textSize} options={TEXT_SIZES.map((n) => [n, `${n}%`])} onPick={(n) => set({ textSize: n })} />
          <Pick label="Font" value={how.font} options={Object.entries(FONTS).map(([id, { name }]) => [id, name])} onPick={(id) => set({ font: id })} />
          <Pick label="Language" value={how.lang} options={LANGUAGES.map((l) => [l.id, l.name])} onPick={(id) => set({ lang: id })} />
          <Button
            color="inherit"
            onClick={() => {
              startAfresh();
              setTurn(turn + 1);
            }}
          >
            Start afresh
          </Button>
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center', bgcolor: phone ? 'action.hover' : 'transparent' }}>
          <Box component="iframe" key={`${src} ${turn}`} src={src} title={manifest.name} sx={{ width: phone ? 390 : '100%', height: phone ? 'min(780px, 100%)' : '100%', border: 0, ...(phone && { borderRadius: '24px', boxShadow: 6 }) }} />
        </Box>
      </Box>
    </ThemeProvider>
  );
}
