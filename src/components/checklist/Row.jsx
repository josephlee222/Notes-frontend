import { memo } from 'react';
import { plainText } from '../../tasks';
import { t } from '../../i18n';
import { DueChip } from '../DueChip';
import GrowTextarea from '../GrowTextarea';
import InlineMarkdown from '../InlineMarkdown';
import { CursorLayer } from '../MarkdownField';
import { TEXT_LINE } from './listSx';
import { DEEPEST, dateBeside } from './model';

const icon = (d) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
const GRIP = icon('M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2m-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2m0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2');
const OPEN = icon('M19 5v14H5V5zm0-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2');
const DONE = icon('M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.11 0 2-.9 2-2V5c0-1.1-.89-2-2-2m-9 14-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8z');
const REMOVE = icon('M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z');

// Heard further up, by the list (see ChecklistEditor); a controlled field must have one of its own.
const heard = () => {};

/**
 * One item. What happens in it is heard by the list, so a row gets nothing but what it shows, and a key press draws only the
 * row it is in. Plain elements with class names (styled once, in listSx) keep a list of hundreds quick to open.
 * field: the row is being typed in. Otherwise its text shows formatted, and turns into the field under the finger.
 */
export default memo(function Row({ item, level, field, flash, cursors, start, readOnly, onNote }) {
  const { text, checked } = item;
  const date = dateBeside(item);
  const name = plainText(text) || t('Empty item');
  return (
    <div
      role="listitem"
      aria-level={level + 1}
      className={`cl-row${checked ? ' cl-done' : ''}${flash ? ' cl-flash' : ''}${cursors ? ' cl-shared' : ''}`}
      data-item={item.key}
      data-flip={item.key}
      style={level ? { '--level': Math.min(level, DEEPEST) } : undefined}
    >
      {!readOnly && (
        <button type="button" className="cl-button cl-grip" data-does="menu" aria-haspopup="menu" aria-label={t('Move or change {name}', { name })}>
          {GRIP}
        </button>
      )}
      <span className="cl-box">
        <input type="checkbox" checked={checked} disabled={readOnly} onChange={heard} aria-label={name} />
        {OPEN}
        {DONE}
      </span>
      <div className="cl-main">
        <div className="cl-words">
          {cursors?.map((c) => {
            const at = (o) => Math.max(0, Math.min(text.length, o - start));
            return <CursorLayer key={`${c.client}:${c.head}:${c.anchor}`} value={text} cursor={{ ...c, head: at(c.head), anchor: at(c.anchor) }} pt="10px" textSx={CURSOR_SX} />;
          })}
          {field ? (
            <GrowTextarea className="cl-text" value={text} onChange={heard} placeholder={t('List item')} aria-label={t('List item')} />
          ) : (
            <div className="cl-text" {...(readOnly ? {} : { role: 'textbox', tabIndex: 0, 'aria-label': t('List item'), 'data-empty': t('List item') })}>
              {/* Where someone else's caret is, the text is as they type it: the caret is a place in that. */}
              {cursors ? text : <InlineMarkdown onNote={onNote}>{text}</InlineMarkdown>}
            </div>
          )}
        </div>
        {date && (
          <button type="button" className="cl-due" data-does="date" disabled={readOnly} title={readOnly ? undefined : t('Change date')}>
            <DueChip date={date} done={checked} />
          </button>
        )}
      </div>
      {!readOnly && (
        <button type="button" className="cl-button cl-remove" data-does="remove" aria-label={text ? t('Remove {name}', { name }) : t('Remove item')}>
          {REMOVE}
        </button>
      )}
    </div>
  );
});

const CURSOR_SX = { lineHeight: TEXT_LINE, fontFamily: 'inherit', overflowWrap: 'anywhere' };
