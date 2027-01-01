// The texts for the clipboard, with all that they are made of. Fetched as the sheet opens: between the press and the clipboard nothing may be waited for.
import { askChange, askNew } from './ask.js';
import { filesOf } from './files.js';
import { printsOf } from './prints.js';
import { toldOf } from './wrong.js';

const LONG = 60 * 1024; // letters
const FIX = 'Put right what does not work.';

/** For a new module. state: that of a talk (talk.js). */
export const newRequest = ({ wish, places, languages }) => ({ text: askNew({ wish, places, languages }) });
/** For a change. problems: those to put right, too. { text, sent, isLong }: sent: what its files are like now, isLong: some apps may not take all of it. */
export function changeRequest(project, { wish, problems = [] }) {
  const files = filesOf(project);
  const text = askChange({ wish: wish.trim() || FIX, files, places: Object.keys(project.places), languages: [project.language, ...project.languages], problems: toldOf({ project, files, problems }) });
  return { text, sent: printsOf(files), isLong: text.length > LONG };
}
