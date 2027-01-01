// What the module will ask people for: found by what is in it, and what someone who writes code wants besides.
import { useMemo, useState } from 'react';
import { Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import { isEnter, openMenu, t } from 'notes-kit/react';
import { setFields } from '../model/project.js';
import { needsOf } from '../model/uses.js';
import { useProject } from '../state/useProject.jsx';
import { GroupName, TextInput } from '../ui/controls.jsx';
import { siteFrom } from './files.js';
import { ALL, permissionOf, reasonText } from './permissions.js';
import { Line, Lines } from './Section.jsx';

const MOST_SITES = 10;
const Away = ({ label, onClick }) => (
  <Tooltip title={label}>
    <IconButton size="small" aria-label={label} onClick={onClick} sx={{ color: 'text.secondary' }}>
      <CloseRounded fontSize="small" />
    </IconButton>
  </Tooltip>
);

export function Permissions({ wrong }) {
  const { project, change } = useProject();
  const needs = useMemo(() => needsOf(project), [project]);
  const missing = ALL.filter((id) => !needs[id]);
  const add = (e) =>
    openMenu(e, missing.map((id) => {
      const { icon, name } = permissionOf(id);
      return { label: name, icon, onPick: () => change((p) => setFields(p, { asks: [...p.asks, id] })) };
    }));
  const found = Object.entries(needs);
  return (
    <>
      <Lines aria-label={t('What it asks for')}>
        {!found.length && <Line icon={VerifiedUserOutlined} name={t('It asks for nothing')} note={t('It starts right away, without a question.')} />}
        {found.map(([id, why]) => {
          const { icon, name, about } = permissionOf(id);
          return (
            <Line
              key={id}
              icon={icon}
              name={name}
              note={why.length ? `${about} · ${t('for {places}', { places: reasonText(project, why) })}` : `${about} · ${t('added by you')}`}
              end={!why.length && <Away label={t("Don't ask for “{name}”", { name })} onClick={() => change((p) => setFields(p, { asks: p.asks.filter((one) => one !== id) }))} />}
            />
          );
        })}
      </Lines>
      {missing.length > 0 && (
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 1, mt: 1, ml: -0.5 }}>
          <Button size="small" startIcon={<AddRounded />} aria-haspopup="menu" onClick={add}>
            {t('Ask for more')}
          </Button>
          <Typography variant="caption" color="textSecondary" sx={{ ml: 0.5 }}>{t('Only when your code needs something that was not found.')}</Typography>
        </Box>
      )}
      <GroupName sx={{ mt: 3, mb: 0.5 }}>{t('Websites')}</GroupName>
      <Sites wrong={wrong} />
    </>
  );
}

/** The websites that it may load something from. */
function Sites({ wrong }) {
  const { project, change } = useProject();
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const { network } = project;
  const add = () => {
    const site = siteFrom(text);
    if (!text.trim()) return;
    if (!site) return void setSaid(t('That is not the address of a website. It looks like https://api.example.com'));
    if (network.includes(site)) return void setSaid(t('That one is in the list already'));
    change((p) => setFields(p, { network: [...p.network, site] }));
    setText('');
    setSaid('');
  };
  const full = network.length >= MOST_SITES;
  return (
    <>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
        {t('Where the module may get data or pictures from. People are asked about each one, as the module could also send there what it reads.')}
      </Typography>
      {network.length > 0 && (
        <Lines aria-label={t('Websites')} sx={{ mb: 1.5 }}>
          {network.map((site) => (
            <Line
              key={site}
              data-item={site}
              icon={PublicOutlined}
              mono
              name={site.replace(/^https:\/\//, '')}
              note={wrong[`network ${site}`]}
              end={<Away label={t('Take {site} away', { site: site.replace(/^https:\/\//, '') })} onClick={() => change((p) => setFields(p, { network: p.network.filter((one) => one !== site) }))} />}
            />
          ))}
        </Lines>
      )}
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', maxWidth: 480 }}>
        <TextInput
          value={text}
          onChange={(now) => {
            setText(now);
            setSaid('');
          }}
          disabled={full}
          error={said}
          note={full ? t('A module can use up to {n} websites', { n: MOST_SITES }) : undefined}
          placeholder="https://api.example.com"
          onKeyDown={(e) => isEnter(e) && (e.preventDefault(), add())}
          inputProps={{ 'aria-label': t('Address of a website'), 'data-field': 'network', inputMode: 'url', autoCapitalize: 'off', spellCheck: false }}
          sx={{ flex: 1 }}
        />
        <Button variant="outlined" onClick={add} disabled={full || !text.trim()} sx={{ minHeight: 44, flex: 'none' }}>
          {t('Add')}
        </Button>
      </Box>
    </>
  );
}
