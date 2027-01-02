// Interactive cards in AI apps (MCP Apps): in apps that support them, Notes answers with a card (the note,
// with what the AI changed highlighted and checklists you can tick, or a list of notes that opens in place)
// instead of only text. Everything the web app shows about cards lives here, so Settings, the app detail
// page and the admin dashboard only place these pieces.
import { useState } from 'react';
import {
  Box,
  Chip,
  Collapse,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import CheckBoxRounded from '@mui/icons-material/CheckBoxRounded';
import CheckBoxOutlineBlankRounded from '@mui/icons-material/CheckBoxOutlineBlankRounded';
import { Api } from '../api';
import { formatBytes } from '../format';
import { msg, num, t, tn } from '../i18n';
import { colorsOf } from '../palette';
import { useCardsAvailable } from './aiCardsState';
import { SwitchRow } from './SwitchRow';

// A miniature of the two cards, so people see what they're turning on.
function Mini({ title, children }) {
  return (
    <Box
      aria-hidden
      sx={{
        flex: '1 1 0',
        minWidth: 0,
        border: 1,
        borderColor: 'divider',
        borderRadius: '12px',
        bgcolor: 'background.paper',
        p: 1.25,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.75,
        fontSize: 12,
        lineHeight: 1.35,
      }}
    >
      <Typography sx={{ fontSize: 13, fontWeight: 600 }} noWrap>{title}</Typography>
      {children}
    </Box>
  );
}
const bar = (w, o = 0.14) => ({ height: 6, borderRadius: 3, width: w, bgcolor: (t) => alpha(t.palette.text.primary, o) });

export function CardsPreview() {
  const { primary, accent } = colorsOf({ mode: useTheme().palette.mode }); // (the real cards are amber, whatever colour the app has)
  return (
    <Stack direction="row" spacing={1.25} sx={{ py: 0.5 }}>
      <Mini title={t('Packing list')}>
        <Box sx={{ fontSize: 11, color: primary, fontWeight: 600 }}>{t('Added by Claude')}</Box>
        {[
          [true, '62%'],
          [false, '48%'],
        ].map(([done, w], i) => (
          <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: done ? primary : 'text.secondary' }}>
            {done ? <CheckBoxRounded sx={{ fontSize: 14 }} /> : <CheckBoxOutlineBlankRounded sx={{ fontSize: 14 }} />}
            <Box sx={bar(w, done ? 0.08 : 0.14)} />
          </Box>
        ))}
        {/* The changed lines get the same amber wash and edge as in the real card. */}
        <Box sx={{ borderLeft: 3, borderColor: accent, bgcolor: alpha(accent, 0.14), borderRadius: '0 6px 6px 0', px: 0.75, py: 0.5, display: 'grid', gap: 0.5 }}>
          <Box sx={bar('80%')} />
          <Box sx={bar('55%')} />
        </Box>
      </Mini>
      <Mini title={t('Search: trip')}>
        {['70%', '52%', '64%'].map((w, i) => (
          <Box key={i} sx={{ display: 'grid', gap: 0.4, pb: 0.5, borderBottom: i < 2 ? 1 : 0, borderColor: 'divider' }}>
            <Box sx={bar(w, 0.3)} />
            <Box sx={bar('90%', 0.1)} />
          </Box>
        ))}
      </Mini>
    </Stack>
  );
}

