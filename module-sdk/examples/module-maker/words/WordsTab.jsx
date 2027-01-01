// All texts of the module in one table, with a field for each language: what is missing stands out, and the module runs beside it in the language that is worked on.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, Button } from '@mui/material';
import { Empty, t } from 'notes-kit/react';
import TranslateOutlined from '@mui/icons-material/TranslateOutlined';
import { setWord } from '../model/words.js';
import { PreviewPane } from '../preview/PreviewPane.jsx';
import { useProject } from '../state/useProject.jsx';
import { useVeryWide, useWide } from '../ui/controls.jsx';
import { chooseLanguages } from './askActions.js';
import { LONG } from './languages.js';
import { PhoneWords } from './PhoneWords.jsx';
import { screenOfUse } from './places.js';
import { fill, fillable, useProgress, useSuggestions, useTexts } from './useWords.js';
import { WideWords } from './WideWords.jsx';

const NONE = new Set();

export default function WordsTab() {
  const open = useProject();
  const { key, project, change, setView } = open;
  const wide = useWide();
  const roomy = useVeryWide();
  const texts = useTexts(project);
  const progress = useProgress(project, texts);
  const suggestions = useSuggestions(texts, project.languages);
  const [filled, setFilled] = useState(NONE); // what the dictionary put in, since the page is open
  const [language, setLanguage] = useState(null); // of the preview; null: what it is anyway
  const now = useRef(null);
  useLayoutEffect(() => {
    now.current = { open, texts, roomy, language };
  });

  // (One object for as long as the page is there, so that a row isn't drawn again for it.)
  const [act] = useState(() => ({
    open: () => now.current.open,
    write: (l, text, word) => now.current.open.change((p) => setWord(p, l, text, word), { merge: `word ${l} ${text}` }),
    focus(l, text) {
      const { open: o, texts: all, roomy: beside, language: shown } = now.current;
      if (!beside) return;
      if (shown !== l && shown !== LONG) setLanguage(l);
      // The preview goes to where the text is.
      const screen = screenOfUse(all.find((one) => one.text === text) || { where: [] });
      if (screen && screen !== o.view.screen) o.setView({ screen, part: null });
    },
  }));

  const known = useMemo(() => fillable(suggestions, progress), [suggestions, progress]);
  const shared = {
    ...{ open, texts, progress, suggestions, filled, act, known },
    fillIn(these) {
      change((p) => fill(p, these));
      setFilled((all) => new Set([...all, ...these.map((k) => `${k.language} ${k.text}`)]));
    },
    long: language === LONG && roomy,
    async tryLong() {
      if (roomy) return setLanguage(language === LONG ? null : LONG);
      const { previewOf } = await import('../preview/store.js');
      previewOf(key).set({ language: LONG });
      return setView({ preview: true });
    },
  };

  if (!project.languages.length) {
    return (
      <Box sx={{ flex: 1, display: 'grid', placeItems: 'center' }}>
        <Empty icon={TranslateOutlined} title={t('Only in one language')} action={<Button variant="contained" onClick={() => chooseLanguages(open)}>{t('Add a language')}</Button>}>
          {t('Add a language, and you can translate every text of your module here.')}
        </Empty>
      </Box>
    );
  }
  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
      {wide ? <WideWords {...shared} /> : <PhoneWords {...shared} />}
      {roomy && <PreviewPane language={language ?? undefined} onLanguage={setLanguage} sx={{ width: 'min(400px, 32vw)', flex: 'none', borderLeft: 1, borderColor: 'divider' }} />}
    </Box>
  );
}
