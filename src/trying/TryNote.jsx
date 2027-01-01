// A made-up note, as far as modules have to do with one: their blocks in it, their panels beside it and their actions. The preview of the SDK shows a
// module in it (module-sdk/preview/App.jsx), and so does the window where an admin tries one (TryModule.jsx).
import { useEffect, useReducer, useState } from 'react';
import { Box, Button, Typography, useMediaQuery } from '@mui/material';
import { t } from '../i18n';
import ModuleAction from '../modules/custom/ModuleAction';
import ModuleBlock from '../modules/custom/ModuleBlock';
import ModulePanel from '../modules/custom/ModulePanel';
import { codeRenderers, noteMenuItems } from '../modules/custom/info';
import { partsOf } from './parts';

const BESIDE = '(min-width: 900px)'; // the panel is beside the note from here on
const still = async () => {};

const Plain = ({ children }) => (
  <Typography component="div" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
    {children}
  </Typography>
);

/**
 *   user       has the module in the list of theirs
 *   notes      where the note is (madeUpServer() in module-sdk/preview/made-up.js); id: which one
 *   reading    it can only be read
 *   top(note)  what is above it
 *   Words      draws the text between the blocks
 *   inside     it scrolls by itself, in the height that there is
 *   sheet      a panel that has no room beside the note is open from the start too, over it
 */
export default function TryNote({ user, notes, id, reading = false, top, Words = Plain, inside = false, sheet = false }) {
  const beside = useMediaQuery(BESIDE);
  const [, refresh] = useReducer((n) => n + 1, 0);
  useEffect(() => notes.watch(refresh), [notes]);
  const noteOf = () => notes.data.notes.find((n) => n.id === id);
  const note = noteOf();
  const items = noteMenuItems(user);
  const [panel, setPanel] = useState(() => (beside || sheet ? items.find((i) => i.type === 'panel')?.key : null));
  const [action, setAction] = useState(null);
  const host = { note, flush: still, refresh };
  const renderers = codeRenderers(user);
  const parts = partsOf(note.content, renderers);
  const editable = !reading && note.permission !== 'view' && !note.locked;
  // (In the note as it is by now: another block, the panel or another device may have changed it since this was drawn.)
  const write = (i, code, was) => {
    const now = partsOf(noteOf().content, renderers)[i];
    if (!now?.renderer || (was !== undefined && was !== now.code)) throw Object.assign(new Error('The block changed'), { code: 'conflict' });
    notes.change(id, { content: now.withIt(code) });
    refresh();
  };
  const show = (i) => (i.type === 'panel' ? setPanel(panel === i.key ? null : i.key) : setAction({ key: i.key, n: (action?.n || 0) + 1 }));
  return (
    <Box sx={{ display: 'flex', ...(inside && { height: '100%', '--app-h': '100%' }) }}>
      <Box role={inside ? undefined : 'main'} sx={{ flex: 1, minWidth: 0, ...(inside && { overflowY: 'auto' }) }}>
        {top?.(note)}
        <Box sx={{ maxWidth: 760, mx: 'auto', px: 2, py: 2 }}>
          {items.length > 0 && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
              {items.map((i) => (
                <Button key={i.key} variant={panel === i.key ? 'contained' : 'outlined'} size="small" aria-pressed={i.type === 'panel' ? panel === i.key : undefined} onClick={() => show(i)}>
                  {i.label}
                </Button>
              ))}
            </Box>
          )}
          {parts.map((part, i) => (part.renderer ? <Block key={`${id} ${i}`} {...part} editable={editable} onCode={(code, was) => write(i, code, was)} /> : <Words key={`${id} ${i}`}>{part.text.replace(/!\[.*?\]\(.*?\)/g, '').trim()}</Words>))}
          {Object.values(renderers)
            .filter((renderer) => !parts.some((part) => part.renderer === renderer))
            .map((renderer) => (
              <Sample key={renderer.slot.language} renderer={renderer} editable={editable} />
            ))}
        </Box>
      </Box>
      {panel && <ModulePanel key={panel} open item={panel} inline={beside} onClose={() => setPanel(null)} {...host} />}
      {action && <ModuleAction key={action.n} item={action.key} onDone={() => setAction(null)} {...host} />}
    </Box>
  );
}

/** One with the slot's template in it, for a note that has none. It isn't in the note, and begins anew with the page. */
function Sample({ renderer, editable }) {
  const [code, setCode] = useState((renderer.slot.template || renderer.slot.language).replace(/\$0|\|$/, ''));
  const write = (next, was) => {
    if (was !== undefined && was !== code) throw Object.assign(new Error('The block changed'), { code: 'conflict' });
    setCode(next);
  };
  return <Block renderer={renderer} code={code} editable={editable} onCode={write} />;
}

/** onCode(code, was): another text for it, for the one it was; or without that from the person, who sees what it is. */
function Block({ renderer, code, editable, onCode }) {
  const [open, setOpen] = useState(false);
  return (
    <ModuleBlock renderer={renderer} code={code} open={open} onOpen={setOpen} onChange={editable ? onCode : undefined}>
      <Box component="textarea" aria-label={t('Code')} value={code} readOnly={!editable} onChange={(e) => onCode(e.target.value)} rows={Math.min(20, code.split('\n').length + 1)} sx={{ display: 'block', width: '100%', p: 1.5, border: 0, bgcolor: 'transparent', color: 'inherit', font: '14px/1.5 monospace', resize: 'none' }} />
    </ModuleBlock>
  );
}
