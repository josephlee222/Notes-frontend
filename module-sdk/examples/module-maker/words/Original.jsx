// A text as it is in the layout or the code, and where it is used: a press goes there.
import { memo } from 'react';
import { ButtonBase } from '@mui/material';
import { openMenu, t } from 'notes-kit/react';
import { screenTitle } from '../ui/ScreenPicker.jsx';
import { catalogueName, placeOfUse } from './places.js';
import { written } from './languages.js';

const HOLE = /(\{[^{}]*\})/;

/** open: what useProject() gives, asked for when it is needed: () => open. */
export const Original = memo(function Original({ one: { text, one, where }, language, open, role }) {
  const names = [...new Set(where.map(catalogueName))];
  const go = (e) => {
    const { project, setView } = open();
    const to = (use) => setView(placeOfUse(project, use, text));
    if (where.length === 1) return to(where[0]);
    const nameOf = (use) => [t(catalogueName(use)), use.screen || ['blocks', 'code', 'screen'].includes(use.kind) ? (use.name?.includes?.('.') ? use.name : screenTitle(project, use.screen ?? use.name)) : null].filter(Boolean).join(' · ');
    return openMenu(e, where.map((use) => ({ label: nameOf(use), hint: use.screen ? use.name : undefined, onPick: () => to(use) })), { label: t('Where it is used') });
  };
  return (
    <div role={role} className="from">
      <div className="original" lang={language} style={written(language)}>
        {text.split(HOLE).map((piece, i) => (i % 2 ? <i key={i}>{piece}</i> : piece))}
        {one && <span className="one">{t('For 1: {text}', { text: one })}</span>}
      </div>
      <ButtonBase className="where" onClick={go} aria-haspopup={where.length > 1 ? 'menu' : undefined} aria-label={t('{place}: go there', { place: names.map((name) => t(name)).join(', ') })}>
        <span>{t(names[0])}</span>
        {names.length + where.length > 2 && <span>&nbsp;+{where.length - 1}</span>}
      </ButtonBase>
    </div>
  );
});
