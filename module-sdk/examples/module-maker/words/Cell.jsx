// The translation of one text in one language: a field that looks like plain words until one is on it. There may be a thousand of them, so it is made of plain elements
// with classes (styles.js), and is drawn again only when something of its own changes.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@mui/material';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { language as ownLanguage, reduced, t } from 'notes-kit/react';
import { holesOff, saysWords } from '../model/words.js';
import { holes } from '../made/expr.js';
import { fixHoles, plainHoles } from './holes.js';
import { languageName, written } from './languages.js';

const MAC = /mac|iphone|ipad/i.test(globalThis.navigator?.platform || '');
const BRACES = /[{}｛｝]/;
const braced = (hole) => `{${hole}}`;
/** What isn't right with what stands in {…}: { missing, more, text }, or null. */
function whatIsOff(text, word) {
  if (!word || !(BRACES.test(text) || BRACES.test(word))) return null;
  const { missing, more } = holesOff(text, word);
  if (!missing.length && !more.length) return null;
  const list = (all) => all.map(braced).join(' ');
  // (With the brackets of another keyboard it only looks the same.)
  if (plainHoles(text, word) !== word) return { missing, more, text: t('The brackets have to be {…}') };
  return { missing, more, text: more.length ? t('Unknown: {names}', { names: list(more) }) : t('Missing: {names}', { names: list(missing) }) };
}

/**
 * word: the translation, '' without one; known: what the app says for it by itself; suggestion: what the dictionary has. filled: it came from there. act: { write(language,
 * text, word), focus(language, text) }, always the same object. empty: what stands in an empty field.
 */
export const Cell = memo(function Cell({ text, word, language, known, suggestion, filled, act, empty, role }) {
  const [on, setOn] = useState(false);
  const [wasOff, setWasOff] = useState(false); // (when one came to it: the line that says so stays until it is right, so that nothing moves)
  const field = useRef(null);
  const helps = useRef(null);
  const off = useMemo(() => whatIsOff(text, word), [text, word]);
  const missing = !word && !known;
  const write = (next) => act.write(language, text, next);
  const fromDictionary = filled && word === suggestion;
  const hint = word ? '' : on ? (suggestion ?? known ?? t('Translation')) : known || empty;
  const take = !word && suggestion && on;
  const lost = !on || take ? [] : word ? off?.missing || [] : holes(text).filter((h, i, all) => !saysWords(h) && all.indexOf(h) === i); // what of {…} isn't in it yet

  function insert(hole) {
    const { selectionStart: from, selectionEnd: to, value } = field.current;
    write(value.slice(0, from) + braced(hole) + value.slice(to));
    const at = from + hole.length + 2;
    requestAnimationFrame(() => field.current?.setSelectionRange(at, at));
  }
  const fix = () => write(fixHoles(text, word));
  const keep = (e) => e.preventDefault(); // (A press on what helps leaves the cursor in the field.)
  const told = off && (!on || wasOff);
  const helping = on && !!(take || lost.length || (off && !told));
  useEffect(() => {
    if (helping) helps.current.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  }, [helping]);
  return (
    <div role={role} lang={language} style={written(language)} className={`cell${missing ? ' missing' : ''}${known && !word ? ' known' : ''}${told && !on ? ' wrong' : ''}${on ? ' on' : ''}`}>
      {missing && !on && <EditOutlined className="pencil" />}
      <div className="grow" data-words={word || hint}>
        <textarea
          ref={field}
          rows={1}
          data-language={language}
          value={word}
          placeholder={hint}
          aria-label={`${languageName(language)}: ${text}`}
          aria-invalid={off ? true : undefined}
          aria-description={off?.text}
          spellCheck={language === 'en'}
          autoComplete="off"
          enterKeyHint="next"
          onChange={(e) => write(e.target.value)}
          onFocus={() => {
            setOn(true);
            setWasOff(!!off);
            act.focus(language, text);
          }}
          onBlur={() => {
            setOn(false);
            if (word !== word.trim()) write(word.trim());
          }}
        />
      </div>
      {fromDictionary && !on && <AutoAwesomeOutlined className="mark" titleAccess={t('From the dictionary')} />}
      {told && (
        <div className="off" lang={ownLanguage()} onMouseDown={on ? keep : undefined}>
          <span>{off.text}</span>
          <Button size="small" color="inherit" data-take tabIndex={-1} onClick={fix} sx={SMALL}>{t('Fix')}</Button>
        </div>
      )}
      {helping && (
        <div ref={helps} className="helps" lang={ownLanguage()} onMouseDown={keep} onPointerDown={keep}>
          {take && (
            <Button size="small" tabIndex={-1} data-take startIcon={<AutoAwesomeOutlined />} onClick={() => write(suggestion)} sx={HELP} lang={language}>
              {suggestion}
              <kbd>{MAC ? '⌘↵' : 'Ctrl+Enter'}</kbd>
            </Button>
          )}
          {off && !told && off.more.length > 0 ? (
            <>
              <span style={{ padding: '0 8px' }}>{off.text}</span>
              <Button size="small" tabIndex={-1} data-take onClick={fix} sx={HELP}>{t('Fix')}</Button>
            </>
          ) : (
            lost.map((hole) => (
              <Button key={hole} size="small" color="inherit" tabIndex={-1} onClick={() => insert(hole)} aria-label={t('Put in {name}', { name: braced(hole) })} sx={{ ...HELP, bgcolor: 'action.hover', overflowWrap: 'anywhere' }}>
                {braced(hole)}
              </Button>
            ))
          )}
        </div>
      )}
    </div>
  );
});
const SMALL = { minHeight: 26, minWidth: 0, px: 0.75, py: 0, fontSize: '0.75rem', textDecoration: 'underline', textUnderlineOffset: '3px' };
const HELP = { minHeight: { xs: 40, sm: 34 }, px: 1.25, borderRadius: '8px', fontSize: '0.8125rem', fontFamily: 'inherit', textAlign: 'start', '& kbd': { font: 'inherit', fontWeight: 400, fontSize: '0.75rem', ml: 1.5, opacity: 0.7, whiteSpace: 'nowrap', '@media (hover: none)': { display: 'none' } } };
