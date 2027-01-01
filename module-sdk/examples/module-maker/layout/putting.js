// Puts a part of one's own onto the screen: it is fetched, what has to be asked is asked before anything changes, and then all of it is one step.
import { confirm, snack, t, trouble } from 'notes-kit/react';
import { clashOf, inBlocks, needsCode, putOwn, turnsToCode, unknownIn } from '../model/own.js';
import { FORMAT, tidy } from '../model/project.js';
import { partBody, readParts } from '../state/parts.js';
import { screenTitle } from '../ui/screenTitle.js';
import { DataThere } from './DataThere.jsx';
import { roomForPictures } from './pictures.js';

/** Someone saved it with a newer maker. */
export const sayNewer = (name) => snack(t('“{name}” needs a newer module maker. Reload the app.', { name }));

/** Those of `names` that get another name when this comes: ['count2']. */
const namesApart = (project, own, to, names, code) => {
  const { data } = putOwn(project, own, to, { code }).project;
  return Object.keys(data).filter((name) => !Object.hasOwn(project.data, name) && (!Object.hasOwn(own.data, name) || names.includes(name)));
};
async function asksToTurn(project, screens, name) {
  const [screen] = screens;
  return confirm({
    title: screen === 'shared' ? t('This turns the shared functions into code') : t('This turns the blocks of “{screen}” into code', { screen: screenTitle(project, screen) }),
    text: t('“{name}” does something that blocks can\'t say. What the blocks do stays the same, written as code. Undo brings the blocks back.', { name }),
    ok: t('Go on in code'),
  });
}

/**
 * open: what useProject() gives; tile: { own: its key, name, from: the project it is from }; to(project): where it goes, as in putPart, asked again at the end; run(fn): makes one step
 * of it, as in the planner; onFetched(): it is there, before anything is asked. Gives whether it is in.
 */
export async function putIn({ key, editor, show, undo }, { own: id, name, from }, { to, run, onFetched }) {
  const { project } = editor;
  let own;
  let unknown;
  let code;
  try {
    const raw = await partBody(id);
    unknown = unknownIn(raw);
    if (raw.format > FORMAT || unknown.root) return void sayNewer(name);
    own = tidy(raw);
    if (needsCode(project, own, to(project))) code = await import('../model/ownCode.js');
    if (turnsToCode(project, own, to(project)).length) own = inBlocks(project, own, to(project), (await import('../blocks/read/index.js')).withBlocks);
  } catch (e) {
    if (e?.code === 'gone') readParts(); // (the list still had it)
    return void snack(trouble(e, t("That couldn't be fetched. Try again."), { gone: t('“{name}” was deleted on another device.', { name }) }));
  }
  onFetched?.();

  const clashes = clashOf(project, own, to(project));
  let join = false;
  if (clashes.some(({ same }) => same)) {
    const answer = await show(DataThere, { name, clashes, apart: namesApart(project, own, to(project), clashes.map((one) => one.name), code), first: from === key ? 'join' : 'apart' });
    if (!answer) return false;
    join = answer === 'join';
  }
  const turned = turnsToCode(project, own, to(project));
  if (turned.length && !(await asksToTurn(project, turned, name))) return false;

  let left;
  run((now) => {
    const done = putOwn(now, own, to(now), { join, code, room: roomForPictures(now) });
    ({ left } = done);
    return done;
  });
  const after = editor.project;
  const isLess = unknown.parts || unknown.blocks || left.unread;
  snack(left.pictures.length ? t('“{name}” is in, without its pictures: there is no room for more in this module.', { name }) : isLess ? t("“{name}” is in, without what this module maker doesn't know.", { name }) : t('“{name}” is in', { name }), { undo: () => editor.project === after && undo() });
  return true;
}
