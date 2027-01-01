// The row that says what happens when a part is pressed or filled in, and leads there.
import { useEffect, useState } from 'react';
import { ButtonBase, Typography } from '@mui/material';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import CodeRounded from '@mui/icons-material/CodeRounded';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { Icon, t, tn } from 'notes-kit/react';
import { kindOf } from '../model/catalogue.js';
import { setLogic } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { Labelled } from '../ui/controls.jsx';
import { screenTitle } from '../ui/ScreenPicker.jsx';
import { lineOf, withHandler } from './handlers.js';
import { Small } from './fields.jsx';

// (The blocks know how to do this. They come when a part is selected for the first time; without them, only code counts.)
let blocks = null;
const loadBlocks = () => Promise.all([import('../blocks/edit.js'), import('../blocks/catalogue.js')]).then(([edit, { blockOf }]) => (blocks = { ...edit, blockOf }));
function useBlocks() {
  const [, drawn] = useState(blocks);
  useEffect(() => void (blocks || loadBlocks().then(drawn, () => {})), []);
  return blocks;
}
const countOf = (logic, kind, name) => {
  const all = blocks.topBlocks(logic?.blocks).filter((b) => b.type === `when_${kind}` && b.fields?.PART === name);
  return { there: all.length > 0, n: all.flatMap(blocks.allBlocks).filter((b) => blocks.blockOf(b.type)?.is === 'do').length };
};

/** part: one of the screen, or a button in its app bar ({ name, opens }). */
export function WhenPressed({ part }) {
  const { pressed, edited } = part.type ? kindOf(part.type) : { pressed: true };
  if (!pressed && !edited) return null;
  const name = { pressed: part.type === 'textField' || part.type === 'numberField' ? t('When Enter is pressed') : t('When pressed'), edited: t('When it is changed') };
  return (
    <>
      {/* (What a field is there for comes first.) */}
      {edited && <Row part={part} kind="edited" label={name.edited} />}
      {pressed && <Row part={part} kind="pressed" label={part.type === 'list' ? t('When one of them is pressed') : name.pressed} />}
    </>
  );
}

function Row({ part, kind, label }) {
  const { project, change, view, setView } = useProject();
  const edit = useBlocks();
  const { screen } = view;
  const logic = project.logic[screen];
  const isCode = logic?.use === 'code';
  const line = isCode ? lineOf(logic.text, kind, part.name) : 0;
  const { there = false, n = 0 } = isCode || !edit ? {} : countOf(logic, kind, part.name);
  const opens = kind === 'pressed' ? (part.props ?? part).opens : null;
  const does = isCode ? line > 0 : there;
  const opening = opens && project.screens[opens] && screenTitle(project, opens);
  const nothing = opening ? t('Opens “{screen}”', { screen: opening }) : part.type === 'notes' ? t('Opens the note') : t('Nothing yet');
  const words = line ? t('In code, line {line}', { line }) : n ? tn(n, '{n} block', '{n} blocks') : there ? t('No blocks yet') : nothing;
  const go = () => {
    if (isCode) {
      const next = withHandler(logic.text, kind, part.name);
      if (next.code !== logic.text) change((p) => setLogic(p, screen, { text: next.code }));
      return setView({ tab: 'logic', logic: null, asCode: false, reveal: { line: next.line } });
    }
    const made = edit.addHandler(project, { kind, part: part.name, screen });
    if (made.project !== project) change(made.project);
    return setView({ tab: 'logic', logic: null, asCode: false, reveal: { block: made.block } });
  };
  return (
    <Labelled label={label}>
      <ButtonBase
        disabled={!isCode && !edit}
        onClick={go}
        aria-label={`${label}: ${words}`}
        sx={{
          ...{ width: '100%', minHeight: 48, borderRadius: '12px', px: 1.5, gap: 1.25, justifyContent: 'flex-start', textAlign: 'start', transition: 'filter 150ms, background-color 150ms' },
          ...(does ? { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '&:hover': { filter: 'brightness(0.97)' } } : { bgcolor: 'action.hover', '&:hover': { bgcolor: 'action.selected' } }),
        }}
      >
        <Icon of={isCode ? CodeRounded : ExtensionOutlined} sx={{ fontSize: 22, ...(!does && { color: 'text.secondary' }) }} />
        <Typography component="span" sx={{ flex: 1, minWidth: 0, fontWeight: 600 }}>{words}</Typography>
        <ChevronRightRounded sx={{ mr: -0.5, ...(!does && { color: 'text.secondary' }) }} />
      </ButtonBase>
      {opening && does && <Small sx={{ mt: 0.5 }}>{t('And then it opens “{screen}”.', { screen: opening })}</Small>}
    </Labelled>
  );
}
