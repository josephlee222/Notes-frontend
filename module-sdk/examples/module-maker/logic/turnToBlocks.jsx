// The way from code to blocks: at once when all of it can be blocks, with a question when some of it stays code, and with the reason when it can't be done.
import { useId } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { num, show, snack, t, tn } from 'notes-kit/react';
import { withBlocks } from '../blocks/read/index.js';
import { setLogic } from '../model/project.js';
import { Sheet } from '../ui/controls.jsx';

const MOST = 6; // places that are shown

/** open: what useProject() gives; name: a screen, or 'shared'. */
export async function turnToBlocks({ project, editor, change, setView, undo }, name) {
  const { text, blocks: old } = project.logic[name];
  const turn = (next) => {
    setView({ asCode: false });
    change(next);
    const after = editor.project;
    if (text.trim()) snack(t('Converted to blocks'), { undo: () => editor.project === after && undo() });
  };
  const back = setLogic(project, name, { use: 'blocks', text: '' });
  if (!text.trim()) return turn(back);

  const { project: next, left } = withBlocks(project, [name]);
  if (next.logic[name].use === 'blocks') return (!left.length || (await show(SomeStays, { left }))) && turn(next);
  const [{ line, why }] = left;
  const what = await show(AllStays, { why, hasOld: !!old });
  if (what === 'line') setView({ reveal: { line } });
  return what === 'old' && turn(back);
}

function SomeStays({ open, close, left }) {
  const id = useId();
  return (
    <Sheet
      open={open}
      onClose={() => close()}
      width={480}
      title={t('Convert to blocks?')}
      actions={
        <>
          <Button color="inherit" onClick={() => close()}>{t('Cancel')}</Button>
          <Button variant="contained" autoFocus onClick={() => close(true)}>{t('Convert to blocks')}</Button>
        </>
      }
    >
      <Typography id={id} variant="body2" color="textSecondary">{tn(left.length, '{n} section stays as code:', '{n} sections stay as code:')}</Typography>
      <Box component="ul" aria-labelledby={id} sx={{ listStyle: 'none', m: 0, mt: 1.5, p: 0, border: 1, borderColor: 'divider', borderRadius: '14px', fontFamily: 'var(--mono)', fontSize: '0.8125rem' }}>
        {left.slice(0, MOST).map(({ line, text }, i) => (
          <Box component="li" key={i} sx={{ display: 'flex', gap: 1.5, px: 1.5, py: 1, '& + &': { borderTop: 1, borderColor: 'divider' } }}>
            <Box component="span" aria-label={t('Line {line}', { line: num(line) })} role="img" sx={{ flex: 'none', minWidth: '2ch', textAlign: 'right', color: 'text.secondary' }}>{num(line)}</Box>
            <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{text.trim().split('\n')[0]}</Box>
          </Box>
        ))}
      </Box>
      {left.length > MOST && <Typography variant="caption" color="textSecondary" component="div" sx={{ mt: 1 }}>{t('and {n} more', { n: num(left.length - MOST) })}</Typography>}
    </Sheet>
  );
}

function AllStays({ open, close, why, hasOld }) {
  return (
    <Sheet
      open={open}
      onClose={() => close()}
      width={440}
      title={t("Can't convert to blocks")}
      actions={
        <>
          {hasOld && <Button color="inherit" onClick={() => close('old')}>{t('Restore old blocks')}</Button>}
          <Button variant="contained" autoFocus onClick={() => close('line')}>{t('Go to line')}</Button>
        </>
      }
    >
      <Typography variant="body2">{why}</Typography>
    </Sheet>
  );
}
