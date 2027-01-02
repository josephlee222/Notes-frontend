// "Describe it": one says what a module is to do, an AI app writes it, and it opens here. Closes with the key of the new project.
import { confirm, language, snack, t, trouble } from 'notes-kit/react';
import { createFrom, namesNow } from '../home/actions.js';
import { freeTitle } from '../home/names.js';
import { PLACES } from '../model/catalogue.js';
import { LANGUAGES } from '../model/names.js';
import { languageName, written } from '../words/languages.js';
import { Came } from './Came.jsx';
import { Several } from './Several.jsx';
import { talkOf } from './talk.js';
import { TalkSheet } from './TalkSheet.jsx';
import { useTalk } from './useAnswer.js';
import { Wish } from './Wish.jsx';

/** What it needs: const talk = await begin(). */
export const begin = () => talkOf(null, { places: ['page'], languages: [language()] });
const examples = () => [t('Water tracker with a chart'), t('Packing list for trips'), t('Who pays next'), t('Flashcards from my notes'), t('Reading timer with a log')];

export function DescribeSheet({ open, close, talk }) {
  const { wish, places, languages } = useTalk(talk);

  async function take({ project, problems }) {
    const isBroken = problems.some(({ level }) => level === 'error');
    if (isBroken && !(await confirm({ title: t('Module has errors'), text: t('Create anyway?'), ok: t('Create module') }))) return;
    try {
      const key = await createFrom(project, freeTitle(project.name, namesNow()));
      talk.end();
      close(key);
    } catch (e) {
      snack(trouble(e, t("Couldn't create module. Try again.")));
    }
  }
  return (
    <TalkSheet
      {...{ open, close, talk, take }}
      title={t('Create with AI')}
      first={t('Copy the prompt.')}
      canAsk={!!wish.trim()}
      requestOf={({ newRequest }, state) => newRequest(state)}
      shows={(answer) => <Came answer={answer} />}
      takes={t('Create module')}
    >
      <Wish label={t('Module description')} examples={examples()} value={wish} onChange={(text) => talk.set({ wish: text })} />
      <Several label={t('Placement')} options={PLACES.map(({ id, name }) => ({ id, name: t(name) }))} value={places} onChange={(now) => talk.set({ places: PLACES.map(({ id }) => id).filter((id) => now.includes(id)) })} />
      <Several langs label={t('Languages')} options={LANGUAGES.map((id) => ({ id, name: languageName(id), sx: written(id) }))} value={languages} onChange={(now) => talk.set({ languages: now })} />
    </TalkSheet>
  );
}
