// The way back of "Copy for translation": an answer is pasted, and what it gives shows before anything is taken.
import { useDeferredValue, useMemo, useState } from 'react';
import { Box, Button, OutlinedInput, Typography } from '@mui/material';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import { intl, num, snack, t, tn } from 'notes-kit/react';
import { useProject } from '../state/useProject.jsx';
import { Sheet, Tag } from '../ui/controls.jsx';
import { takeBack } from './exchange.js';
import { languageName, written } from './languages.js';

const MOST = 40; // rows that are shown of each

/** '简体中文' for one that modules can have, and what it is called here for any other: 'French'. */
function nameOf(language) {
  const own = languageName(language);
  if (own !== language) return own;
  try {
    return intl('DisplayNames', { type: 'language' }).of(language);
  } catch {
    return language;
  }
}
/** What to tell people about something in the answer that isn't right. */
function why({ why: kind, text, language }) {
  if (kind === 'nothing') return t('There are no translations in this. It has to have the part between { and } of the answer.');
  if (kind === 'language') return t("{language} isn't a language of this module", { language: nameOf(language) });
  if (kind === 'unknown') return t('This text is not in the module: “{text}”', { text });
  if (kind === 'empty') return t('Still without a translation: “{text}”', { text });
  return t("What is in {…} isn't the same as in the original. It is taken anyway, and marked in the table.");
}
const rank = { nothing: 0, holes: 1, language: 2, unknown: 3, empty: 4 };

export function PasteSheet({ open, close }) {
  const { project, change, editor, undo } = useProject();
  const [text, setText] = useState('');
  const read = useDeferredValue(text);
  const { taken, changes, problems } = useMemo(() => takeBack(project, read), [project, read]);
  const sorted = problems.toSorted((a, b) => rank[a.why] - rank[b.why]);
  const count = (language) => changes.filter((c) => c.language === language).length;
  const take = () => {
    const { words } = editor.project;
    change((p) => takeBack(p, text).project);
    const step = editor.project;
    close(true);
    snack(tn(taken, '{n} translation was taken over', '{n} translations were taken over'), { undo: () => (editor.project === step ? undo() : change((p) => ({ ...p, words }))) });
  };
  return (
    <Sheet
      open={open}
      onClose={() => close()}
      title={t('Paste answer')}
      width={640}
      actions={
        <>
          <Button onClick={() => close()}>{t('Cancel')}</Button>
          <Button variant="contained" disabled={!taken || read !== text} onClick={take}>{taken ? tn(taken, 'Take {n} translation', 'Take {n} translations') : t('Take')}</Button>
        </>
      }
    >
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>{t('Paste all of what came back. You see here what it gives before anything changes.')}</Typography>
      <OutlinedInput
        fullWidth
        multiline
        autoFocus
        minRows={5}
        maxRows={9}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'{\n  "ja": {\n    "…": "…"\n  }\n}'}
        slotProps={{ input: { 'aria-label': t('The answer'), spellCheck: false } }}
        sx={{ borderRadius: '12px', fontFamily: 'var(--mono)', fontSize: '0.8125rem', lineHeight: 1.5, bgcolor: 'background.default', '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' } }}
      />
      <Box aria-live="polite" sx={{ mt: 2 }}>
        {!read.trim() && <Steps />}
        {taken > 0 && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 1 }}>
            <CheckCircleOutlineRounded sx={{ fontSize: 20, color: (theme) => (theme.palette.mode === 'dark' ? '#81c995' : '#1b7340') }} />
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{tn(taken, '{n} new translation', '{n} new translations')}</Typography>
            {project.languages.filter(count).map((l) => <Tag key={l} lang={l}>{languageName(l)} {num(count(l))}</Tag>)}
          </Box>
        )}
        {read.trim() && !taken && problems.every((p) => p.why !== 'nothing') && <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>{t('There is nothing new in this.')}</Typography>}
        {sorted.slice(0, MOST).map((p, i) => (
          <Box key={i} sx={{ display: 'flex', gap: 1, py: 0.5, color: p.why === 'empty' ? 'text.secondary' : 'text.primary' }}>
            <ErrorOutlineRounded sx={{ fontSize: 20, color: p.why === 'empty' ? 'text.secondary' : 'primary.main' }} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{why(p)}</Typography>
              {p.why === 'holes' && <Typography variant="body2" sx={{ overflowWrap: 'anywhere', color: 'text.secondary' }}>{p.text} → <span lang={p.language}>{p.word}</span></Typography>}
            </Box>
            {p.text && p.language && <Tag lang={p.language} sx={{ alignSelf: 'flex-start' }}>{languageName(p.language)}</Tag>}
          </Box>
        ))}
        {taken > 0 && (
          <Box sx={{ mt: 1.5, border: 1, borderColor: 'divider', borderRadius: '12px', overflow: 'hidden' }}>
            {changes.slice(0, MOST).map(({ language, text: original, word, before }, i) => (
              <Box key={`${language} ${original}`} sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 2, px: 1.5, py: 1, fontSize: '0.8125rem', '& + &': { borderTop: 1, borderColor: 'divider' }, '& > *': { minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' } }}>
                {/* (Several languages: where each begins.) */}
                {language !== changes[i - 1]?.language && changes.some((c) => c.language !== language) && <Box lang={language} sx={{ gridColumn: '1 / -1', fontWeight: 600, pb: 0.75 }}>{languageName(language)}</Box>}
                <Box sx={{ color: 'text.secondary' }}>{original}</Box>
                <Box lang={language} style={written(language)}>
                  {before && <Box component="del" sx={{ display: 'block', color: 'text.secondary' }}>{before}</Box>}
                  {word}
                </Box>
              </Box>
            ))}
            {changes.length > MOST && <Typography variant="caption" color="textSecondary" component="div" sx={{ px: 1.5, py: 1, borderTop: 1, borderColor: 'divider' }}>{t('and {n} more', { n: num(changes.length - MOST) })}</Typography>}
          </Box>
        )}
      </Box>
    </Sheet>
  );
}

const Steps = () => (
  <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.25, '& li': { display: 'flex', gap: 1.5, alignItems: 'baseline' }, '& b': { flex: 'none', width: 24, height: 24, lineHeight: '24px', borderRadius: '12px', textAlign: 'center', fontSize: '0.75rem', bgcolor: 'action.hover' } }}>
    {[t('Copy the texts for translation.'), t('Paste that into an AI app such as Claude, or send it to someone who knows the language.'), t('Copy the answer and paste it here.')].map((step, i) => (
      <Typography key={i} component="li" variant="body2" color="textSecondary"><b>{num(i + 1)}</b><span>{step}</span></Typography>
    ))}
  </Box>
);
