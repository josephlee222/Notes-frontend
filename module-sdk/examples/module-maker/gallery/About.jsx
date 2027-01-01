// What there is to know about something shared before one takes it: what it is for, what it will ask for, and where it came from.
import { useMemo } from 'react';
import { Box, Typography } from '@mui/material';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import { commas, dateText, t } from 'notes-kit/react';
import { permissionOf } from '../details/permissions.js';
import { startedFrom } from '../model/from.js';
import { permissionsOf } from '../model/uses.js';
import { GroupName } from '../ui/controls.jsx';
import { Note } from '../ui/Note.jsx';
import { Row, Rows } from '../ui/Row.jsx';
import { languageName, written } from '../words/languages.js';
import { wordsOf } from './words.js';

const SINCE = { day: 'numeric', month: 'long', year: 'numeric' };
/** The day that it was shared on, or shared again. */
export const sharedOn = (item) => dateText(item.updated_at, SINCE);

/** children: what stands under what it is for. isLess: some of it isn't known here. */
export function About({ item, project, isLess, children }) {
  const about = wordsOf(item, 'description');
  const asks = useMemo(() => permissionsOf(project).map((id) => ({ id, ...permissionOf(id) })), [project]);
  const sites = project.network.map((site) => site.replace(/^https:\/\//, ''));
  const began = startedFrom(project);
  const lines = [t('Shared on {day}', { day: sharedOn(item) }), commas(item.languages.map(languageName)), began && (began.by ? t('Started from “{name}” by {by}', began) : t('Started from “{name}”', began))].filter(Boolean);
  return (
    <>
      {about.text && <Typography lang={about.lang} sx={{ my: 2, whiteSpace: 'pre-line', overflowWrap: 'anywhere', ...written(about.lang) }}>{about.text}</Typography>}
      {children && <Box sx={{ mt: 2 }}>{children}</Box>}
      {item.hidden && <Note>{t("An admin hid this. Others can't see it.")}</Note>}
      {isLess && <Note>{t('Some of it needs a newer module maker.')}</Note>}
      {asks.length + sites.length > 0 && (
        <>
          <GroupName sx={{ mt: 3, mb: 0.5 }}>{t('What it asks for')}</GroupName>
          <Rows>
            {asks.map(({ id, icon, name, about: text }) => <Row key={id} title={name} {...{ icon, text }} />)}
            {sites.length > 0 && <Row icon={PublicOutlined} color="warning.main" strong="warning.main" title={t('Websites')} text={commas(sites)} />}
          </Rows>
        </>
      )}
      <GroupName sx={{ mt: 2.5, mb: 0.5 }}>{t('About it')}</GroupName>
      {lines.map((line) => <Typography key={line} variant="body2" sx={{ py: 0.5, overflowWrap: 'anywhere' }}>{line}</Typography>)}
    </>
  );
}
