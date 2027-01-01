// What is wrong in the code that people wrote, all files of it: code/check.js says it while one writes, this says it in the list. Loaded with the parser when there is code.
import { t } from 'notes-kit';
import { checkCode, syntaxOf } from '../code/check.js';
import { loadGuide } from '../code/names.js';
import { setFile, setLogic } from '../model/project.js';
import { atLogic, screenName } from './titles.js';

const last = new Map(); // file -> { code, around, found }
/** What the checks of a file look at besides its own text: as long as that is the same, so is what they say. */
const sameAround = (a, b) => a.every((one, i) => one === b[i]);

export async function codeChecks(project) {
  // (What kit.js has is in the guide. Without it, the rest is still said.)
  const guide = await loadGuide().catch(() => null);
  const files = [...Object.entries(project.logic).filter(([, l]) => l.use === 'code').map(([name, l]) => [name, l.text]), ...Object.entries(project.files).filter(([name]) => name.endsWith('.js'))];
  const around = [project.screens, project.data, project.files, project.logic.shared, project.network, guide];
  return files.flatMap(([name, code]) => {
    if (!code.trim()) return [];
    const was = last.get(name);
    const found = was && was.code === code && sameAround(was.around, around) ? was.found : look(project, name, code, guide);
    last.set(name, { code, around, found });
    return found;
  });
}

function look(project, name, code, guide) {
  const broken = !!syntaxOf(code);
  const lineOf = (at) => code.slice(0, at).split('\n').length;
  return checkCode(code, { project, name, guide }).map(({ from, severity, message, fix }, i) => {
    const line = lineOf(from);
    // (Without what it imports nothing of the module starts; anything else fails only when it is that line's turn.)
    const fatal = broken || (severity === 'error' && /^\s*(?:import|export)\b[^(]*$/.test(code.split('\n')[line - 1]));
    return {
      id: `code ${name} ${message} ${i}`,
      level: fatal ? 'error' : severity === 'info' ? 'hint' : 'warning',
      text: message,
      where: t('{file}, line {line}', { file: name.includes('.') ? name : screenName(project, name), line }),
      icon: 'code',
      at: atLogic(project, name, { line }),
      ...(fix && { fix: { label: fix.label, run: fix.run || ((p) => apply(p, name, code, fix.changes)) } }),
    };
  });
}

/** Changes in the text of a file, when it is still the one that they were made for. */
function apply(project, name, code, changes) {
  const isFile = name.includes('.');
  const now = isFile ? project.files[name] : project.logic[name]?.text;
  if (now !== code) return project;
  const text = [...changes].sort((a, b) => b.from - a.from).reduce((all, { from, to = from, insert }) => all.slice(0, from) + insert + all.slice(to), code);
  return isFile ? setFile(project, name, text) : setLogic(project, name, { text });
}
