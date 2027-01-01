import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { t } from '../i18n';
import { questionWords } from './installQuestions';
import { Renames } from './PackageParts';

/** The question before a zip is installed that holds another module, or no newer version (see installQuestions.js).
 *  asking: { open, code, name, version, installed, on, id, runs }, kept while the window closes. */
export default function InstallQuestion({ asking, onClose, onYes }) {
  const [title, text, yes] = asking ? questionWords(asking) : [];
  return (
    <Dialog open={!!asking?.open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="install-question">
      <DialogTitle id="install-question" sx={{ overflowWrap: 'anywhere' }}>
        {title}
      </DialogTitle>
      <DialogContent>
        <Typography color="textSecondary">{text}</Typography>
        {asking && <Renames info={{ ...asking, installed: asking.runs }} sx={{ mt: 2 }} />}
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={onYes}>
          {yes}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
