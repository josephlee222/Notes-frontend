import { useEffect, useId, useState } from 'react';
import { Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import TranslateRounded from '@mui/icons-material/TranslateRounded';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { aboveKeyboard } from '../components/edges';
import LabelledField from '../components/LabelledField';
import { useShell } from '../components/shell';
import { LANGUAGES, t } from '../i18n';
import { isEnter } from '../keys';
import { Morph } from '../motion';
import { Gallery } from './gallery';
import { Line } from './PackageParts';
import { DESCRIPTION_MAX, TITLE_MAX } from './custom/gallery';
import { useHeldPresses } from './custom/heldPresses';

const MINE = 60; // it gives no more at once, and nobody can have that many

/** What a language is called in itself. */
function nameOf(tag) {
  const ours = LANGUAGES.find((l) => l.id === tag);
  if (ours) return ours.name;
  try {
    return new Intl.DisplayNames([tag], { type: 'language' }).of(tag);
  } catch {
    return tag; // (a browser that doesn't know it)
  }
}

/**
 * The question before something of a module's goes into its gallery (gallery.share in custom/bridge.js). The module says what it is, and the person may
 * say that in their own words; nothing is shared but from here.
 *   from, module   the id and the name of the module
 *   item           see itemToShare() in custom/gallery.js; with an id it takes the place of what the person shared before
 *   onClose(shared)   { id, revision }, or nothing when they changed their mind
 */
export default function GalleryShare({ open, from, module, item, onClose }) {
  const { user } = useAuth();
  const { toast } = useShell();
  const titleId = useId();
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description);
  const [before, setBefore] = useState(item.id); // what it takes the place of
  const [isHidden, setHidden] = useState(false); // an admin hid that
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useHeldPresses(open);
  useEffect(() => {
    if (item.id) Api.moduleCall(from, 'gallery.list', { mine: true, limit: MINE }).then(({ result }) => setHidden(result.items.some(({ id, hidden }) => id === item.id && hidden)), () => {});
  }, [from, item.id]);
  // (As the module has them: they can only be read here. But nothing goes out that isn't shown.)
  const others = [...new Set([item.title_localized, item.description_localized].flatMap(Object.keys))];
  const changed = title !== item.title || description !== item.description;

  const share = async () => {
    if (busy || !open || !title.trim()) return;
    setBusy(true);
    setProblem('');
    try {
      const shared = await Gallery.share(from, { ...item, id: before, title, description });
      // (The server knows what was shared under the same key before, and the module may not.)
      toast(shared.hidden ? t("An admin hid this. Others can't see it.") : t('Shared', { ctx: 'gallery' }));
      onClose(shared);
    } catch (e) {
      if (e.code === 'gone') setBefore(undefined); // (From here on it is shared as something new.)
      setProblem(e.message);
    }
    setBusy(false);
  };
  const onEnter = (fits) => (e) => {
    if (!isEnter(e) || !fits(e)) return;
    e.preventDefault();
    share();
  };
  const close = () => !busy && onClose(null);

  return (
    // (What was written isn't lost to a tap beside the window.)
    <Dialog open={open} onClose={(_, why) => (why === 'backdropClick' && changed) || close()} fullWidth maxWidth="sm" sx={aboveKeyboard} aria-labelledby={titleId} aria-busy={busy} slotProps={{ paper: { 'data-testid': 'gallery-share' } }}>
      <DialogTitle id={titleId} sx={{ overflowWrap: 'anywhere' }}>
        {before ? t('Share “{title}” again?', { title: item.title }) : t('Share “{title}”?', { title: item.title })}
      </DialogTitle>
      <DialogContent>
        <Morph on={problem}>
          <LabelledField label={t('Title')} value={title} onChange={setTitle} maxLength={TITLE_MAX} readOnly={busy} onKeyDown={onEnter(() => true)} />
          <LabelledField label={t('Description')} value={description} onChange={setDescription} maxLength={DESCRIPTION_MAX} readOnly={busy} onKeyDown={onEnter((e) => e.ctrlKey || e.metaKey)} multiline minRows={2} maxRows={6} sx={{ mt: 2 }} />
          <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, mt: 2.5, display: 'grid', gap: 1.5 }}>
            {before && isHidden ? <Say Icon={VisibilityOffOutlined}>{t("An admin hid this. Others can't see it.")}</Say> : <Say Icon={GroupsOutlined}>{t('Everyone with {module} can see and copy it.', { module })}</Say>}
            <Say Icon={PersonOutlined}>{t('Your name is shown: {name}.', { name: user?.display_name || user?.username })}</Say>
            <Say Icon={VisibilityOutlined}>{t('Everything in it is shared, pictures too.')}</Say>
            {before && <Say Icon={HistoryRounded}>{t('Existing copies stay as they are.')}</Say>}
            {others.length > 0 && (
              <Say Icon={TranslateRounded}>
                {t('Other languages')}
                {others.map((tag) => (
                  <Box key={tag} lang={tag} sx={{ mt: 1 }}>
                    <Typography variant="caption" color="textSecondary" component="div">
                      {nameOf(tag)}
                    </Typography>
                    {item.title_localized[tag]}
                    <Box sx={{ color: 'text.secondary', whiteSpace: 'pre-wrap' }}>{item.description_localized[tag]}</Box>
                  </Box>
                ))}
              </Say>
            )}
          </Box>
          {item.languages.length > 0 && (
            <Box role="list" aria-label={t('Languages')} sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 2 }}>
              {item.languages.map((tag) => (
                <Chip key={tag} role="listitem" size="small" label={nameOf(tag)} lang={tag} />
              ))}
            </Box>
          )}
          {problem && (
            <Box role="alert">
              <Line tone="error" Icon={ErrorOutlineRounded}>
                {problem}
              </Line>
            </Box>
          )}
        </Morph>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={close} disabled={busy}>
          {t('Cancel')}
        </Button>
        {/* (It keeps the focus meanwhile.) */}
        <Button variant="contained" onClick={share} aria-disabled={busy} disabled={!title.trim()} startIcon={busy ? <CircularProgress size={18} color="inherit" /> : <GroupsOutlined />}>
          {before ? t('Share again') : t('Share', { ctx: 'gallery' })}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const Say = ({ Icon, children }) => (
  <Box component="li" sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
    <Icon sx={{ color: 'text.secondary' }} />
    <Typography variant="body2" component="div" sx={{ pt: 0.25, minWidth: 0, overflowWrap: 'anywhere' }}>
      {children}
    </Typography>
  </Box>
);
