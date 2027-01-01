import { useContext, useId, useState } from 'react';
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, Typography } from '@mui/material';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { useAuth } from '../AuthContext';
import { useShell } from '../components/shell';
import { sentences, t, tn } from '../i18n';
import { Morph } from '../motion';
import { Line, Permissions } from './PackageParts';
import { CustomIcon } from './custom/info';
import { ServerContext } from './custom/server';

/**
 * A module asks for something that it can do without (permissions.ask, see custom/bridge.js), after somebody pressed what
 * needs it. It can't put words of its own in here.
 *   names               the permissions that it doesn't have yet
 *   onClose(allowed)    true: all of them are allowed now
 */
export default function PermissionQuestion({ open, id, info, names, onClose }) {
  const { updateUser } = useAuth();
  const { toast } = useShell();
  const { consent } = useContext(ServerContext);
  const title = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const allow = async () => {
    if (busy) return;
    setBusy(true);
    setProblem('');
    try {
      const modules = await consent(id, true, { optional: names });
      updateUser((u) => ({ ...u, modules }));
      onClose(true);
    } catch (e) {
      setBusy(false);
      if (e.code !== 'consent_changed') return setProblem(e.message || t("Couldn't save that. Try again."));
      // Another version runs by now, which starts afresh and has its own list.
      updateUser((u) => ({ ...u, modules: e.data.modules }));
      toast(t('{name} has been updated', { name: info.name }));
      onClose(false);
    }
  };
  return (
    <Dialog open={open} onClose={() => !busy && onClose(false)} fullWidth maxWidth="xs" aria-labelledby={title} aria-describedby={`${title}-what ${title}-more`} aria-busy={busy} slotProps={{ paper: { 'data-testid': 'permission-question' } }}>
      <Morph on={problem} sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <DialogContent sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ flex: 'none', width: 56, height: 56, borderRadius: '16px', display: 'grid', placeItems: 'center', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>
              <CustomIcon info={info} fallback={ExtensionOutlined} sx={{ fontSize: 32 }} />
            </Box>
            <Typography id={title} variant="h6" component="h2" sx={{ minWidth: 0, lineHeight: 1.3, overflowWrap: 'anywhere' }}>
              {tn(names.length, '{name} asks for one more thing', '{name} asks for {n} more things', { name: info.name })}
            </Typography>
          </Box>
          <Box id={`${title}-what`}>
            <Permissions names={names} sx={{ mt: 3 }} />
          </Box>
          <Typography id={`${title}-more`} variant="body2" color="textSecondary" sx={{ mt: 2.5 }}>
            {sentences(t('It works without this too. You can change it in Settings › Features.'), names.includes('notes.read') && t('Allow only modules you trust: one that can read notes could also pass them on.'))}
          </Typography>
          {problem && (
            <Box role="alert">
              <Line tone="error" Icon={ErrorOutlineRounded}>
                {problem}
              </Line>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 0, '& .MuiButton-root': { borderRadius: '99px' } }}>
          <Button onClick={() => onClose(false)} disabled={busy}>
            {t('Not now')}
          </Button>
          {/* (It keeps the focus meanwhile.) */}
          <Button variant="contained" onClick={allow} aria-disabled={busy} startIcon={busy ? <CircularProgress size={20} color="inherit" /> : null}>
            {t('Allow')}
          </Button>
        </DialogActions>
      </Morph>
    </Dialog>
  );
}
