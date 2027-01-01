// Leads to what happens when a part is pressed or filled in, and puts a place for it there when there is none yet: in blocks, or in the code of its screen.
import { screenOfPart, setLogic } from '../model/project.js';
import { withHandler } from './handlers.js';

/** open: what useProject() gives; edit: blocks/edit.js, which not everybody has loaded yet; kind: 'pressed' or 'edited'; part: its name. */
export function goToHandler({ project, change, setView }, edit, { kind, part }) {
  const screen = screenOfPart(project, part);
  const to = { tab: 'logic', preview: false, screen, logic: null, asCode: false };
  const logic = project.logic[screen];
  if (logic?.use === 'code') {
    const { code, line } = withHandler(logic.text, kind, part);
    if (code !== logic.text) change((p) => setLogic(p, screen, { text: code }));
    return setView({ ...to, reveal: { line } });
  }
  const made = edit.addHandler(project, { kind, part, screen });
  if (made.project !== project) change(made.project);
  return setView({ ...to, reveal: { block: made.block } });
}
