// The texts on a phone: one language at a time, each text on a card.
import { memo } from 'react';
import { Box } from '@mui/material';
import { t } from 'notes-kit/react';
import { builtIn } from '../model/words.js';
import { Cell } from './Cell.jsx';
import { onKeys } from './keys.js';
import { Original } from './Original.jsx';
import { useRows } from './Rows.jsx';
import { cardsStyle } from './styles.js';

const Card = memo(function Card({ one, index, from, language, word, suggestion, filled, act, open }) {
  return (
    <div className="card" role="listitem" data-row={index}>
      <Original one={one} language={from} open={open} />
      <Cell text={one.text} language={language} word={word} known={from === 'en' ? builtIn(language, one.text) : undefined} suggestion={suggestion} filled={filled} act={act} empty={t('Translation')} />
    </div>
  );
});

export function Cards({ project, language, rows, suggestions, filled, act, open }) {
  const words = project.words[language];
  const { list, reach } = useRows({
    rows,
    guess: 122,
    row: (one, index) => (
      <Card key={one.text} {...{ one, index, language, act, open }} from={project.language} word={words?.[one.text] || ''} suggestion={suggestions[language]?.get(one.text)} filled={filled.has(`${language} ${one.text}`)} />
    ),
  });
  return (
    <Box role="list" aria-label={t('Translations')} onKeyDown={(e) => onKeys(e, reach)} sx={cardsStyle}>
      {list}
    </Box>
  );
}
