// All texts in all languages, one row for each text.
import { memo } from 'react';
import { Box } from '@mui/material';
import { t } from 'notes-kit/react';
import { builtIn } from '../model/words.js';
import { Cell } from './Cell.jsx';
import { onKeys } from './keys.js';
import { languageName } from './languages.js';
import { Original } from './Original.jsx';
import { useRows } from './Rows.jsx';
import { tableStyle } from './styles.js';

const TextRow = memo(
  function TextRow({ one, index, last, languages, words, project, suggestions, filled, act, open }) {
    const { text } = one;
    return (
      <div role="row" aria-rowindex={index + 2} data-row={index} className={`row${last ? ' last' : ''}`}>
        <Original role="rowheader" one={one} language={project.language} open={open} />
        {languages.map((language) => (
          <Cell
            key={language}
            role="cell"
            text={text}
            language={language}
            word={words[language]?.[text] || ''}
            known={project.language === 'en' ? builtIn(language, text) : undefined}
            suggestion={suggestions[language]?.get(text)}
            filled={filled.has(`${language} ${text}`)}
            act={act}
            empty={t('Missing')}
          />
        ))}
      </div>
    );
  },
  // (The words of all rows are in one object: only its own count for a row.)
  (a, b) =>
    a.one === b.one && a.index === b.index && a.last === b.last && a.languages === b.languages && a.suggestions === b.suggestions && a.filled === b.filled && a.project.language === b.project.language && a.languages.every((l) => a.words[l]?.[a.one.text] === b.words[l]?.[b.one.text]),
);

/** rows: the texts that show; the rest as in <Cell>. */
export function Table({ project, rows, suggestions, filled, act, open }) {
  const { languages, language, words } = project;
  const { list, reach } = useRows({
    rows,
    guess: 54,
    row: (one, index) => <TextRow key={one.text} last={index === rows.length - 1} {...{ one, index, languages, words, project, suggestions, filled, act, open }} />,
  });
  return (
    <Box role="table" aria-label={t('Translations')} aria-rowcount={rows.length + 1} onKeyDown={(e) => onKeys(e, reach)} sx={tableStyle(languages.length)}>
      <div className="head" role="presentation">
        <div role="row" aria-rowindex={1}>
          {[language, ...languages].map((l) => (
            <div key={l} role="columnheader" lang={l}>{languageName(l)}</div>
          ))}
        </div>
      </div>
      {list}
    </Box>
  );
}
