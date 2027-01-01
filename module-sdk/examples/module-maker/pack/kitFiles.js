// What made modules run on, as the texts that go into their packages as kit.js and kit.css: standalone/made.js beside this page with its styles, or made-all.js for a project that
// has one of the large parts. So a module is no larger than it has to be, and never waits for a part while it runs.
import { kindOf } from '../model/catalogue.js';
import { partsOf } from '../model/project.js';

export const needsAll = (project) => partsOf(project).some((part) => kindOf(part.type)?.large);

const got = new Map(); // the name of a build -> its files, on their way or here
/** { kit, styles } for this project, each fetched once. Rejects when they can't be had; the next call tries again. */
export function kitFiles(project) {
  const name = needsAll(project) ? 'made-all' : 'made';
  if (!got.has(name)) {
    got.set(name, Promise.all(['js', 'css'].map((ending) => fetchText(`${name}.${ending}`))).then(
      ([kit, styles]) => ({ kit, styles }),
      (error) => {
        got.delete(name);
        throw error;
      },
    ));
  }
  return got.get(name);
}

async function fetchText(file) {
  const answer = await fetch(new URL(`./standalone/${file}`, document.baseURI));
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  return answer.text();
}