// Settings › AI apps: the person's own switch, shown only when cards are available to them.
export function CardsSetting({ s, setS, online, toast }) {
  const [busy, setBusy] = useState(false);
  if (!s?.views_available) return null;
  const toggle = async () => {
    setBusy(true);
    try {
      const r = await Api.setAiCards(!s.views_enabled);
      setS({ ...s, ...r });
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box>
      <SwitchRow
        title={t('Interactive cards')}
        hint={s.views_enabled ? t('Shows notes as cards in supported apps') : t('Text only')}
        checked={s.views_enabled}
        onChange={toggle}
        disabled={busy || !online || !s.enabled}
        sx={{ mx: -3, px: 3, minHeight: 64 }}
      />
      <Collapse in={!!s.views_enabled} timeout="auto">
        <Stack spacing={1} sx={{ pt: 0.5 }}>
          <CardsPreview />
          <Typography variant="body2" color="textSecondary">
            {t('Notes, search results, tasks and agenda appear as interactive cards with AI changes highlighted. Requires an app with MCP Apps support, e.g. Claude or ChatGPT; other apps get text.')}
          </Typography>
        </Stack>
      </Collapse>
    </Box>
  );
}

// Connected apps list: a small mark on apps that have said they can show cards.
export function CardsBadge({ grant }) {
  if (!grant.ui_capable || !grant.views_enabled) return null;
  return (
    <Chip
      size="small"
      variant="outlined"
      icon={<DashboardCustomizeOutlined />}
      label={t('Cards')}
      sx={{ ml: 1, height: '1.375rem', verticalAlign: 'text-bottom', '& .MuiChip-icon': { fontSize: '0.875rem', ml: 0.75 }, '& .MuiChip-label': { px: 0.75, fontSize: '0.75rem' } }}
    />
  );
}

// "Claude 1.4.2" under an app's name, when the app told us and it's not already the name.

// One app's page: turn cards off for just this app (for example one that draws them badly).
export function GrantCards({ grant, online, toast, onChange }) {
  const ok = useCardsAvailable();
  const [on, setOn] = useState(grant.views_enabled !== false);
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState(grant);
  if (seen !== grant) {
    setSeen(grant);
    setOn(grant.views_enabled !== false);
  }
  if (!ok || grant.kind === 'pat' || grant.ui_capable === false) return null;
  const toggle = async () => {
    setBusy(true);
    try {
      await Api.updateAiGrant(grant.id, { views_enabled: !on });
      setOn(!on);
      onChange?.({ ...grant, views_enabled: !on });
      toast(on ? t('Cards turned off for {name}', { name: grant.name }) : t('Cards turned on for {name}', { name: grant.name }));
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };
  // In a Box: Stack zeroes its children's margins, which would undo the full-bleed row.
  return (
    <Box>
      <SwitchRow
        title={t('Interactive cards')}
        hint={grant.ui_capable == null ? t('Card support unknown') : on ? t('Shows notes, tasks and agenda as cards') : t('Text only')}
        checked={on}
        onChange={toggle}
        disabled={busy || !online}
        sx={{ mx: -3, px: 3, minHeight: 64 }}
      />
    </Box>
  );
}

const MODE_TEXT = {
  off: msg('Apps get text only.'),
  admins: msg('Only admins see cards, for testing.'),
  everyone: msg('Everyone sees cards in supported apps. Users can turn them off.'),
};

// Admin dashboard › AI apps: who gets cards, and how they're doing over the last week.
export function AdminCards({ cards, disabled, onMode }) {
  if (!cards) return null;
  const { stats = {} } = cards;
  const off = !cards.env_enabled || !cards.built;
  return (
    <Box sx={{ mt: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, flex: 1 }}>{t('Interactive cards')}</Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={cards.mode}
          disabled={disabled || off}
          onChange={(_, v) => v && v !== cards.mode && onMode(v)}
          aria-label={t('Card visibility')}
        >
          <ToggleButton value="off">{t('Off')}</ToggleButton>
          <ToggleButton value="admins">{t('Admins')}</ToggleButton>
          <ToggleButton value="everyone">{t('Everyone')}</ToggleButton>
        </ToggleButtonGroup>
      </Box>
      <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
        {!cards.env_enabled ? t('Turned off with MCP_APPS_ENABLED on the server.') : !cards.built ? t('Card app not built on this server. Apps get text only.') : t(MODE_TEXT[cards.mode])}
      </Typography>
      {!off && (
        <Typography variant="body2" color="textSecondary">
          {[
            t('7 days: {n} shown', { n: num(stats.shown || 0) }),
            tn(stats.actions || 0, '{n} card action', '{n} card actions'),
            tn(stats.errors || 0, '{n} error', '{n} errors'),
          ].join(' · ')}
          {cards.bundle_hash && (
            <>
              {' · '}
              <Box component="span" sx={{ fontFamily: 'monospace', fontSize: '0.8125rem' }} title={t('Card app version')}>{cards.bundle_hash}</Box>
              {cards.bundle_bytes ? ` (${formatBytes(cards.bundle_bytes)})` : ''}
            </>
          )}
        </Typography>
      )}
    </Box>
  );
}
