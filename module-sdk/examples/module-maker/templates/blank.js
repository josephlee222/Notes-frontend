// A page with a heading and a few words, so that there is something to press in the planner. It is written in the language that the person reads.
import { language, t } from 'notes-kit';
import { LANGUAGES, newPart, newProject, putPart } from '../model/project.js';

export function blank() {
  const mine = LANGUAGES.includes(language()) ? language() : 'en';
  let project = newProject({ name: t('My module'), language: mine, languages: LANGUAGES.filter((l) => l !== mine) });
  for (const part of [newPart(project, 'heading', { text: t('Hello!'), size: 'big' }), newPart(project, 'text', { text: t('This is the first screen of your module.') })]) project = putPart(project, part, { screen: 'main' });
  return project;
}
