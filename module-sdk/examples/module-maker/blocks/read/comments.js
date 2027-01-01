// The comments of code, each with the block that it was written for.
import { parse } from 'acorn';
import { AS } from '../../code/parse.js';
import { mapBlocks } from '../../model/project.js';
import { blockOf } from '../catalogue.js';
import { allBlocks, topBlocks } from '../edit.js';

const SIZE = { pinned: false, height: 80, width: 160 };

/** [{ from, to, text }]; lines of comments that follow each other are one. */
function commentsIn(code) {
  const all = [];
  parse(code, {
    ...AS,
    onComment(isLong, text, from, to) {
      const words = isLong ? text.split('\n').map((line) => line.replace(/^\s*\*+ ?/, '').trim()).filter(Boolean).join('\n') : text.trim();
      const last = all.at(-1);
      if (!words) return;
      if (last && !isLong && !last.isLong && /^[ \t]*\n[ \t]*$/.test(code.slice(last.to, from)) && !/\S/.test(code.slice(code.lastIndexOf('\n', last.from - 1) + 1, last.from))) Object.assign(last, { to, text: `${last.text}\n${words}` });
      else all.push({ from, to, text: words, isLong });
    },
  });
  return all;
}

/** The blocks with the comments of the code at them. Each block has where it is from, as `at`; what stays code has its comments in it. */
export function withComments(saved, code) {
  const blocks = topBlocks(saved).flatMap(allBlocks).filter((block) => block.at);
  const lines = blocks.filter((block) => blockOf(block.type).is !== 'value');
  const texts = new Map(); // id of a block -> its comments
  for (const { from, to, text } of commentsIn(code)) {
    if (blocks.some(({ type, at }) => (type === 'code' || type === 'code_value') && at[0] <= from && to <= at[1])) continue;
    const around = lines.filter(({ at }) => at[0] <= from && to <= at[1]).at(-1);
    const near = lines.filter(({ at }) => !around || (at[0] >= around.at[0] && at[1] <= around.at[1]));
    const before = near.filter(({ at }) => at[1] <= from);
    const beside = before.filter(({ at }) => !code.slice(at[1], from).includes('\n'));
    const next = near.find(({ at }) => at[0] >= to);
    const isIts = next && !code.slice(to, next.at[0]).includes('}');
    const block = beside[0] || (isIts && next) || before.at(-1) || next || around;
    if (block) texts.set(block.id, [...(texts.get(block.id) || []), text]);
  }
  return mapBlocks(saved, (block) => (texts.has(block.id) ? { ...block, icons: { comment: { text: texts.get(block.id).join('\n'), ...SIZE } } } : block));
}
