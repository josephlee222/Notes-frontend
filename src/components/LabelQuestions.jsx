// What Edit labels asks before a label becomes one with another, or before more people get to see its notes, and before
// it is deleted.
import { useId, useState } from 'react';
import { Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, FormLabel, Radio, RadioGroup, Stack, Typography } from '@mui/material';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import { commas, sentences, t, tn } from '../i18n';
import { shownLabel } from './useLabelChanges';

const Text = (props) => <Typography color="textSecondary" sx={{ overflowWrap: 'anywhere' }} {...props} />;
// (What is said of the notes that more people will see stands out.)
const Warning = ({ children }) => (
  <Box sx={{ display: 'flex', gap: 1.5, p: 1.5, borderRadius: '12px', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>
    <PublicOutlined aria-hidden />
    <Typography variant="body2">{children}</Typography>
  </Box>
);

/** no, yes: [text, more about it]. The one that shows nobody anything new comes first, and is what it starts with. */
function Choice({ title, no, yes, value, onChange }) {
  const id = useId();
  return (
    <Box>
      <FormLabel id={id} sx={{ typography: 'body2', color: 'text.primary', fontWeight: 600, overflowWrap: 'anywhere', '&.Mui-focused': { color: 'text.primary' } }}>
        {title}
      </FormLabel>
      <RadioGroup aria-labelledby={id} value={value ? 'yes' : 'no'} onChange={(e) => onChange(e.target.value === 'yes')}>
        {[
          ['no', ...no],
          ['yes', ...yes],
        ].map(([k, text, more]) => (
          <FormControlLabel
            key={k}
            value={k}
            control={<Radio />}
            sx={{ minHeight: 48, mr: 0, py: 0.5, overflowWrap: 'anywhere' }}
            label={
              <>
                {text}
                {more && (
                  <Typography component="span" variant="body2" color="textSecondary" sx={{ display: 'block' }}>
                    {more}
                  </Typography>
                )}
              </>
            }
          />
        ))}
      </RadioGroup>
    </Box>
  );
}

function MoveQuestion({ from, to, merging, count, plan, unsure, answer }) {
  const [follow, setFollow] = useState({ notebooks: false, apps: false });
  const { shows, apps } = plan;
  const names = { from: shownLabel(from), to: shownLabel(to) };
  // Asked about also when nobody sees more notes by it yet: those that get the label later would show too.
  const [notebooks, limited] = [plan.notebooks, apps].map((list) => list.filter((x) => x.joins));
  const more = { notebooks: shows.along - shows.stay, apps: Math.max(0, ...limited.map((a) => a.along - a.stay)) };
  return (
    <>
      <DialogTitle sx={{ overflowWrap: 'anywhere' }}>{t(merging ? 'Merge with “{label}”?' : 'Move to “{label}”?', { label: names.to })}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {merging && (
            <Text>
              {sentences(
                count > 0 && tn(count, '{n} note moves from {from}.', '{n} notes move from {from}.', names),
                t('{to} keeps its colour.', names),
              )}
            </Text>
          )}
          {shows.stay > 0 && <Warning>{tn(shows.stay, '{n} note becomes public: {to} is in a public notebook.', '{n} notes become public: {to} is in a public notebook.', names)}</Warning>}
          {unsure && (
            <Warning>
              {sentences(
                t("Couldn't check whether {to} is in a public notebook. If so, these notes become public.", names),
                merging && t('If {from} has a public notebook, it stays online without these notes.', names),
              )}
            </Warning>
          )}
          {apps
            .filter((a) => a.stay > 0)
            .map((a) => (
              <Text key={a.name}>{tn(a.stay, '{app} will see {n} more note.', '{app} will see {n} more notes.', { app: a.name })}</Text>
            ))}
          {notebooks.length > 0 && (
            <Choice
              title={tn(notebooks.length, '{labels} is a public notebook', '{labels} are public notebooks', { labels: commas(notebooks.map((n) => shownLabel(n.label))) })}
              no={[t('Unpublish')]}
              yes={[
                t('Also publish notes in {to}', names),
                more.notebooks > 0 ? tn(more.notebooks, 'One more note becomes public', '{n} more notes become public') : t('Notes added to {to} later become public too', names),
              ]}
              value={follow.notebooks}
              onChange={(yes) => setFollow((f) => ({ ...f, notebooks: yes }))}
            />
          )}
          {limited.length > 0 && (
            <Choice
              title={t('AI apps limited to {from}: {apps}', { ...names, apps: commas(limited.map((a) => a.name)) })}
              no={[t('Remove access to these notes')]}
              yes={[t('Allow access to {to}', names), more.apps > 0 && tn(more.apps, 'One more note', '{n} more notes')]}
              value={follow.apps}
              onChange={(yes) => setFollow((f) => ({ ...f, apps: yes }))}
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={() => answer(null)}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={() => answer({ notebooks: follow.notebooks, apps: !limited.length || follow.apps })}>
          {t(merging ? 'Merge' : 'Move')}
        </Button>
      </DialogActions>
    </>
  );
}

function DeleteQuestion({ node, published, apps, unsure, answer }) {
  const [unpublish, setUnpublish] = useState(true);
  return (
    <>
      <DialogTitle sx={{ overflowWrap: 'anywhere' }}>{t('Delete label “{name}”?', { name: shownLabel(node.path) })}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          <Text>
            {!node.own
              ? sentences(t('No notes with this label.'), node.children.length > 0 && t('Nested labels are kept.'))
              : node.children.length
                ? tn(
                    node.own,
                    'The label is removed from {n} note. Notes and nested labels are kept.',
                    'The label is removed from {n} notes. Notes and nested labels are kept.',
                  )
                : tn(node.own, 'The label is removed from {n} note. The note is kept.', 'The label is removed from {n} notes. The notes are kept.')}
          </Text>
          {apps.length > 0 && <Text>{t('AI apps limited to this label will lose access to all notes: {apps}', { apps: commas(apps) })}</Text>}
          {(published || unsure) && (
            <Box>
              <FormControlLabel
                control={<Checkbox checked={unpublish} onChange={(e) => setUnpublish(e.target.checked)} />}
                sx={{ minHeight: 48, mr: 0 }}
                label={
                  <>
                    {t('Unpublish public notebook')}
                    <Typography component="span" variant="body2" color="textSecondary" sx={{ display: 'block' }}>
                      {unsure ? t("Couldn't check whether one exists.") : t('Otherwise it stays online, without these notes.')}
                    </Typography>
                  </>
                }
              />
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={() => answer(null)}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={() => answer({ unpublish })}>
          {t('Delete')}
        </Button>
      </DialogActions>
    </>
  );
}

/** question: see useLabelChanges. Closed, it fades out with the words it had. */
export default function LabelQuestions({ question }) {
  const Question = question?.kind === 'delete' ? DeleteQuestion : MoveQuestion;
  return (
    <Dialog open={!!question?.open} onClose={() => question.answer(null)} fullWidth maxWidth="xs">
      {question && <Question {...question} key={question.key} />}
    </Dialog>
  );
}
