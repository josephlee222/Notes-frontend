// "Change it with an AI app": the project as it is goes into the request, and what comes back takes its place, as one step that can be undone. Shown with show() of useProject().
import { useEffect, useMemo } from 'react';
import { snack, t, tn } from 'notes-kit/react';
import { LANGUAGES } from '../model/names.js';
import { languageName } from '../problems/titles.js';
import { problemsNow, useProblems } from '../problems/useProblems.js';
import { useProject } from '../state/useProject.jsx';
import { SwitchRow } from '../ui/controls.jsx';
import { Changes } from './Changes.jsx';
import { talkOf } from './talk.js';
import { TalkSheet } from './TalkSheet.jsx';
import { useTalk } from './useAnswer.js';
import { Wish } from './Wish.jsx';

/** open: what useProject() gives. */
export const openChange = async ({ key, project, show }) => show(ChangeSheet, { talk: await talkOf(key, { places: Object.keys(project.places), languages: [project.language, ...project.languages] }) });

function ChangeSheet({ open, close, talk }) {
  const it = useProject();
  const { project, editor, change, setView, undo } = it;
  const { wish, fix } = useTalk(talk);
  const problems = useProblems();
  useEffect(() => void problemsNow(it), []); // eslint-disable-line react-hooks/exhaustive-deps -- (what was changed a moment ago is in it, too)
  const wrong = useMemo(() => problems.filter(({ level }) => level !== 'hint'), [problems]);
  const other = LANGUAGES.find((language) => ![project.language, ...project.languages].includes(language));
  const examples = [t('Make it look nicer'), t('Make it simpler'), other && t('Translate it into {language}', { language: languageName(other) })].filter(Boolean);

  function take({ project: next }) {
    change(next);
    const after = editor.project;
    setView({ part: null });
    const bringBack = talk.end();
    close(true);
    snack(t('Applied'), { undo: () => editor.project === after && (undo(), bringBack()) });
  }
  return (
    <TalkSheet
      {...{ open, close, talk, take }}
      title={t('Change it with an AI app')}
      first={t('Copy the request. The whole module is in it.')}
      canAsk={!!wish.trim() || (fix && wrong.length > 0)}
      requestOf={({ changeRequest }, state) => changeRequest(project, { wish: state.wish, problems: state.fix ? wrong : [] })}
      base={project}
      known={fix ? null : problems}
      shows={({ changes }) => <Changes changes={changes} />}
      canTake={({ changes }) => changes.length > 0}
      takes={t('Apply')}
    >
      <Wish label={t('What should change?')} examples={examples} value={wish} onChange={(text) => talk.set({ wish: text })} />
      {wrong.length > 0 && <SwitchRow label={t('Fix problems')} note={tn(wrong.length, '{n} thing', '{n} things')} checked={fix} onChange={(on) => talk.set({ fix: on })} sx={{ mt: 1.5 }} />}
    </TalkSheet>
  );
}
